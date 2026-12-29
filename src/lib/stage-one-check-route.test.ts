import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as CHECK } from "@/app/api/projects/[id]/analysis/route";
import { runStageTurn } from "@/lib/ai/engine";
import { defaultNeeds } from "./project-needs";
import { defaultSecurity } from "./security-controls";
import { classifyProposal } from "./stage-one-check";

type Row = Record<string, unknown>;
interface Rec extends Row { id: string; isApplied: boolean; basis: string[]; linked?: boolean }

/** One project in memory, behind the calls the route, the engine and persistStageResult make. */
const world = vi.hoisted(() => ({
  project: {} as Record<string, unknown>,
  stage: {} as Record<string, unknown>,
  recs: [] as { id: string; isApplied: boolean; basis: string[]; linked?: boolean; [key: string]: unknown }[],
  generate: vi.fn(),
  limited: vi.fn(),
  audit: vi.fn(),
}));

vi.mock("ai", () => ({ generateText: world.generate }));
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/validate-csrf", () => ({ validateCsrfRequest: async () => null }));
vi.mock("@/lib/rate-limit", () => ({ rateLimited: world.limited }));
vi.mock("@/lib/audit", () => ({ requestIp: () => null, writeAudit: world.audit }));
vi.mock("@/lib/ai/resolve-model", () => ({ resolveUserModel: async () => ({ model: "m", temperature: 0, maxTokens: 1000 }) }));
vi.mock("@/lib/prisma", () => {
  const w = world;
  const project = async () => structuredClone(w.project);
  const stage = async () => ({ ...w.stage, stage: { code: "analysis", orderIndex: 0 }, project: structuredClone(w.project), recommendations: [...w.recs] });
  const matches = (rec: (typeof w.recs)[number], where: Record<string, never> = {}) => {
    const { id, isApplied, links, OR } = where as {
      id?: { in?: string[]; notIn?: string[] }; isApplied?: boolean; links?: { none: object }; OR?: { id: string; originMessageId: string | null }[];
    };
    return (
      (id?.in?.includes(rec.id) ?? true) && !id?.notIn?.includes(rec.id) && (isApplied === undefined || rec.isApplied === isApplied) &&
      !(links && rec.linked) && (OR?.some((o) => o.id === rec.id && o.originMessageId === rec.originMessageId) ?? true)
    );
  };
  const none = async () => [];
  const db: Record<string, unknown> = {
    project: { findUnique: project, findUniqueOrThrow: project, update: async ({ data }: { data: object }) => Object.assign(w.project, structuredClone(data)) },
    projectStage: {
      findUnique: stage, findUniqueOrThrow: stage, findMany: async () => [await stage()],
      findFirst: async ({ where }: { where: { stage: { code: string } } }) => (where.stage.code === "analysis" ? stage() : null),
      update: async () => null,
    },
    chat: { findFirst: async () => ({ id: "c1" }) },
    message: { findMany: async () => [{ role: "user", content: "Pesan lama" }], findFirst: async () => ({ id: "m1", content: "", promptMeta: null }), create: async () => null, update: async () => null },
    aiRecommendation: {
      findMany: async ({ where }: { where: Record<string, never> }) => w.recs.filter((rec) => matches(rec, where)).map((rec) => ({ ...rec, links: rec.linked ? [{ id: "l" }] : [] })),
      count: async () => w.recs.length,
      create: async ({ data }: { data: object }) => {
        const rec = { id: `new${w.recs.length}`, isApplied: false, basis: [], ...data };
        w.recs.push(rec);
        return rec;
      },
      deleteMany: async ({ where }: { where: Record<string, never> }) => {
        w.recs = w.recs.filter((rec) => !matches(rec, where));
      },
    },
    securityRequirement: { findMany: none, upsert: async () => ({ id: "r1" }) },
    nistSsdfControl: { findMany: none },
    deliverable: { count: async () => 0 },
    $queryRaw: async () => [{ id: "p1", userId: "u1" }],
    $transaction: async (run: unknown) => (typeof run === "function" ? run(db) : Promise.all(run as Promise<unknown>[])),
  };
  return { prisma: db };
});

const features = ["cart", "checkout"];
const analysis = () => (world.project.globalSpec as { analysis: Row }).analysis;
const titles = () => world.recs.map((rec) => rec.title);
const reply = (result: unknown) => ({ text: typeof result === "string" ? result : JSON.stringify(result), finishReason: "stop" });
const check = async (body: object = {}) => {
  const res = await CHECK(new Request("http://test", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ id: "p1" }) });
  return { status: res.status, body: await res.json() };
};
const state = () => structuredClone({ project: world.project, recs: world.recs });

