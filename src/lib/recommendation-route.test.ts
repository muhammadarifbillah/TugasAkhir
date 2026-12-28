import { beforeEach, expect, it, vi } from "vitest";
import { PATCH } from "@/app/api/recommendations/[id]/route";
import { Prisma } from "@/generated/prisma/client";

const mocks = vi.hoisted(() => ({ find: vi.fn(), update: vi.fn(), updateMany: vi.fn(), audit: vi.fn() }));
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/validate-csrf", () => ({ validateCsrfRequest: async () => null }));
vi.mock("@/lib/rate-limit", () => ({ rateLimited: () => false }));
vi.mock("@/lib/audit", () => ({ requestIp: () => null, writeAudit: mocks.audit }));
vi.mock("@/lib/prisma", () => ({ prisma: { aiRecommendation: { findUnique: mocks.find, update: mocks.update, updateMany: mocks.updateMany } } }));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.find.mockResolvedValue({ id: "r1", projectStage: { projectId: "p1", project: { userId: "u1" } } });
});
const tick = async () => {
  const res = await PATCH(new Request("http://test/", { method: "PATCH", body: JSON.stringify({ isApplied: true }) }), { params: Promise.resolve({ id: "r1" }) });
  return { status: res.status, body: await res.json() };
};

it("saves a tick", async () => {
  mocks.updateMany.mockResolvedValue({ count: 1 });
  expect(await tick()).toEqual({ status: 200, body: { ok: true, id: "r1", isApplied: true } });
  expect(mocks.updateMany).toHaveBeenCalledWith({ where: { id: "r1" }, data: { isApplied: true } });
  expect(mocks.audit).toHaveBeenCalledTimes(1);
});

it("answers 404 when a new check took the recommendation away in the meantime", async () => {
  mocks.update.mockRejectedValue(new Prisma.PrismaClientKnownRequestError("No record was found for an update.", { code: "P2025", clientVersion: "7" }));
  mocks.updateMany.mockResolvedValue({ count: 0 });
  expect(await tick()).toEqual({ status: 404, body: { error: "Not found", code: "NOT_FOUND" } });
  expect(mocks.audit).not.toHaveBeenCalled();
});
