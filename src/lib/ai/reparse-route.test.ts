import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/chat/reparse/route";

const world = vi.hoisted(() => ({ message: {} as object, persist: vi.fn() }));
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/validate-csrf", () => ({ validateCsrfRequest: async () => null }));
vi.mock("@/lib/stage-guard", () => ({ loadStageGuard: async () => ({}), stageWriteError: () => null, StageLockedError: class extends Error {} }));
vi.mock("@/lib/ai/result", async (original) => ({ ...(await original<typeof import("./result")>()), persistStageResult: world.persist }));
vi.mock("@/lib/prisma", () => ({
  prisma: { projectStage: { findUnique: async () => ({ id: "ps1", project: { userId: "u1" } }) }, message: { findFirst: async () => world.message } },
}));

const read = async (content: object, promptMeta: object) => {
  world.message = { content: JSON.stringify(content), promptMeta };
  const res = await POST(new Request("http://test", { method: "POST", body: JSON.stringify({ projectStageId: "ps1" }) }));
  return { status: res.status, body: await res.json() };
};

beforeEach(() => void world.persist.mockReset().mockResolvedValue({}));

it("reading a reply again stores a stage result, but never one that was given in plan mode", async () => {
  const result = { codeArtifacts: { "a.ts": "1" } };
  expect((await read(result, { mode: "plan" })).status).toBe(422);
  expect(world.persist).not.toHaveBeenCalled();
  expect((await read(result, { mode: "build" })).status).toBe(200);
  expect(world.persist).toHaveBeenCalledTimes(1);
});

it("reads a plan as leniently as the turn itself did", async () => {
  const { status, body } = await read({ plan: { summary: "s", actions: [{ step: "1", description: "d" }] } }, { mode: "plan" });
  expect(status).toBe(200);
  expect(body.plan.actions).toEqual([{ step: 1, description: "d", files: [], impact: "" }]);
  expect(world.persist).not.toHaveBeenCalled();
});
