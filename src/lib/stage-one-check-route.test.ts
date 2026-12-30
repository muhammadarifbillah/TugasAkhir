import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as BUILD } from "@/app/api/chat/build/route";
import { POST as PLAN } from "@/app/api/chat/plan/route";
import { POST as CHAT } from "@/app/api/chat/route";
import { POST as CHECK } from "@/app/api/projects/[id]/analysis/route";
import { runStageTurn } from "@/lib/ai/engine";
import { withoutChecks } from "@/lib/chat-display";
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
  messages: [] as Record<string, unknown>[],
  /** What the chat held before, newest first. */
  history: [] as Record<string, unknown>[],
  snapshots: vi.fn(),
  /** Every write to the requirements and their links. */
  traced: vi.fn(),
  generate: vi.fn(),
  limited: vi.fn(),
  audit: vi.fn(),
}));

vi.mock("ai", () => ({ generateText: world.generate }));
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/validate-csrf", () => ({ validateCsrfRequest: async () => null }));
vi.mock("@/lib/rate-limit", () => ({ rateLimited: world.limited, rateLimitedAny: world.limited }));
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
    message: {
      findMany: async ({ take }: { take?: number }) => w.history.slice(0, take),
      count: async ({ where }: { where: { role: string; content: { startsWith: string } } }) =>
        w.history.filter((m) => m.role === where.role && String(m.content).startsWith(where.content.startsWith)).length,
      findFirst: async () => ({ id: "m1", content: "", promptMeta: null }),
      create: async ({ data }: { data: Record<string, unknown> }) => w.messages.push(data),
      update: async ({ data }: { data: object }) => Object.assign(w.messages.at(-1)!, data),
    },
    websiteSnapshot: { create: w.snapshots },
    aiRecommendation: {
      findMany: async ({ where }: { where: Record<string, never> }) => w.recs.filter((rec) => matches(rec, where)).map((rec) => ({ ...rec, links: rec.linked ? [{ id: "l" }] : [] })),
      count: async () => w.recs.length,
      create: async ({ data }: { data: object }) => {
        const rec = { id: `new${w.recs.length}`, isApplied: false, basis: [], ...data };
        w.recs.push(rec);
        return rec;
      },
      update: async ({ where, data }: { where: { id: string }; data: object }) => Object.assign(w.recs.find((rec) => rec.id === where.id)!, data),
      deleteMany: async ({ where }: { where: Record<string, never> }) => {
        w.recs = w.recs.filter((rec) => !matches(rec, where));
      },
    },
    securityRequirement: { findMany: async () => [{ id: "r1", reqId: "REQ-SEC-001" }], upsert: async () => ({ id: "r1" }), updateMany: w.traced },
    requirementLink: { findMany: none, deleteMany: w.traced, createMany: w.traced },
    nistSsdfControl: { findMany: async ({ where }: { where: { taskCode: { in: string[] } } }) => where.taskCode.in.map((taskCode) => ({ id: 7, taskCode })) },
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
  world.messages = [];
  world.history = [{ role: "user", content: "Pesan lama" }];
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
    world.generate.mockResolvedValue(reply({ roles: ["Kasir"], recommendations: [{ title: "Guest orders", content: "x", basis }] }));
    expect((await check()).status).toBe(200);
    expect(titles()).toEqual(["ticked", "linked", "catalog", "Guest orders"]);
    expect(world.recs.at(-1)!.basis).toEqual(basis.slice(0, 4));
    expect(analysis()).toMatchObject({ proposal: { items: [{ target: "roles", value: "Kasir" }] } });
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

  const answers = (...texts: string[]) => texts.forEach((text) => world.generate.mockResolvedValueOnce(reply(text)));
  const suggestions = { extraRequirements: ["Catat setiap ekspor data"], recommendations: [{ title: "Pesanan tanpa akun", content: "x" }] };
  const said = () => world.messages.at(-1)!;

  it.each(["Situs ini untuk warga sekitar.", "[Catatan] Brief tidak menyebut ongkos kirim.", 'Contohnya:\n```json\n{ "id": 1 }\n```\nItu saja.'])("is whole with an answer in prose, and changes nothing: %j", async (text) => {
    const before = state();
    answers(text);
    expect(await chat()).toMatchObject({ reply: text, result: null, unreadable: false, truncated: false, recommendations: [], changedSteps: [] });
    expect(world.generate).toHaveBeenCalledTimes(1);
    expect(state()).toEqual(before);
    expect(said()).toMatchObject({ role: "assistant", content: text, promptMeta: { saved: false } });
  });

  it("files what it suggests and nothing else, also in an approved stage", async () => {
    Object.assign(analysis(), { reviewed: true, checkedAt: "2026-01-01T00:00:00.000Z" });
    const before = state();
    const more = { summary: "Baru", codeArtifacts: { "a.ts": "1" }, deletedFiles: ["b.ts"], fixedArtifacts: { "a.ts": "2" }, architecture: ["Server"], manualBook: "# Buku", securityScore: 90, findings: [] };
    // Braces in the text before it do not matter.
    const text = `Alamatnya \`/pesanan/{id}\`. Saya mengusulkan dua hal.\n\n\`\`\`json\n${JSON.stringify({ ...suggestions, ...more })}\n\`\`\``;
    answers(text);
    expect(await chat()).toMatchObject({ unreadable: false, snapshotSaved: false, securityScore: null });
    expect(world.generate).toHaveBeenCalledTimes(1);
    expect(world.snapshots).not.toHaveBeenCalled();
    const { proposal, ...rest } = analysis() as Row & { proposal: { items: { id: string; value: unknown }[] } };
    expect({ ...world.project, globalSpec: { ...(world.project.globalSpec as object), analysis: rest } }).toEqual(before.project);
    expect(proposal.items.map((item) => item.value)).toEqual(suggestions.extraRequirements);
    expect(titles()).toEqual([...before.recs.map((rec) => rec.title), "Pesanan tanpa akun"]);
    // The chat leads to exactly these, and says nothing of results in the sub-steps.
    expect(said()).toMatchObject({ content: text, promptMeta: { saved: true, added: [proposal.items[0].id, world.recs.at(-1)!.id] } });
  });

  it("counts only what is new in the findings", async () => {
    analysis().additions = { requirements: ["Sudah diterima"], data: [] };
    const added = () => (said().promptMeta as { added: string[] }).added;
    const same = JSON.stringify({ ...suggestions, extraRequirements: [...suggestions.extraRequirements, "sudah  DITERIMA"] });
    answers(same, same, JSON.stringify({ recommendations: [{ title: "ticked", content: "x" }, { title: "Baru", content: "x" }] }));
    await chat();
    expect(added()).toHaveLength(2);
    await chat();
    expect(added()).toEqual([]);
    await chat();
    expect(added()).toEqual([world.recs.at(-1)!.id]);
    // A stack beside the one in use has no place, so nothing is promised.
    world.project.needs = { ...defaultNeeds("ecommerce", features), stack: { mode: "custom", framework: "Laravel" } };
    answers(JSON.stringify({ recommendedStack: { framework: "Gin" } }));
    await chat();
    expect(added()).toEqual([]);
  });

  it("asks once more for suggestions that cannot be read, and says so when that fails as well", async () => {
    const broken = 'Dua temuan.\n```json\n{"recommendations": [{"title": "A" "content": "x"}]}\n```';
    answers(broken, JSON.stringify(suggestions));
    expect(await chat()).toMatchObject({ unreadable: false, reply: expect.stringMatching(/^Dua temuan\./) });
    expect(titles()).toContain("Pesanan tanpa akun");
    const before = state();
    answers(broken, "{");
    expect(await chat()).toMatchObject({ unreadable: true, result: null });
    // Two objects: taking one of them would lose the other without a word.
    answers('{"roles": ["Kurir"]}\n{"roles": ["Kasir"]}', "{");
    expect(await chat()).toMatchObject({ unreadable: true, result: null });
    expect(world.generate).toHaveBeenCalledTimes(6);
    expect(state()).toEqual(before);
  });

  it.each([["the chat", () => chat()], ["a check", () => check()]] as const)("writes nothing to the traceability from %s", async (_, turn) => {
    const rec = { category: "vulnerability", severity: "high", title: "Baru", content: "Isi", nistTask: "PW.1.1", basis: ["feature.cart"] };
    const more = { requirementIds: ["REQ-SEC-001"], file: "src/a.ts", suggestedCode: "x" };
    // One of them is there already, linked to a requirement by an earlier version.
    Object.assign(world.recs.find((r) => r.id === "linked")!, { requirementIds: ["REQ-SEC-001"] });
    const threat = { threat: "Dari ancaman", mitigation: "Batasi" };
    world.generate.mockResolvedValue(reply({ recommendations: [{ ...rec, ...more }, { ...rec, ...more, title: "linked" }, threat] }));
    await turn();
    expect(world.traced).not.toHaveBeenCalled();
    const made = (title: string) => world.recs.find((r) => r.title === title);
    expect(made("Baru")).toMatchObject({ category: "vulnerability", severity: "high", content: "Isi", nistControlId: 7, basis: ["feature.cart"], requirementIds: [], filePath: null, suggestedCode: null });
    expect(made("linked")).toMatchObject({ content: "Isi", requirementIds: ["REQ-SEC-001"] });
    expect(made("Dari ancaman")).toMatchObject({ content: "Batasi" });
  });

  it.each([
    { stage_result: {} }, { stage_result: null }, { recommendations: null }, { extraRequirements: null, recommendations: [] }, { summary: "" }, { idea: { value: "" }, choices: null }, {},
  ])("takes %j for no suggestions, after prose and alone", async (empty) => {
    const before = state();
    for (const json of [JSON.stringify(empty), `\`\`\`json\n${JSON.stringify(empty, null, 2)}\n\`\`\``]) {
      answers(`Brief sudah lengkap.\n\n${json}`);
      expect(await chat(), json).toMatchObject({ reply: "Brief sudah lengkap.", result: null, unreadable: false });
      expect(said().promptMeta).not.toHaveProperty("added");
      answers(json);
      // The chat hides the JSON and says that there is nothing new, by the empty list.
      expect(await chat(), json).toMatchObject({ reply: json, result: null, unreadable: false });
      expect(said(), json).toMatchObject({ content: json, promptMeta: { added: [] } });
    }
    expect(world.generate).toHaveBeenCalledTimes(4);
    expect(state()).toEqual(before);
    // Also as the second answer, after one that could not be read.
    answers('{"roles": [', JSON.stringify(empty));
    expect(await chat()).toMatchObject({ reply: JSON.stringify(empty), unreadable: false });
    expect(said()).toMatchObject({ promptMeta: { added: [] } });
  });

  it("reads suggestions beside empty keys, and an empty second answer", async () => {
    answers(`Satu hal.\n${JSON.stringify({ idea: null, roles: null, recommendedStack: null, extraRequirements: ["Catat ekspor"], recommendations: null })}`);
    expect(await chat()).toMatchObject({ unreadable: false });
    expect((said().promptMeta as { added: string[] }).added).toHaveLength(1);
    // An example that only looks empty stays in the text.
    const example = 'Kirim `{}` atau `{"note": ""}` saja.';
    answers(example, 'Satu lagi.\n{"roles": [', '{"roles": []}');
    expect((await chat()).reply).toBe(example);
    expect(await chat()).toMatchObject({ reply: "Satu lagi.", unreadable: false });
  });

  it("is told what Stage 1 holds, with the findings and in the project's language", async () => {
    answers("Baik.");
    await chat();
    const { system } = world.generate.mock.calls[0][0];
    expect(system).toContain("=== STAGE 1 NOW ===");
    expect(system).toContain('"ticked"');
    expect(system).toContain("in Indonesian and short");
    expect(system).not.toMatch(/\bin id\b/);
    world.generate.mockResolvedValue(reply({ recommendations: [] }));
    await check();
    expect(world.generate.mock.calls.at(-1)![0].system).not.toContain("STAGE 1 NOW");
  });

  it("does not ask for JSON after an empty answer, and shows a summary that came alone as the answer", async () => {
    answers(" ");
    expect(await chat()).toMatchObject({ unreadable: true, reply: "" });
    answers('{"summary": "Situs ini untuk warga sekitar."}');
    expect((await chat()).reply).toMatch(/^Situs ini untuk warga sekitar\.\n\n\{/);
    expect(world.generate).toHaveBeenCalledTimes(2);
  });

  it("knows nothing of a check, whose prompt asks for JSON alone", async () => {
    world.generate.mockResolvedValue(reply({ recommendations: [] }));
    await check();
    const [prompt, answer] = world.messages as { role: string; content: string }[];
    const talk = [{ role: "user", content: "Halo" }, { role: "assistant", content: "Halo juga." }];
    expect(withoutChecks([...talk, prompt, answer, ...talk])).toEqual([...talk, ...talk]);
    expect(withoutChecks([prompt])).toEqual([]);
    world.history = [...talk, prompt, answer].toReversed();
    world.generate.mockResolvedValue(reply("Baik."));
    await chat();
    expect(world.generate.mock.calls.at(-1)![0].messages).toEqual([...talk, { role: "user", content: "Apa risikonya?" }]);
    // However many there were, what was said before them is still known.
    world.history = [...talk, ...Array.from({ length: 9 }, () => [prompt, answer]).flat()].toReversed();
    await chat();
    expect(world.generate.mock.calls.at(-1)![0].messages.slice(0, 2)).toEqual(talk);
  });

  it("reads an old plan as text", async () => {
    const plan = { type: "plan", summary: "Tulis cakupan.", actions: [{ step: 1, description: "Daftar halaman", files: ["a.md"], impact: "" }], estimatedSubSteps: [] };
    world.history = [{ role: "assistant", content: JSON.stringify(plan), promptMeta: { mode: "plan" } }, { role: "user", content: "Rencanakan" }];
    answers("Baik.");
    await chat();
    expect(world.generate.mock.calls[0][0].messages[1]).toEqual({ role: "assistant", content: "Tulis cakupan.\n\n1. Daftar halaman (`a.md`)" });
  });

  it("keeps storing files without a brief", async () => {
    world.project.globalSpec = { analysis: { summary: "Old" } };
    world.generate.mockResolvedValue(reply({ summary: "Baru", codeArtifacts: { "a.ts": "1" } }));
    await chat();
    expect(world.project.globalSpec).toMatchObject({ analysis: { summary: "Baru" }, codeArtifacts: { "a.ts": "1" } });
    expect(said().content).toContain("sudah tersimpan");
    expect(said().promptMeta).not.toHaveProperty("added");
  });
});

