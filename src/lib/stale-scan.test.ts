import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { artifactsFingerprint, getScoreInfo, scanIsStale } from "./project-stats";
import { reopenPlan, type StageRow } from "./reopen";
import { stageWriteError } from "./stage-guard";
import { isOwnStageLock } from "./stage-locked";
import { completionGaps, stageIsComplete } from "./stages";
import id from "@/dictionaries/id.json";
import en from "@/dictionaries/en.json";

const code = { "package.json": '{"dependencies":{"express":"4.22.3"}}', "src/server.js": "app.listen()" };
const edited = { ...code, "package.json": '{"dependencies":{"express":"4.21.2"}}' };

function testingSpec(codeArtifacts: Record<string, string>, scanned: Record<string, string> | null, high = 0) {
  return {
    codeArtifacts,
    testing: {
      findings: [],
      fixedArtifacts: {},
      scanScore: high ? 40 : 76,
      securityScore: 80,
      scan: {
        scannedAt: "2026-12-22T10:00:00.000Z",
        counts: { critical: 0, high, medium: 6, low: 0 },
        ...(scanned ? { codeFingerprint: artifactsFingerprint(scanned) } : {}),
      },
    },
  };
}

const ctx = { recommendationCount: 3 };

describe("H1: a scan of older code never satisfies Testing", () => {
  it("a clean scan of the current code meets every testing step", () => {
    expect(completionGaps("testing", testingSpec(code, code), ctx)).toEqual([]);
  });

  it("after the code changed, the OWASP review, score and remediation are unmet until a new scan", () => {
    const spec = testingSpec(edited, code);
    expect(scanIsStale(spec)).toBe(true);
    expect(completionGaps("testing", spec, ctx)).toEqual(["owasp", "score", "remediation", "recommendations"]);
  });

  it("a stale scan with open highs keeps blocking; changing one character is no escape", () => {
    const highs = testingSpec(code, code, 3);
    expect(completionGaps("testing", highs, ctx)).toContain("remediation");
    expect(completionGaps("testing", { ...highs, codeArtifacts: edited }, ctx)).toContain("remediation");
  });

  it("a scan without a fingerprint (older rows) behaves as before", () => {
    const legacy = testingSpec(edited, null);
    expect(scanIsStale(legacy)).toBe(false);
    expect(completionGaps("testing", legacy, ctx)).toEqual([]);
  });

  it("getScoreInfo uses the same staleness rule", () => {
    expect(getScoreInfo(testingSpec(edited, code)).stale).toBe(true);
    expect(getScoreInfo(testingSpec(code, code)).stale).toBe(false);
  });

  it("only project-stats computes the fingerprint", () => {
    const stages = readFileSync("src/lib/stages.ts", "utf8");
    expect(stages).toContain('from "@/lib/project-stats"');
    expect(stages).not.toMatch(/0x811c9dc5|0x01000193/);
    expect(readFileSync("src/lib/project-stats.ts", "utf8")).not.toMatch(/from "@\/lib\/stages"|from "\.\/stages"/);
  });
});

