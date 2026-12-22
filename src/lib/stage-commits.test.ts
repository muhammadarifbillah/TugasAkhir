import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { stageCommits } from "./stage-commits";

const at = (day: number) => new Date(Date.UTC(2026, 0, day));

describe("stageCommits", () => {
  it("returns [] without snapshots", () => {
    expect(stageCommits([])).toEqual([]);
  });

  it("makes one commit per stage in orderIndex order, using the newest snapshot", () => {
    const commits = stageCommits([
      { stageCode: "development", orderIndex: 2, createdAt: at(5), codeArtifacts: { "a.ts": "old" } },
      { stageCode: "design", orderIndex: 1, createdAt: at(2), codeArtifacts: { "d.css": "x" } },
      { stageCode: "development", orderIndex: 2, createdAt: at(9), codeArtifacts: { "a.ts": "new" } },
    ]);
    expect(commits).toEqual([
      { message: "stage/2-design: design snapshot", files: { "d.css": "x" } },
      { message: "stage/3-development: development snapshot", files: { "a.ts": "new" } },
    ]);
  });

  it("skips stages with no usable files and drops unsafe or secret paths", () => {
    const commits = stageCommits([
      { stageCode: "analysis", orderIndex: 0, createdAt: at(1), codeArtifacts: {} },
      {
        stageCode: "development",
        orderIndex: 2,
        createdAt: at(2),
        codeArtifacts: { "../evil.ts": "x", ".env": "SECRET=1", "ok.ts": "1" },
      },
    ]);
    expect(commits).toEqual([{ message: "stage/3-development: development snapshot", files: { "ok.ts": "1" } }]);
  });

  it("is fed only the newest snapshot of each stage by the push route and auto-save", () => {
    const route = readFileSync(join(process.cwd(), "src/app/api/github/push/route.ts"), "utf8");
    expect(route).toMatch(/loadStageCommits\(projectId\)/);
    const job = readFileSync(join(process.cwd(), "src/lib/github-sync-job.ts"), "utf8");
    expect(job).toMatch(/distinct: \["projectStageId"\],\s*orderBy: \{ createdAt: "desc" \}/);
  });
});
