import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { artifactsFingerprint, scanIsStale } from "./project-stats";
import { scanSaveFailure, withScanResult } from "./scan-result";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { completionGaps } from "./stages";

const scanned = { "package.json": '{"express":"4.21.2"}', "src/server.js": "app.listen()" };
const result = {
  score: 76,
  scannedAt: "2026-12-23T01:00:00.000Z",
  toolsRun: ["semgrep"],
  toolsSkipped: [],
  counts: { critical: 0, high: 0, medium: 6, low: 0, info: 0 },
  findingCount: 6,
  durationMs: 20_000,
};

describe("round 3 (a): a failed save after the scan answers cleanly", () => {
  it("project gone → 404; anything else → 500 with a code; the log line carries no message", () => {
    expect(scanSaveFailure(new Error("PROJECT_GONE")).status).toBe(404);
    expect(scanSaveFailure(Object.assign(new Error("No record"), { name: "PrismaClientKnownRequestError", code: "P2025" })).status).toBe(404);
    const other = scanSaveFailure(Object.assign(new Error("deadlock on secret-host:5432"), { name: "PrismaClientKnownRequestError", code: "P2034" }));
    expect(other.status).toBe(500);
    expect(other.body).toEqual({ error: "The scan result could not be saved.", code: "SCAN_SAVE_FAILED" });
    expect(other.log).toBe("name=PrismaClientKnownRequestError code=P2034");
    expect(other.log).not.toContain("secret-host");
  });

  it("the route catches the transaction and the panel localizes the code", () => {
    const src = readFileSync("src/app/api/projects/[id]/scan/route.ts", "utf8");
    expect(src).toContain("const failure = scanSaveFailure(err);");
    expect(readFileSync("src/components/studio/security-scan-panel.tsx", "utf8")).toContain('data.code === "SCAN_SAVE_FAILED"');
    expect(id.studio.scanSaveFailed).toMatch(/gagal disimpan/);
    expect(en.studio.scanSaveFailed).toMatch(/could not be saved/);
  });
});

describe("round 2: a scan never undoes what was saved while it ran (IMPORTANT 1)", () => {
  it("keeps code, AI results and the reopen marker saved meanwhile; only testing.scan and scanScore change", () => {
    const fresh = {
      codeArtifacts: { ...scanned, "src/server.js": "app.listen(); // edited during the scan" },
      reopen: { from: "design", pending: ["testing"], at: "2026-12-23T00:59:00.000Z" },
      testing: { findings: [{ severity: "low" }], fixedArtifacts: { "a.js": "x" }, securityScore: 70, summary: "AI audit" },
      handover: { manualBook: "m" },
    };
    const next = withScanResult(fresh, scanned, result);
    expect(next.codeArtifacts).toEqual(fresh.codeArtifacts);
    expect(next.reopen).toEqual(fresh.reopen);
    expect(next.handover).toEqual(fresh.handover);
    const testing = next.testing as Record<string, unknown>;
    expect(testing).toMatchObject({ findings: fresh.testing.findings, fixedArtifacts: fresh.testing.fixedArtifacts, securityScore: 70, summary: "AI audit", scanScore: 76 });
    expect(testing.scan).toMatchObject({ scannedAt: result.scannedAt, counts: result.counts, findingCount: 6, codeFingerprint: artifactsFingerprint(scanned) });
    // The edit made during the scan shows as stale, so the stage cannot pass on it.
    expect(scanIsStale(next)).toBe(true);
    expect(completionGaps("testing", next, { recommendationCount: 3 })).toContain("score");
  });

  it("without edits meanwhile the new scan matches the code", () => {
    expect(scanIsStale(withScanResult({ codeArtifacts: scanned }, scanned, result))).toBe(false);
  });

  it("the route merges inside a transaction that locks the project row and re-reads it, and refreshes Testing's stored progress", () => {
    const src = readFileSync("src/app/api/projects/[id]/scan/route.ts", "utf8");
    const tx = src.indexOf("prisma.$transaction(async (tx) =>");
    expect(tx).toBeGreaterThan(src.indexOf("scanProjectArtifacts(codeArtifacts)"));
    expect(src.indexOf("FOR UPDATE")).toBeGreaterThan(tx);
    expect(src).toContain("withScanResult(fresh.globalSpec, codeArtifacts,");
    expect(src).not.toMatch(/\.\.\.globalSpec,/);
    expect(src).toContain('completionPercentage: stageProgress("testing", nextSpec,');
    // Findings are replaced in the same transaction, so they always belong to the stored scan.
    expect(src.indexOf("tx.securityFinding.deleteMany")).toBeGreaterThan(tx);
  });
});
