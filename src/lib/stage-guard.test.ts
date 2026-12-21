import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { stageWriteError, type StageGuard } from "./stage-guard";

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
