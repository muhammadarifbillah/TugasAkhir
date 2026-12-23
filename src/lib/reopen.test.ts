import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  reopenMarker,
  reopenNote,
  reopenPendingAfterComplete,
  reopenPlan,
  type StageRow,
} from "./reopen";

function rows(statuses: StageRow["status"][]): StageRow[] {
  const codes = ["analysis", "design", "development", "testing", "handover"];
  return codes.map((code, i) => ({ id: `ps-${code}`, code, orderIndex: i, status: statuses[i] }));
}

describe("reopenPlan", () => {
  it("refuses a completed project", () => {
    const stages = rows(["completed", "completed", "completed", "completed", "completed"]);
    expect(reopenPlan("completed", stages, "design")).toEqual({ ok: false, error: "PROJECT_COMPLETED" });
  });

  it("reopens a completed stage and lists later stages that have progress", () => {
    const stages = rows(["completed", "completed", "active", "not_started", "not_started"]);
    const plan = reopenPlan("active", stages, "design");
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.target.code).toBe("design");
    expect(plan.laterToReset.map((s) => s.code)).toEqual(["development"]);
    expect(plan.noop).toBe(false);
  });

  it("is a no-op when the target is already active", () => {
    const stages = rows(["completed", "active", "not_started", "not_started", "not_started"]);
    const plan = reopenPlan("active", stages, "design");
    expect(plan.ok && plan.noop).toBe(true);
  });

  it("refuses a stage that was never completed", () => {
    const stages = rows(["completed", "completed", "active", "not_started", "not_started"]);
    expect(reopenPlan("active", stages, "testing")).toEqual({ ok: false, error: "NOT_COMPLETED" });
  });

  it("final wave A3: a finished project reopens only when a stage's checklist has gaps again", () => {
    const stages = rows(["completed", "completed", "completed", "completed", "completed"]);
    const none = { earliest: null, staleScan: false };
    expect(reopenPlan("completed", stages, "testing", none)).toEqual({ ok: false, error: "PROJECT_COMPLETED" });
    const plan = reopenPlan("completed", stages, "testing", { earliest: "testing", staleScan: false });
    expect(plan.ok && plan.reopensProject).toBe(true);
    expect(plan.ok && plan.laterToReset.map((s) => s.code)).toEqual(["handover"]);
    // A project still in progress never flips its status.
    const running = reopenPlan("active", rows(["completed", "completed", "active", "not_started", "not_started"]), "design", {
      earliest: "testing",
      staleScan: false,
    });
    expect(running.ok && running.reopensProject).toBe(false);
  });

  it("fix round 1 (3a): a finished project reopens only a stage at or before the earliest stage with gaps", () => {
    const stages = rows(["completed", "completed", "completed", "completed", "completed"]);
    const gaps = { earliest: "testing", staleScan: false };
    expect(reopenPlan("completed", stages, "handover", gaps)).toEqual({ ok: false, error: "EARLIER_STAGE_HAS_GAPS", stage: "testing" });
    expect(reopenPlan("completed", stages, "testing", gaps).ok).toBe(true);
    expect(reopenPlan("completed", stages, "design", gaps).ok).toBe(true);
  });

  it("fix round 1 (3c): a finished project whose only gap is a stale scan is told to rescan, not to reopen", () => {
    const stages = rows(["completed", "completed", "completed", "completed", "completed"]);
    expect(reopenPlan("completed", stages, "testing", { earliest: null, staleScan: true })).toEqual({ ok: false, error: "RESCAN_FIRST" });
  });

  it("reports an unknown stage code", () => {
    const stages = rows(["completed", "active", "not_started", "not_started", "not_started"]);
    expect(reopenPlan("active", stages, "nope")).toEqual({ ok: false, error: "NOT_FOUND" });
  });
});

describe("reopenMarker", () => {
  it("adds the reopen marker without touching other keys", () => {
    const pending = ["development", "testing", "handover"];
    expect(reopenMarker({ x: 1 }, "design", pending, "2026-12-21T00:00:00Z")).toEqual({
      x: 1,
      reopen: { from: "design", pending, at: "2026-12-21T00:00:00Z" },
    });
  });

  it("tolerates a missing globalSpec", () => {
    expect(reopenMarker(null, "design", [], "t")).toEqual({
      reopen: { from: "design", pending: [], at: "t" },
    });
  });
});

describe("reopen route", () => {
  it("marks as pending only the later stages that had progress and were reset", () => {
    const route = readFileSync("src/app/api/stages/reopen/route.ts", "utf8");
    expect(route).toMatch(/const pending = plan\.laterToReset\.map\(\(s\) => s\.code\);/);
    expect(route).not.toMatch(/rows\.filter\(\(r\) => r\.orderIndex > plan\.target\.orderIndex\)/);
  });
});

describe("reopenNote", () => {
  const spec = {
    reopen: { from: "design", pending: ["development", "testing", "handover"], at: "t" },
  };

  it("tells a pending stage which earlier stage changed and to adjust", () => {
    const note = reopenNote(spec, "development");
    expect(note).toContain("design");
    expect(note).toContain("adjust");
  });

  it("is null for the reopened stage itself", () => {
    expect(reopenNote(spec, "design")).toBeNull();
  });

  it("is null without a marker or for a stage that is not pending", () => {
    expect(reopenNote({ x: 1 }, "development")).toBeNull();
    expect(reopenNote(null, "development")).toBeNull();
    expect(reopenNote(spec, "analysis")).toBeNull();
  });
});

describe("reopenNote in the AI routes that build their own prompt", () => {
  const src = (path: string) => readFileSync(path, "utf8");

  it("the fix route passes the stage of the project stage it targets", () => {
    const route = src("src/app/api/projects/[id]/fix/route.ts");
    expect(route).toContain('import { reopenNote } from "@/lib/reopen"');
    expect(route).toContain("reopenNote(projectStage.project.globalSpec, projectStage.stage.code)");
  });

  it("the processes route passes the design stage and stays unguarded", () => {
    const route = src("src/app/api/projects/[id]/processes/route.ts");
    expect(route).toContain('import { reopenNote } from "@/lib/reopen"');
    expect(route).toContain('reopenNote(project.globalSpec, "design")');
    expect(route).not.toContain("loadStageGuard");
  });
});

describe("reopenPendingAfterComplete", () => {
  const spec = { x: 1, reopen: { from: "design", pending: ["development", "testing"], at: "t" } };

  it("removes the completed code from pending", () => {
    expect(reopenPendingAfterComplete(spec, "development")).toEqual({
      x: 1,
      reopen: { from: "design", pending: ["testing"], at: "t" },
    });
  });

  it("drops the reopen key once pending is empty", () => {
    const last = { x: 1, reopen: { from: "design", pending: ["handover"], at: "t" } };
    expect(reopenPendingAfterComplete(last, "handover")).toEqual({ x: 1 });
  });

  it("leaves a spec without a marker unchanged", () => {
    expect(reopenPendingAfterComplete({ x: 1 }, "design")).toEqual({ x: 1 });
    expect(reopenPendingAfterComplete(null, "design")).toEqual({});
  });
});
