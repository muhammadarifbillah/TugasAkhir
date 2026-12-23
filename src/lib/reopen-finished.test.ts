import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { artifactsFingerprint } from "./project-stats";
import { finishedGaps, reopenPlan, type StageRow } from "./reopen";
import { scanGuard, stageWriteError } from "./stage-guard";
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
const testingOnly = [{ code: "testing", orderIndex: 3, recommendationCount: 3 }];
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
    expect(finishedGaps(testingOnly, spec, 0)).toEqual({ earliest: null, staleScan: false });
    expect(reopenPlan("completed", rows("completed", "completed"), "testing", finishedGaps(testingOnly, spec, 0))).toEqual({
      ok: false,
      error: "PROJECT_COMPLETED",
    });

    // A rescan finds highs: Testing has gaps again, so it may be reopened and the project runs again.
    spec = testingSpec(code, code, 2);
    const gaps = finishedGaps(testingOnly, spec, 0);
    expect(gaps).toEqual({ earliest: "testing", staleScan: false });
    const plan = reopenPlan("completed", rows("completed", "completed"), "testing", gaps);
    expect(plan).toMatchObject({ ok: true, reopensProject: true, target: { code: "testing" } });
    expect(plan.ok && plan.laterToReset.map((s) => s.code)).toEqual(["handover"]);
    // Handover alone does not fix Testing, so it cannot be the stage reopened.
    expect(reopenPlan("completed", rows("completed", "completed"), "handover", gaps)).toMatchObject({ ok: false, error: "EARLIER_STAGE_HAS_GAPS" });

    // Fix, and before the rescan the scan is stale: Testing still cannot be completed.
    spec = testingSpec(fixed, code, 2);
    expect(completeRefusal("active", completionGaps("testing", spec, { recommendationCount: 3 }))).toBe("GAPS");

    // Rescan of the fixed code without highs: Testing completes, then Handover, and the project is finished again.
    spec = testingSpec(fixed, fixed, 0);
    expect(completeRefusal("active", completionGaps("testing", spec, { recommendationCount: 3 }))).toBeNull();
    expect(reopenPlan("completed", rows("completed", "completed"), "testing", finishedGaps(testingOnly, spec, 0))).toMatchObject({ ok: false });
  });
});

describe("fix round 1 (3c): old finished projects", () => {
  it("stale scan only: rescan without reopening (the scan is allowed on the completed Testing stage)", () => {
    const gaps = finishedGaps(testingOnly, testingSpec(fixed, code, 0), 0);
    expect(gaps).toEqual({ earliest: null, staleScan: true });
    expect(reopenPlan("completed", rows("completed", "completed"), "testing", gaps)).toEqual({ ok: false, error: "RESCAN_FIRST" });
    expect(stageWriteError(scanGuard({ projectStageId: "d", stageCode: "testing", blockingStage: null, completed: true }))).toBeNull();
  });

  it("stale scan with highs still open: the highs are a real gap, reopen Testing", () => {
    const gaps = finishedGaps(testingOnly, testingSpec(fixed, code, 3), 0);
    expect(gaps).toEqual({ earliest: "testing", staleScan: true });
    expect(reopenPlan("completed", rows("completed", "completed"), "testing", gaps).ok).toBe(true);
  });

  it("other gaps (an older stage missing a step added later): reopen that stage or an earlier one", () => {
    const stages = [{ code: "design", orderIndex: 1, recommendationCount: 0 }, ...testingOnly];
    const gaps = finishedGaps(stages, testingSpec(code, code, 0), 0);
    expect(gaps.earliest).toBe("design");
    expect(reopenPlan("completed", rows("completed", "completed"), "design", gaps).ok).toBe(true);
    expect(reopenPlan("completed", rows("completed", "completed"), "testing", gaps)).toEqual({
      ok: false,
      error: "EARLIER_STAGE_HAS_GAPS",
      stage: "design",
    });
  });

  it("the badge follows the status: a reopened project (in_progress) has no public badge", () => {
    expect(readFileSync("src/app/api/badge/[projectId]/route.ts", "utf8")).toContain('project.status !== "completed"');
  });
});

describe("routes", () => {
  it("reopen computes the gaps under the lock, reopens the project, clears finalizedAt in the same update and audits both", () => {
    const src = readFileSync("src/app/api/stages/reopen/route.ts", "utf8");
    const lock = src.indexOf("FOR UPDATE");
    const gaps = src.indexOf("finishedGaps(");
    expect(gaps).toBeGreaterThan(lock);
    expect(gaps).toBeLessThan(src.indexOf("reopenPlan("));
    expect(src).toContain('...(plan.reopensProject ? { status: "in_progress" as const, finalizedAt: null } : {})');
    expect(src).toContain("projectReopened: outcome.projectReopened");
    expect(src).toContain("finalizedCleared: outcome.finalizedCleared");
    expect(src).toContain("...(outcome.stage ? { stage: outcome.stage } : {})");
  });

  it("finalize needs a finished project; the database is provisioned only for a finished and finalized project", () => {
    expect(readFileSync("src/app/api/export/doc/route.ts", "utf8")).toContain(
      'project.projectStages.every((ps) => ps.status === "completed")',
    );
    expect(readFileSync("src/app/api/projects/[id]/finalize/route.ts", "utf8")).toContain('project.status !== "completed"');
    expect(readFileSync("src/app/api/projects/[id]/database/route.ts", "utf8")).toContain(
      'if (project.status !== "completed" || !project.finalizedAt)',
    );
  });
});