describe("the chat routes in Stage 1", () => {
  const plan = { type: "plan", summary: "s", actions: [{ step: 1, description: "d", files: ["a.ts"], impact: "" }], estimatedSubSteps: [] };
  const send = async (route: typeof CHAT, body: object = {}) => {
    const res = await route(new Request("http://test", { method: "POST", body: JSON.stringify({ projectId: "p1", projectStageId: "ps1", prompt: "Halo", ...body }) }));
    return { status: res.status, body: await res.json() };
  };

  it("refuse a plan and a build of a brief without asking the AI, and answer in the chat", async () => {
    const before = state();
    for (const refused of [await send(PLAN), await send(BUILD, { approvedPlan: plan })]) expect(refused).toMatchObject({ status: 409, body: { code: "NO_PLAN_IN_STAGE_ONE" } });
    expect(world.generate).not.toHaveBeenCalled();
    expect([state(), world.messages]).toEqual([before, []]);
    world.generate.mockResolvedValue(reply("Halo juga."));
    expect(await send(CHAT)).toMatchObject({ status: 200, body: { reply: "Halo juga.", result: null } });
  });

  it("refuse everything before the brief is used", async () => {
    analysis().briefUsed = false;
    expect(await send(CHAT)).toMatchObject({ status: 409, body: { code: "BRIEF_NOT_USED" } });
    expect(await send(PLAN)).toMatchObject({ status: 409 });
    expect(world.generate).not.toHaveBeenCalled();
  });

  it("say that the stage is finished first", async () => {
    world.stage.status = "completed";
    for (const refused of [await send(CHAT), await send(PLAN), await send(BUILD, { approvedPlan: plan })]) expect(refused).toMatchObject({ status: 409, body: { error: "STAGE_LOCKED" } });
  });

  it("plan and build without a brief as before", async () => {
    world.project.globalSpec = {};
    world.generate.mockResolvedValueOnce(reply(plan)).mockResolvedValue(reply({ summary: "S", codeArtifacts: { "a.ts": "1" } }));
    expect(await send(PLAN)).toMatchObject({ status: 200, body: { plan } });
    expect(await send(BUILD, { approvedPlan: plan })).toMatchObject({ status: 200 });
    expect(world.project.globalSpec).toMatchObject({ codeArtifacts: { "a.ts": "1" } });
  });
});
