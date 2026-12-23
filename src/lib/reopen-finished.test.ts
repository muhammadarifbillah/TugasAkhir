import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { artifactsFingerprint } from "./project-stats";
import { checklistHasGaps, reopenPlan, type StageRow } from "./reopen";
import { completeRefusal, completionGaps } from "./stages";

const code = { "package.json": '{"dependencies":{"express":"4.22.3"}}', "src/server.js": "app.listen()" };
const fixed = { ...code, "src/server.js": "app.disable('x-powered-by'); app.listen()" };

function testingSpec(current: Record<string, string>, scanned: Record<string, string>, high: number) {
  return {
    codeArtifacts: current,
    testing: {
      findings: [],
      fixedArtifacts: {},
      scanScore: high ? 40 : 76,
      securityScore: 80,
      scan: {
        scannedAt: "2026-12-22T10:00:00.000Z",
        counts: { critical: 0, high, medium: 0, low: 0 },
        codeFingerprint: artifactsFingerprint(scanned),
      },
    },
  };
}

// Only Testing is checked here: the other stages' checklists are covered by their own tests.
const testingOnly = [{ code: "testing", recommendationCount: 3 }];
const rows = (testing: StageRow["status"], handover: StageRow["status"]): StageRow[] => [
  { id: "a", code: "analysis", orderIndex: 0, status: "completed" },
  { id: "b", code: "design", orderIndex: 1, status: "completed" },
  { id: "c", code: "development", orderIndex: 2, status: "completed" },
  { id: "d", code: "testing", orderIndex: 3, status: testing },
  { id: "e", code: "handover", orderIndex: 4, status: handover },
];

describe("final wave A3: finish → rescan with highs → reopen Testing → fix → rescan → complete → Handover → finished again", () => {
  it("walks the whole cycle", () => {
    // Finished, clean scan of the current code: no gaps, reopening is refused as before.
    let spec = testingSpec(code, code, 0);
    expect(checklistHasGaps(testingOnly, spec, 0)).toBe(false);
    expect(reopenPlan("completed", rows("completed", "completed"), "testing", false)).toEqual({
      ok: false,
      error: "PROJECT_COMPLETED",
    });

    // A rescan finds highs: Testing has gaps again, so it may be reopened and the project runs again.
    spec = testingSpec(code, code, 2);
    expect(checklistHasGaps(testingOnly, spec, 0)).toBe(true);
    const plan = reopenPlan("completed", rows("completed", "completed"), "testing", true);
    expect(plan).toMatchObject({ ok: true, reopensProject: true, target: { code: "testing" } });
    expect(plan.ok && plan.laterToReset.map((s) => s.code)).toEqual(["handover"]);

    // Fix, and before the rescan the scan is stale: Testing still cannot be completed.
    spec = testingSpec(fixed, code, 2);
    expect(completeRefusal("active", completionGaps("testing", spec, { recommendationCount: 3 }))).toBe("GAPS");

    // Rescan of the fixed code without highs: Testing completes, then Handover, and the project is finished again.
    spec = testingSpec(fixed, fixed, 0);
    expect(completeRefusal("active", completionGaps("testing", spec, { recommendationCount: 3 }))).toBeNull();
    expect(checklistHasGaps(testingOnly, spec, 0)).toBe(false);
    expect(reopenPlan("completed", rows("completed", "completed"), "testing", false)).toMatchObject({ ok: false });
  });

  it("a stale scan that a rescan did not clear counts as a gap", () => {
    expect(checklistHasGaps(testingOnly, testingSpec(fixed, code, 0), 0)).toBe(true);
  });

  it("the route computes the gaps under the lock, sets the project back to in_progress and audits it", () => {
    const src = readFileSync("src/app/api/stages/reopen/route.ts", "utf8");
    const lock = src.indexOf("FOR UPDATE");
    const gaps = src.indexOf("checklistHasGaps(");
    expect(gaps).toBeGreaterThan(lock);
    expect(gaps).toBeLessThan(src.indexOf("reopenPlan("));
    expect(src).toContain('...(plan.reopensProject ? { status: "in_progress" as const } : {})');
    expect(src).toContain("projectReopened: outcome.projectReopened");
  });

  it("badge, finalize and export follow the project status", () => {
    expect(readFileSync("src/app/api/export/doc/route.ts", "utf8")).toContain(
      'project.projectStages.every((ps) => ps.status === "completed")',
    );
    expect(readFileSync("src/app/api/badge/[projectId]/route.ts", "utf8")).toContain('project.status !== "completed"');
    expect(readFileSync("src/app/api/projects/[id]/finalize/route.ts", "utf8")).toContain('project.status !== "completed"');
  });
});