beforeEach(() => {
  vi.clearAllMocks();
  world.generate.mockReset();
  world.limited.mockReturnValue(false);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const rec = (title: string, change: Partial<Rec> = {}): Rec => ({ id: title, title, content: title, filePath: null, originMessageId: "m0", isApplied: false, basis: [], ...change });
  world.stage = { id: "ps1", projectId: "p1", status: "active", startedAt: null };
  world.recs = [rec("open"), rec("ticked", { isApplied: true }), rec("linked", { linked: true }), rec("catalog", { basis: ["catalog"] })];
  world.project = {
    id: "p1", userId: "u1", name: "Toko", status: "in_progress", description: "Kunci sk-abcdefghijklmnopqrstuvwx", scopeRequirements: null, uiPreferences: null,
    template: "e-commerce", features, theme: null, targets: ["web"], outputLanguage: "id", languagePlan: null, designPrefs: null, uxPrefs: null,
    needs: defaultNeeds("ecommerce", features), security: defaultSecurity({ category: "ecommerce", features }), idea: { problem: "Sulit berbelanja" },
    globalSpec: { analysis: { source: "brief", briefUsed: true, reviewed: false, briefItems: ["summary"], summary: "Toko — Toko online." }, marker: 1 },
  };
});

it("a check is told the stack in force, and no other", async () => {
  Object.assign(analysis(), { recommendedStack: { framework: "Laravel" }, briefItems: ["summary", "ai:stack"] });
  world.project.languagePlan = { recommendedStack: { framework: "Gin" }, securityRequirements: [], decidedByUser: false };
  world.generate.mockResolvedValue(reply({ recommendations: [] }));
  expect((await check()).status).toBe(200);
  const sent = JSON.stringify(world.generate.mock.calls[0][0]);
  expect(sent).toContain("Stack in use: Gin.");
  expect(sent).not.toContain("Laravel");
  // The check stands, and it repaired nothing behind the user's back.
  expect(analysis()).toMatchObject({ checkedAt: expect.any(String), recommendedStack: { framework: "Laravel" } });
});

