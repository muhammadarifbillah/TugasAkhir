import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { artifactsFingerprint } from "./project-stats";
import { blockReason, blockingStageOf, scanGuard, stageWriteError, type StageGuard } from "./stage-guard";
import { stageErrorText } from "./stage-locked";

const guard = (over: Partial<StageGuard>): StageGuard => ({
  projectStageId: "x",
  stageCode: "design",
  blockingStage: null,
  completed: false,
  ...over,
});

describe("stageWriteError", () => {
  it("maps a missing guard to 404 NOT_FOUND", () => {
    const err = stageWriteError(null);
    expect(err?.status).toBe(404);
    expect(err?.body.error).toBe("NOT_FOUND");
  });

  it("locks a completed stage", () => {
    const err = stageWriteError(guard({ completed: true }));
    expect(err?.status).toBe(409);
    expect(err?.body.error).toBe("STAGE_LOCKED");
    expect(err?.body.stage).toBe("design");
  });

  it("blocks a stage whose predecessor is unfinished", () => {
    const err = stageWriteError(guard({ blockingStage: "analysis" }));
    expect(err?.status).toBe(409);
    expect(err?.body.error).toBe("STAGE_BLOCKED");
    expect(err?.body.stage).toBe("analysis");
  });

  it("allows an open, unblocked stage", () => {
    expect(stageWriteError(guard({}))).toBeNull();
  });
});

describe("round 1: completing a stage uses the same guard (CRITICAL 1)", () => {
  const code = { "package.json": "{}", "src/server.js": "app.listen()" };
  const spec = (scanned: Record<string, string>, current: Record<string, string>) => ({
    codeArtifacts: current,
    testing: {
      findings: [],
      fixedArtifacts: {},
      scanScore: 76,
      scan: { scannedAt: "2026-12-23T00:00:00.000Z", counts: { high: 0 }, codeFingerprint: artifactsFingerprint(scanned) },
    },
  });
  const done = (code: string, orderIndex: number) => ({ code, orderIndex, status: "completed", recommendationCount: 3 });
  // Analysis..development are satisfied by "completed" only here: their own gaps are not what this test is about.
  const siblings = [done("testing", 3), { code: "handover", orderIndex: 4, status: "active", recommendationCount: 3 }];

  it("Testing completed with a clean scan, then code saved in Handover: finishing is blocked by Testing, reason STALE_SCAN", () => {
    expect(blockingStageOf(siblings, 4, spec(code, code), 1)).toBeNull();
    const edited = spec(code, { ...code, ".env": "PORT=3000" });
    expect(blockingStageOf(siblings, 4, edited, 1)).toBe("testing");
    expect(blockReason("testing", edited)).toBe("STALE_SCAN");
    expect(blockReason("testing", spec(code, code))).toBeUndefined();
    const err = stageWriteError(guard({ stageCode: "handover", blockingStage: "testing", reason: "STALE_SCAN" }));
    expect(err?.status).toBe(409);
    expect(err?.body).toMatchObject({ error: "STAGE_BLOCKED", stage: "testing", reason: "STALE_SCAN" });
  });

  it("the complete route refuses through the guard before anything is written or auto-saved", () => {
    const src = readFileSync("src/app/api/stages/complete/route.ts", "utf8");
    const guardAt = src.indexOf("stageWriteError(await loadStageGuard(projectStage.id, session.user.id))");
    expect(guardAt).toBeGreaterThan(-1);
    expect(guardAt).toBeLessThan(src.indexOf("prisma.$transaction"));
    expect(guardAt).toBeLessThan(src.indexOf("after(() =>"));
    expect(src).not.toContain('siblings.some((s) => s.status !== "completed")');
  });

  it("the studio shows the server's localized message for a refused complete, and a stale scan says to scan again", () => {
    const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
    const complete = ws.slice(ws.indexOf("async function completeStage"), ws.indexOf("async function reopenStage"));
    expect(complete).toContain("data.message ?? data.error ?? dict.studio.requestFailed");
    expect(ws).toContain("staleScan: w.scanStaleBlocked");
    expect(stageErrorText({ error: "STAGE_BLOCKED", stage: "testing", reason: "STALE_SCAN" }, "handover", false, {
      readOnly: "r", projectLocked: "p", otherReadOnly: "o", blocked: "b {stage}", staleScan: "pindai lagi", stageNames: {},
    })).toBe("pindai lagi");
  });
});

describe("round 1: a completed Testing stage can be rescanned (IMPORTANT 2)", () => {
  it("scanGuard lets the scan run on a completed (even finished) Testing stage, but not past a blocked predecessor", () => {
    expect(stageWriteError(scanGuard(guard({ stageCode: "testing", completed: true })))).toBeNull();
    expect(stageWriteError(scanGuard(guard({ stageCode: "testing", blockingStage: "development" })))?.body.error).toBe("STAGE_BLOCKED");
    expect(stageWriteError(scanGuard(null))?.status).toBe(404);
    expect(readFileSync("src/app/api/projects/[id]/scan/route.ts", "utf8")).toContain(
      'stageWriteError(scanGuard(await loadStageGuardByCode(id, "testing", session.user.id)))',
    );
  });

  it("the stale notice also shows on a finished project; new highs on a completed Testing stage point to reopening it", () => {
    const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
    expect(ws).toContain('{stage.code === "testing" && scoreInfo.stale && completionGaps.includes("score") && (');
    expect(ws).toContain("w.testingReopenToFix");
  });
});

describe("route coverage", () => {
  const routes = [
    "src/app/api/chat/route.ts",
    "src/app/api/chat/plan/route.ts",
    "src/app/api/chat/build/route.ts",
    "src/app/api/chat/reparse/route.ts",
    "src/app/api/artifacts/apply/route.ts",
    "src/app/api/projects/[id]/fix/route.ts",
    "src/app/api/projects/[id]/recommendations/apply/route.ts",
    "src/app/api/projects/[id]/design/route.ts",
    "src/app/api/projects/[id]/design/plan/route.ts",
    "src/app/api/projects/[id]/design/generate/route.ts",
    "src/app/api/projects/[id]/artifacts/route.ts",
    "src/app/api/projects/[id]/snapshots/[snapshotId]/restore/route.ts",
    "src/app/api/projects/[id]/scan/route.ts",
  ];

  it.each(routes)("%s uses the guard", (file) => {
    expect(readFileSync(file, "utf8")).toContain("stageWriteError(");
  });

  it("design/plan guards both POST and PATCH", () => {
    const src = readFileSync("src/app/api/projects/[id]/design/plan/route.ts", "utf8");
    expect(src.match(/stageWriteError\(/g)?.length).toBeGreaterThanOrEqual(2);
  });
});
