import { beforeEach, describe, expect, it, vi } from "vitest";
import { runBuildTurn, runPlanTurn, runStageTurn } from "./engine";

interface Message { id: string; role: string; content: string; promptMeta: Record<string, unknown> | null; createdAt: Date }

/** One stage with its chat in memory, behind the calls the engine makes. */
const world = vi.hoisted(() => ({ messages: [] as unknown[], generate: vi.fn(), persist: vi.fn() }));
const messages = () => world.messages as Message[];

vi.mock("ai", () => ({ generateText: world.generate }));
vi.mock("@/lib/audit", () => ({ writeAudit: async () => {} }));
vi.mock("@/lib/ai/resolve-model", () => ({ resolveUserModel: async () => ({ model: "m", temperature: 0, maxTokens: 1000 }) }));
vi.mock("@/lib/ai/result", async (original) => ({ ...(await original<typeof import("./result")>()), persistStageResult: world.persist }));
vi.mock("@/lib/prisma", () => {
  const all = () => world.messages as Message[];
  const newest = (role?: string) => all().filter((m) => !role || m.role === role).reverse();
  const project = { id: "p1", userId: "u1", name: "Toko", status: "in_progress", outputLanguage: "id", globalSpec: null, template: "blog", features: [], targets: ["web"] };
  const db = {
    projectStage: { findUnique: async () => ({ id: "ps1", status: "active", stage: { code: "design" }, project }) },
    project: { findUnique: async () => project },
    chat: { findFirst: async () => ({ id: "c1" }) },
    aiRecommendation: { findMany: async () => [], count: async () => 0 },
    deliverable: { count: async () => 0 },
    message: {
      findMany: async ({ take }: { take: number }) => newest().slice(0, take),
      findFirst: async ({ where }: { where: { role: string } }) => newest(where.role)[0] ?? null,
      create: async ({ data }: { data: Omit<Message, "id" | "createdAt"> }) => {
        const row = { ...data, id: `m${all().length}`, createdAt: new Date(2026, 0, 1, 0, all().length) };
        all().push(row);
        return row;
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<Message> }) => Object.assign(all().find((m) => m.id === where.id)!, data),
    },
    $transaction: async (run: Promise<unknown>[]) => Promise.all(run),
  };
  return { prisma: db };
});

const PLAN = { type: "plan", summary: "s", actions: [{ step: 1, description: "d", files: [], impact: "i" }], estimatedSubSteps: [] };
const CHOICES = { question: "Which login?", options: [{ label: "Email" }, { label: "Google" }] };
const TALK = "I would rather talk about the weather.";
const answer = (reply: unknown, finishReason = "stop") => ({ text: typeof reply === "string" ? reply : JSON.stringify(reply), finishReason, usage: { inputTokens: 10, outputTokens: 5 } });
const answers = (...replies: ReturnType<typeof answer>[]) => replies.forEach((reply) => world.generate.mockResolvedValueOnce(reply));
const input = { userId: "u1", projectId: "p1", projectStageId: "ps1", userPrompt: "Plan the site." };
const say = (role: string, content: string, promptMeta: Message["promptMeta"] = null) =>
  messages().push({ id: `m${messages().length}`, role, content, promptMeta, createdAt: new Date(2026, 0, 1, 0, messages().length) });
const sent = (call = 0) => world.generate.mock.calls[call][0] as { system: string; messages: { role: string; content: string }[]; abortSignal: AbortSignal };
const shown = () => messages().map((m) => [m.role, m.content]);