describe("a check of all of Stage 1", () => {
  it("that finds nothing asks once, records the check and drops only open recommendations of earlier ones", async () => {
    analysis().proposal = { id: "old", createdAt: "", items: [{ id: "x", step: "security", target: "requirements", value: "Rotate keys" }] };
    world.generate.mockResolvedValue(reply({ recommendations: [] }));
    expect((await check()).status).toBe(200);
    expect(world.generate).toHaveBeenCalledTimes(1);
    expect(titles()).toEqual(["ticked", "linked", "catalog"]);
    expect(new Date(analysis().checkedAt as string).toISOString()).toBe(analysis().checkedAt);
    expect(analysis()).not.toHaveProperty("proposal");
    expect(world.project.globalSpec).toMatchObject({ marker: 1, analysis: { summary: "Toko — Toko online.", reviewed: false } });
  });

  it("keeps what it found, with only the choices that exist as basis", async () => {
    const basis = ["feature.checkout", "idea.problem", "targets.web", "security.level", "feature.gone", "idea.mvp", "targets.mobile"];
    world.generate.mockResolvedValue(reply({ roles: ["Kurir"], recommendations: [{ title: "Guest orders", content: "x", basis }] }));
    expect((await check()).status).toBe(200);
    expect(titles()).toEqual(["ticked", "linked", "catalog", "Guest orders"]);
    expect(world.recs.at(-1)!.basis).toEqual(basis.slice(0, 4));
    expect(analysis()).toMatchObject({ proposal: { items: [{ target: "roles", value: "Kurir" }] } });
    expect(analysis()).toHaveProperty("checkedAt");
  });

  it("sends a prompt without the secrets the user typed, and a system prompt that asks for no minimum", async () => {
    world.generate.mockResolvedValue(reply({ recommendations: [] }));
    await check();
    const [{ system, messages }] = world.generate.mock.calls[0];
    expect(system).toContain("Kunci [REDACTED]");
    // The brief is there once, and nothing of an earlier conversation or brief.
    expect(messages).toHaveLength(1);
    expect(messages[0].content).not.toContain("Kunci");
    expect(system).not.toContain("=== CLARIFICATION ===");
    expect(messages.at(-1).content).toContain("An empty list is a valid answer. Do not invent findings.");
    expect(system + messages.at(-1).content).not.toMatch(/AT LEAST \d|at least 3|sk-abc/);
  });

  it.each([
    ["prose", "Semuanya baik.", 2],
    ["JSON that answers nothing", { error: "overloaded" }, 2],
    ["JSON with only a question", { choices: { question: "Which?", options: [{ label: "A" }, { label: "B" }] } }, 2],
  ])("that gets %s back twice fails and changes nothing", async (_, text, calls) => {
    analysis().checkedAt = "2026-01-01T00:00:00.000Z";
    const before = state();
    world.generate.mockResolvedValue(reply(text));
    expect(await check()).toMatchObject({ status: 502, body: { error: "AI_BAD_RESPONSE" } });
    expect(world.generate).toHaveBeenCalledTimes(calls);
    expect(state()).toEqual(before);
    expect(world.audit).not.toHaveBeenCalledWith("u1", "UPDATE_PROJECT", expect.anything(), null);
  });

  it("keeps findings and suggestions that arrive while the AI is reading", async () => {
    const item = (id: string) => ({ id, step: "security", target: "requirements", value: id });
    analysis().proposal = { id: "p", createdAt: "", items: [item("before")] };
    world.generate.mockImplementation(async () => {
      world.recs.push({ id: "chat", title: "chat", originMessageId: "m9", isApplied: false, basis: [] });
      world.recs.find((r) => r.id === "open")!.originMessageId = "m9";
      analysis().proposal = { id: "p", createdAt: "", items: [item("before"), item("meanwhile")] };
      return reply({ extraRequirements: ["Found"], recommendations: [] });
    });
    expect((await check()).status).toBe(200);
    expect(titles()).toEqual(["open", "ticked", "linked", "catalog", "chat"]);
    expect((analysis().proposal as { items: Row[] }).items.map((i) => i.value)).toEqual(["meanwhile", "Found"]);
  });

  it("keeps a suggestion that another reply offers again meanwhile", async () => {
    const items = classifyProposal(world.project as never, {}, { extraRequirements: ["Again", "Gone"] });
    analysis().proposal = { id: "p", createdAt: "", items };
    let turns = 0;
    world.generate.mockImplementation(async () => {
      if (++turns > 1) return reply({ extraRequirements: ["again"] });
      await runStageTurn({ userId: "u1", projectId: "p1", projectStageId: "ps1", userPrompt: "Lagi?" });
      return reply({ recommendations: [] });
    });
    expect((await check()).status).toBe(200);
    expect(turns).toBe(2);
    expect((analysis().proposal as { items: Row[] }).items.map((i) => i.value)).toEqual(["Again"]);
  });

  it("with a finding nobody can read keeps the others and the old ones, and is incomplete", async () => {
    world.generate.mockResolvedValue(reply({ recommendations: [{ title: "New", content: "x", basis: null }, { title: ["?"] }] }));
    expect(await check()).toMatchObject({ status: 200, body: { incomplete: true } });
    expect(titles()).toEqual(["open", "ticked", "linked", "catalog", "New"]);
    expect(analysis()).not.toHaveProperty("checkedAt");
  });

  it("keeps the findings of another check that ran at the same time", async () => {
    let turn = 0;
    world.generate.mockImplementation(async () => {
      const title = `from ${++turn}`;
      await new Promise((r) => setTimeout(r, 20 * turn));
      return reply({ recommendations: [{ title, content: "x" }] });
    });
    expect((await Promise.all([check(), check()])).map((r) => r.status)).toEqual([200, 200]);
    expect(titles()).toEqual(["ticked", "linked", "catalog", "from 1", "from 2"]);
  });

  it("without the findings offers the rest, deletes nothing and says it is incomplete", async () => {
    analysis().proposal = { id: "p", createdAt: "", items: [{ id: "x", step: "security", target: "requirements", value: "Old" }] };
    world.generate.mockResolvedValue(reply({ extraRequirements: ["Rotate keys"] }));
    expect(await check()).toMatchObject({ status: 200, body: { incomplete: true } });
    expect(titles()).toContain("open");
    expect(analysis()).not.toHaveProperty("checkedAt");
    expect((analysis().proposal as { items: Row[] }).items.map((i) => i.value)).toEqual(["Old", "Rotate keys"]);
    world.generate.mockResolvedValue(reply({ stage_result: { recommendations: null } }));
    expect(await check()).toMatchObject({ status: 200, body: { incomplete: false } });
    expect(titles()).not.toContain("open");
  });

  it("names the findings that stay as known, and in a check of one part all of them", async () => {
    world.generate.mockResolvedValue(reply({ recommendations: [] }));
    await check({ step: "recommendations" });
    await check();
    const listed = world.generate.mock.calls.map(([{ messages }]) => ["open", "ticked", "linked", "catalog"].filter((t) => messages[0].content.includes(`\n- ${t}\n`)));
    expect(listed).toEqual([["open", "ticked", "linked", "catalog"], ["ticked", "linked", "catalog"]]);
  });

  it("that is cancelled changes nothing", async () => {
    const before = state();
    world.generate.mockRejectedValue(Object.assign(new Error("aborted"), { name: "AbortError" }));
    expect((await check()).status).toBe(504);
    expect(state()).toEqual(before);
  });

  it("does not count as a check of a brief that changed while the AI was reading it", async () => {
    world.generate.mockImplementation(async () => {
      world.project.idea = { problem: "Lain" };
      return reply({ recommendations: [{ title: "New", content: "x" }] });
    });
    expect((await check()).status).toBe(200);
    expect(titles()).toContain("New");
    expect(analysis()).not.toHaveProperty("checkedAt");
  });

  it("writes nothing when the stage was finished meanwhile", async () => {
    const before = state();
    world.generate.mockImplementation(async () => {
      world.stage.status = "completed";
      return reply({ recommendations: [] });
    });
    expect(await check()).toMatchObject({ status: 409, body: { error: "STAGE_LOCKED" } });
    expect(state()).toEqual(before);
  });
});

