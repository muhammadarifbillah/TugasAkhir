import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { artifactsFingerprint, scanIsStale } from "./project-stats";
import { withScanResult } from "./scan-result";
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