describe("H1 dead ends", () => {
  const rows = (testing: StageRow["status"], handover: StageRow["status"]): StageRow[] => [
    { id: "a", code: "analysis", orderIndex: 0, status: "completed" },
    { id: "b", code: "design", orderIndex: 1, status: "completed" },
    { id: "c", code: "development", orderIndex: 2, status: "completed" },
    { id: "d", code: "testing", orderIndex: 3, status: testing },
    { id: "e", code: "handover", orderIndex: 4, status: handover },
  ];

  it("(a) testing completed, code edited afterwards: rescan leads back to Handover", () => {
    const gaps = completionGaps("testing", testingSpec(edited, code), ctx);
    // Testing no longer counts as complete, so Handover is gated again ...
    expect(stageIsComplete("completed", gaps)).toBe(false);
    // ... the scan on the completed stage answers STAGE_LOCKED for this stage, which opens the reopen dialog ...
    const locked = stageWriteError({ projectStageId: "d", stageCode: "testing", blockingStage: null, completed: true });
    expect(isOwnStageLock(locked?.body, "testing")).toBe(true);
    // ... the reopen is allowed while the project is not finished ...
    const plan = reopenPlan("active", rows("completed", "active"), "testing");
    expect(plan.ok && plan.target.code).toBe("testing");
    // ... after it the scan may write, and a fresh scan of the edited code meets the stage again.
    expect(stageWriteError({ projectStageId: "d", stageCode: "testing", blockingStage: null, completed: false })).toBeNull();
    expect(completionGaps("testing", testingSpec(edited, edited), ctx)).toEqual([]);
  });

  it("(a) code edited through a reopened earlier stage: testing is pending, the scan is allowed once development is done", () => {
    const plan = reopenPlan("active", rows("completed", "completed"), "development");
    expect(plan.ok && plan.laterToReset.map((s) => s.code)).toEqual(["testing", "handover"]);
    expect(stageWriteError({ projectStageId: "d", stageCode: "testing", blockingStage: null, completed: false })).toBeNull();
  });

  it("(b) finished projects stay viewable and downloadable", () => {
    // Completed stages are not redirected by the gate, whatever their checklist says.
    expect(readFileSync("src/app/[lang]/studio/[projectId]/[stage]/page.tsx", "utf8")).toContain(
      'if (blocking && requested.status !== "completed")',
    );
    // Downloads follow the project status, not the checklist.
    expect(readFileSync("src/components/studio/deliverables-panel.tsx", "utf8")).toContain(
      'const projectDone = projectStatus === "completed";',
    );
    expect(readFileSync("src/app/api/export/doc/route.ts", "utf8")).toContain(
      'project.projectStages.every((ps) => ps.status === "completed")',
    );
    for (const route of ["zip", "sbom"]) {
      expect(readFileSync(`src/app/api/export/${route}/route.ts`, "utf8")).not.toContain("completionGaps");
    }
  });

  it("(c) scanners unavailable: the answer carries a code and the panel says what to do", () => {
    expect(readFileSync("src/app/api/projects/[id]/scan/route.ts", "utf8")).toContain('code: "SCANNER_UNAVAILABLE"');
    expect(readFileSync("src/components/studio/security-scan-panel.tsx", "utf8")).toContain('"SCANNER_UNAVAILABLE"');
    expect(id.studio.scanUnavailable).toMatch(/Docker/);
    expect(id.studio.scanUnavailable).toMatch(/RUNNER_MODE=local-docker/);
    expect(en.studio.scanUnavailable).toMatch(/RUNNER_MODE=local-docker/);
    // A hosted user cannot start Docker: they get a step they can take.
    expect(id.studio.scanUnavailable).toMatch(/hubungi pengelola server/);
    expect(en.studio.scanUnavailable).toMatch(/contact the server administrator/);
    // Round 2: the sentence for people who do not run the server comes first.
    expect(id.studio.scanUnavailable.indexOf("pengelola server")).toBeLessThan(id.studio.scanUnavailable.indexOf("Docker"));
    expect(en.studio.scanUnavailable.indexOf("server administrator")).toBeLessThan(en.studio.scanUnavailable.indexOf("Docker"));
    expect(id.studio.sessionExpired).toBe("Sesi Anda sudah berakhir. Masuk kembali, lalu coba lagi.");
  });

  it("the stale-scan note exists in both languages", () => {
    expect(id.workspace.scanStaleGap).toMatch(/pindai/i);
    expect(en.workspace.scanStaleGap).toMatch(/scan/i);
    // A stale scan no longer satisfies the OWASP review either.
    expect(id.workspace.scanStaleGap).toMatch(/OWASP/);
    expect(en.workspace.scanStaleGap).toMatch(/OWASP/);
    expect(readFileSync("src/components/studio/studio-workspace.tsx", "utf8")).toContain("w.scanStaleGap");
  });
});