it("a check of one part judges nothing else: it deletes nothing and is not recorded as a check", async () => {
  world.generate.mockResolvedValue(reply({ extraRequirements: ["Rotate keys"] }));
  expect((await check({ step: "security" })).status).toBe(200);
  expect(titles()).toEqual(["open", "ticked", "linked", "catalog"]);
  expect(analysis()).not.toHaveProperty("checkedAt");
  expect(analysis()).toMatchObject({ proposal: { items: [{ value: "Rotate keys" }] } });
  for (const [step, result, incomplete] of [
    ["security", { recommendations: [] }, true], ["security", { extraRequirements: [] }, false], ["scope", { roles: [] }, true], ["scope", { roles: null, idea: null }, false],
    ["data", { roles: [] }, true], ["stack", { recommendations: [] }, true], ["stack", { recommendedStack: { framework: "Gin" } }, false], ["recommendations", { roles: [] }, true],
  ] as const) {
    world.generate.mockResolvedValue(reply(result));
    expect(await check({ step }), `${step} ${JSON.stringify(result)}`).toMatchObject({ status: 200, body: { incomplete } });
  }
  // A decided stack is asked about instead.
  world.project.needs = { ...defaultNeeds("ecommerce", features), stack: { mode: "custom", framework: "Laravel" } };
  world.generate.mockResolvedValue(reply({ recommendations: [] }));
  expect(await check({ step: "stack" })).toMatchObject({ status: 200, body: { incomplete: false } });
  for (const text of ["Maaf", { error: "overloaded" }]) {
    world.generate.mockResolvedValue(reply(text));
    expect(await check({ step: "security" })).toMatchObject({ status: 502, body: { error: "AI_BAD_RESPONSE" } });
  }
});

it.each([
  ["a brief that is not used yet", { source: "brief", briefUsed: false, reviewed: false, briefItems: [] }, "BRIEF_NOT_USED"],
  ["a project without a brief-based Stage 1", { summary: "Old" }, "NOT_BRIEF_BASED"],
])("refuses %s without asking the AI", async (_, stored, code) => {
  world.project.globalSpec = { analysis: stored };
  for (const body of [{}, { step: "scope" }]) expect(await check(body)).toMatchObject({ status: 409, body: { code } });
  expect(world.generate).not.toHaveBeenCalled();
});

describe("a chat turn in Stage 1", () => {
  const chat = () => runStageTurn({ userId: "u1", projectId: "p1", projectStageId: "ps1", userPrompt: "Apa risikonya?" });

  it("asks for no more recommendations when the project has a brief", async () => {
    world.generate.mockResolvedValue(reply({ recommendations: [] }));
    await chat();
    expect(world.generate).toHaveBeenCalledTimes(1);
    const [{ system, messages }] = world.generate.mock.calls[0];
    expect(system).toContain("=== CLARIFICATION ===");
    // The old message has no reply, and two turns of the user in a row are one.
    expect(messages).toHaveLength(1);
    expect(messages[0].content).toMatch(/^Pesan lama\n\n/);
    expect(titles()).toContain("open");
    expect(analysis()).not.toHaveProperty("checkedAt");
  });

  it("still tops up to three without one", async () => {
    world.project.globalSpec = {};
    world.generate.mockResolvedValue(reply({ summary: "S", recommendations: [] }));
    await chat();
    expect(world.generate).toHaveBeenCalledTimes(2);
    expect(world.generate.mock.calls[1][0].system).toContain("exactly 3 additional items");
  });
});
