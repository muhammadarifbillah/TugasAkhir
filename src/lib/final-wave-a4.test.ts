import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("final wave A4: minor server fixes", () => {
  it("the scan's save transaction may take 20 s", () => {
    const src = read("src/app/api/projects/[id]/scan/route.ts");
    expect(src).toContain("}, { timeout: 20_000 }).then(");
  });

  it("the badge marks a score of older code as stale", () => {
    const src = read("src/app/api/badge/[projectId]/route.ts");
    expect(src).toContain("getScoreInfo(project.globalSpec)");
    expect(src).toContain("scoreStale: score.stale");
  });

  it("models/list refuses a deactivated key", () => {
    const src = read("src/app/api/models/list/route.ts");
    expect(src).toContain("if (!keyRecord.isActive)");
    expect(src.indexOf("if (!keyRecord.isActive)")).toBeLessThan(src.indexOf("decryptSecret(keyRecord.keyEncrypted)"));
  });

  it("keys/test caps modelName at 200", () => {
    expect(read("src/app/api/keys/test/route.ts")).toContain("modelName: z.string().max(200).optional()");
  });

  it("the auto-save switch has its own rate-limit bucket, the retry keeps the push bucket", () => {
    const src = read("src/app/api/projects/[id]/github/sync/route.ts");
    expect(src).toContain('owned(request, params, "push:", 5)');
    expect(src).toContain('owned(request, params, "github-auto-save:", 20)');
  });

  it("finalize uses blockingThrough instead of its own checklist loop", () => {
    const src = read("src/app/api/projects/[id]/finalize/route.ts");
    expect(src).toContain("loadBlockingThrough(id, Infinity)");
    expect(src).not.toContain("completionGaps");
  });
});
