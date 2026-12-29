import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("final wave A4: minor server fixes", () => {
  it("the scan's save transaction may take 20 s", () => {
    const src = read("src/app/api/projects/[id]/scan/route.ts");
    expect(src).toContain("}, { timeout: 20_000 }).then(");
  });

  it.each([
    ["src/app/api/projects/[id]/route.ts", "applyBriefPatch("],
    ["src/app/api/projects/[id]/analysis/brief/route.ts", "fillFromBrief("],
    ["src/app/api/projects/[id]/analysis/proposal/route.ts", "applyBriefPatch("],
    ["src/app/api/projects/[id]/analysis/additions/route.ts", "applyBriefPatch("],
    ["src/app/api/projects/[id]/analysis/route.ts", "finishCheck("],
  ])("the transaction in %s that calls %s may take 20 s as well", (path, call) => {
    const src = read(path);
    const rest = src.slice(src.indexOf(call, src.indexOf("prisma.$transaction(")));
    expect(rest.slice(0, rest.indexOf("NextResponse.json("))).toContain("{ timeout: 20_000 });");
  });

  it("fix round 1 (7): the badge answer carries no scoreStale, nothing reads it", () => {
    expect(read("src/app/api/badge/[projectId]/route.ts")).not.toContain("scoreStale");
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

  it("closer 1: database POST counts one rate-limit hit", () => {
    const src = read("src/app/api/projects/[id]/database/route.ts");
    const post = src.slice(src.indexOf("export async function POST"), src.indexOf("export async function DELETE"));
    expect(post.match(/rateLimited\(/g)).toHaveLength(1);
    expect(post).toContain('{ error: "Too many requests. Slow down." }, { status: 429 }');
  });

  it("closer 3: RESCAN_FIRST says the scanner must be available on the server", () => {
    expect(read("src/app/api/stages/reopen/route.ts")).toMatch(/RESCAN_FIRST:\s*"[^"]*scanner must be available on this server/);
  });

  it("finalize uses blockingThrough instead of its own checklist loop", () => {
    const src = read("src/app/api/projects/[id]/finalize/route.ts");
    expect(src).toContain("loadBlockingThrough(id, Infinity)");
    expect(src).not.toContain("completionGaps");
  });
});