beforeEach(() => {
  world.messages = [];
  world.generate.mockReset();
  world.persist.mockReset().mockResolvedValue({ recommendations: [1, 2, 3], securityScore: null, snapshotSaved: false });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("a plan turn", () => {
  it("sends the chat so far exactly as a stage turn does", async () => {
    say("user", "Earliest");
    for (let n = 1; n <= 6; n++) {
      say("user", `Question ${n} with sk-abcdefghijklmnopqrstuvwx`);
      say("assistant", `Answer ${n}\n\`\`\`json\n{"summary":"x"}\n\`\`\``);
    }
    const before = structuredClone(world.messages);
    answers(answer(PLAN));
    await runPlanTurn(input);
    world.messages = before;
    answers(answer({ summary: "ok" }));
    await runStageTurn(input);
    expect(sent(0).messages).toEqual(sent(1).messages);
    expect(sent(0).messages).toHaveLength(13);
    expect(sent(0).messages.slice(0, 2)).toEqual([{ role: "user", content: "Question 1 with [REDACTED]" }, { role: "assistant", content: "Answer 1" }]);
    expect(sent(0).messages.at(-1)).toEqual({ role: "user", content: "Plan the site." });
    // One format each.
    expect(sent(0).system).toContain("=== PLAN MODE ===");
    expect(sent(0).system).not.toContain("stage_result");
    expect(sent(1).system).not.toContain("=== PLAN MODE ===");
  });

  it("still knows the last thing that was said after a very long reply, as every turn does", async () => {
    say("user", "short");
    say("assistant", `${"x".repeat(50_000)} the end`);
    const before = structuredClone(world.messages);
    for (const [run, reply] of [[runPlanTurn, PLAN], [runStageTurn, { summary: "ok" }], [runBuildTurn, { summary: "ok" }]] as const) {
      world.messages = structuredClone(before);
      world.generate.mockReset();
      answers(answer(reply));
      await run({ ...input, approvedPlan: PLAN as never });
      expect(sent().messages.map(({ role }) => role), run.name).toEqual(["user", "assistant", "user"]);
      expect(sent().messages[1].content, run.name).toMatch(/^x+\n\[… \d+ characters left out …\]\nx+ the end$/);
    }
  });

  it("asks once more for a reply that tried to be a plan, with the same limits, and keeps the good one", async () => {
    answers(answer({ type: "plan", summary: "s" }), answer(PLAN));
    const { signal } = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "any");
    const turn = await runPlanTurn({ ...input, signal });
    expect(turn).toMatchObject({ plan: PLAN, choices: null, truncated: false, reply: JSON.stringify(PLAN) });
    expect(world.generate).toHaveBeenCalledTimes(2);
    expect(timeout.mock.calls.map(([signals]) => (signals as AbortSignal[])[0])).toEqual([signal, signal]);
    expect(sent(1).messages).toEqual(sent(0).messages);
    expect(sent(1).system).toContain('could not be parsed as the required "plan" JSON');
    expect(sent(1).system).not.toContain("stage_result");
    expect(shown()).toEqual([["user", "Plan the site."], ["assistant", JSON.stringify(PLAN)]]);
    expect(messages()[1].promptMeta).toMatchObject({ mode: "plan", usage: { prompt: 10, completion: 5 } });
  });

  it("asks only once more, and then shows the first reply", async () => {
    answers(answer({ summary: "s" }), answer({ summary: "t" }), answer(PLAN));
    expect(await runPlanTurn(input)).toMatchObject({ plan: null, choices: null, reply: '{"summary":"s"}' });
    expect(world.generate).toHaveBeenCalledTimes(2);
    expect(shown()).toHaveLength(2);
  });

  it("does not ask again after conversation or a question", async () => {
    answers(answer(TALK));
    expect(await runPlanTurn(input)).toMatchObject({ plan: null, choices: null, reply: TALK, truncated: false });
    answers(answer({ choices: CHOICES }));
    expect(await runPlanTurn(input)).toMatchObject({ plan: null, choices: CHOICES });
    expect(world.generate).toHaveBeenCalledTimes(2);
    // Stored, so that the buttons are still there after a reload.
    expect(messages().at(-1)!.promptMeta).toMatchObject({ mode: "plan", choices: CHOICES });
    expect(world.persist).not.toHaveBeenCalled();
  });

  it("asks again after no answer at all", async () => {
    answers(answer(" "), answer(PLAN));
    expect(await runPlanTurn(input)).toMatchObject({ plan: PLAN });
  });

  it("says that a reply was cut off, unless the second one is whole", async () => {
    const cut = JSON.stringify(PLAN).slice(0, 40);
    answers(answer(cut, "length"), answer(cut, "length"));
    expect(await runPlanTurn(input)).toMatchObject({ plan: null, truncated: true });
    expect(sent(1).system).toContain("because it was cut off by the output limit");
    // A plan with fewer files would hide what the build changes.
    expect(sent(1).system).not.toContain("only the most important files");
    answers(answer(cut, "length"), answer(PLAN));
    expect(await runPlanTurn(input)).toMatchObject({ plan: PLAN, truncated: false });
    answers(answer(TALK, "length"));
    expect(await runPlanTurn(input)).toMatchObject({ plan: null, truncated: true });
  });

  it("stores no stage result, also when that is what the model sends", async () => {
    answers(answer({ codeArtifacts: { "a.ts": "1" } }), answer({ codeArtifacts: { "a.ts": "1" } }));
    expect(await runPlanTurn(input)).toMatchObject({ plan: null });
    expect(world.persist).not.toHaveBeenCalled();
  });
});

describe("trying a plan turn again", () => {
  const again = { ...input, retry: true };

  it("replaces the reply, sends the message once and counts both calls", async () => {
    say("user", "Hello");
    say("assistant", "Hi");
    answers(answer(TALK), answer(PLAN));
    await runPlanTurn(input);
    expect(await runPlanTurn(again)).toMatchObject({ plan: PLAN });
    expect(sent(1).messages).toEqual(sent(0).messages);
    expect(shown()).toEqual([["user", "Hello"], ["assistant", "Hi"], ["user", "Plan the site."], ["assistant", JSON.stringify(PLAN)]]);
    expect(messages().at(-1)!.promptMeta).toMatchObject({ mode: "plan", usage: { prompt: 20, completion: 10 } });
  });

  it("changes nothing when the model cannot be reached", async () => {
    answers(answer(TALK));
    await runPlanTurn(input);
    const before = structuredClone(world.messages);
    world.generate.mockRejectedValueOnce(new Error("down"));
    await expect(runPlanTurn(again)).rejects.toThrow("down");
    expect(world.messages).toEqual(before);
  });

  it("is a turn of its own when the chat has moved on", async () => {
    answers(answer(TALK));
    await runPlanTurn(input);
    say("user", "Something else");
    say("assistant", "Yes?", { mode: "plan" });
    answers(answer(PLAN));
    await runPlanTurn(again);
    expect(shown().slice(-3)).toEqual([["assistant", "Yes?"], ["user", "Plan the site."], ["assistant", JSON.stringify(PLAN)]]);
  });

  it("never writes over the reply of a stage or a build", async () => {
    say("user", input.userPrompt);
    say("assistant", "Stage result", { stage: "design" });
    answers(answer(PLAN));
    await runPlanTurn(again);
    expect(shown().map(([, content]) => content)).toEqual([input.userPrompt, "Stage result", input.userPrompt, JSON.stringify(PLAN)]);
  });
});

describe("a build turn", () => {
  const build = { ...input, userPrompt: "Execute the approved plan: s", approvedPlan: PLAN as never };

  it("stores a file that came as an object, without a second call", async () => {
    answers(answer({ codeArtifacts: { "scope.json": { goal: "Notes" } } }));
    const turn = await runBuildTurn(build);
    expect(turn.result?.codeArtifacts).toEqual({ "scope.json": '{\n  "goal": "Notes"\n}' });
    expect(world.persist.mock.calls[0][0].result.codeArtifacts).toEqual({ "scope.json": '{\n  "goal": "Notes"\n}' });
    expect(world.generate).toHaveBeenCalledTimes(1);
  });

  it("marks a reply whose results were not stored", async () => {
    answers(answer({ codeArtifacts: { "a.ts": "1" } }));
    world.persist.mockRejectedValue(new Error("no database"));
    await expect(runBuildTurn(build)).rejects.toThrow("no database");
    expect(messages().at(-1)!.promptMeta).toMatchObject({ mode: "build", notSaved: true });
  });
});
