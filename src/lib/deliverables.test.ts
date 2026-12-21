import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { reopenPlan, type StageRow } from "./reopen";
import { completeRefusal, completionGaps } from "./stages";
import { countsForHandover, shouldRecordZip } from "./deliverables";

const src = (path: string) => readFileSync(path, "utf8");
const day = (n: number) => new Date(Date.UTC(2026, 11, n));

describe("completeRefusal", () => {
  it("lets a stage reset by Kembali ke tahap be completed when its results are still there", () => {
    const rows: StageRow[] = ["analysis", "design", "development", "testing", "handover"].map((code, i) => ({
      id: code,
      code,
      orderIndex: i,
      status: i < 3 ? "completed" : i === 3 ? "active" : "not_started",
    }));
    const plan = reopenPlan("active", rows, "design");
    expect(plan.ok && plan.laterToReset.map((s) => s.code)).toEqual(["development", "testing"]);
    // The reset stage keeps its results, so it has no gaps although its status is not_started.
    expect(completeRefusal("not_started", [])).toBeNull();
  });

  it("still refuses a completed stage and a stage with gaps", () => {
    expect(completeRefusal("completed", [])).toBe("ALREADY_COMPLETED");
    expect(completeRefusal("not_started", completionGaps("analysis", null))).toBe("GAPS");
    expect(completeRefusal("active", ["scope"])).toBe("GAPS");
  });

  it("is what the complete route checks, and the route keeps the first startedAt", () => {
    const route = src("src/app/api/stages/complete/route.ts");
    expect(route).toContain("completeRefusal(");
    expect(route).not.toContain("Stage has not been started");
    expect(route).toMatch(/startedAt: projectStage\.startedAt \?\? new Date\(\)/);
  });
});

describe("handover deliverables after a reopen", () => {
  it("a ZIP downloaded in Handover before a reopen still counts after the stage is re-activated", () => {
    const handoverStarted = day(10);
    const zipBeforeReopen = day(11);
    expect(countsForHandover(zipBeforeReopen, handoverStarted)).toBe(true);
    expect(countsForHandover(day(9), handoverStarted)).toBe(false);
    expect(countsForHandover(day(11), null)).toBe(false);
  });

  it("re-activating a stage keeps its first startedAt", () => {
    const engine = src("src/lib/ai/engine.ts");
    expect(engine).not.toMatch(/status: "active", startedAt: new Date\(\)/);
    expect(engine.match(/startedAt: projectStage\.startedAt \?\? new Date\(\)/g)).toHaveLength(2);
  });

  it("records a Handover ZIP even when a Development ZIP already exists", () => {
    expect(shouldRecordZip(null, null)).toBe(true);
    expect(shouldRecordZip(day(5), null)).toBe(false);
    expect(shouldRecordZip(day(5), day(10))).toBe(true);
    expect(shouldRecordZip(day(11), day(10))).toBe(false);
    expect(src("src/app/api/export/zip/route.ts")).toContain("shouldRecordZip(");
  });
});
