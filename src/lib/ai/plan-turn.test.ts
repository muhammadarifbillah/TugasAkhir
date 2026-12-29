import { beforeEach, describe, expect, it, vi } from "vitest";
import { runBuildTurn, runPlanTurn, runStageTurn } from "./engine";
import { openPlan } from "./open-plan";

interface Message { id: string; role: string; content: string; promptMeta: Record<string, unknown> | null; createdAt: Date }

/** One stage with its chat in memory, behind the calls the engine makes. */
const world = vi.hoisted(() => ({ messages: [] as unknown[], generate: vi.fn(), persist: vi.fn(), usage: vi.fn(), update: vi.fn(), stage: "design", spec: {} as object }));
const messages = () => world.messages as Message[];

vi.mock("ai", () => ({ generateText: world.generate }));
vi.mock("@/lib/audit", () => ({ writeAudit: async () => {} }));
vi.mock("@/lib/ai/resolve-model", () => ({ resolveUserModel: async () => ({ model: "m", temperature: 0, maxTokens: 1000 }) }));
vi.mock("@/lib/ai/result", async (original) => ({ ...(await original<typeof import("./result")>()), persistStageResult: world.persist }));
vi.mock("@/lib/prisma", () => {
  const all = () => world.messages as Message[];
  const newest = (role?: string) => all().filter((m) => !role || m.role === role).reverse();
  const project = () => ({ id: "p1", userId: "u1", name: "Toko", status: "in_progress", outputLanguage: "id", globalSpec: { codeArtifacts: { "here.ts": "0" }, ...world.spec }, template: "blog", features: [], targets: ["web"] });
  const db = {
    projectStage: { findUnique: async () => ({ id: "ps1", status: "active", stage: { code: world.stage }, project: project() }) },
    project: { findUnique: async () => project() },
    chat: { findFirst: async () => ({ id: "c1" }) },
    aiRecommendation: { findMany: async () => [], count: async () => 0 },
    deliverable: { count: async () => 0 },
    aiUsage: { create: world.usage },
    message: {
      findMany: async ({ take }: { take: number }) => structuredClone(newest().slice(0, take)),
      findFirst: async ({ where }: { where: { role: string } }) => newest(where.role)[0] ?? null,
      create: async ({ data }: { data: Omit<Message, "id" | "createdAt"> }) => {
        const row = { id: `m${all().length}`, ...data, createdAt: new Date(2026, 0, 1, 0, all().length) };
        all().push(row);
        return row;
      },
      findUnique: async ({ where }: { where: { id: string } }) => structuredClone(all().find((m) => m.id === where.id) ?? null),
      update: async ({ where, data }: { where: { id: string }; data: Partial<Message> }) => world.update() ?? Object.assign(all().find((m) => m.id === where.id)!, data),
    },
    $queryRaw: async () => [],
    $transaction: async (run: unknown) => (typeof run === "function" ? run(db) : Promise.all(run as Promise<unknown>[])),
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
  Object.assign(world, { messages: [], stage: "design", spec: {} });
  world.generate.mockReset();
  world.usage.mockReset();
  world.update.mockReset();
  world.persist.mockReset().mockResolvedValue({ recommendations: [1, 2, 3], securityScore: null, snapshotSaved: false });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("a plan turn", () => {
  it("sends the chat so far exactly as a stage turn does", async () => {
    say("user", "Earliest");
    for (let n = 1; n <= 6; n++) {
      say("user", `Question ${n} with sk-abcdefghijklmnopqrstuvwx`);
      say("assistant", `Answer ${n}\n\`\`\`json\n{"summary":"x","uiDesign":["y"]}\n\`\`\``);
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

  it("leaves an explanation with code or a route in it alone", async () => {
    const explained = "Each note has a route:\n\n```ts\nexport function GET() {\n  return { ok: true };\n}\n```";
    for (const text of [explained, "Use `/api/notes/{id}` for one note.", 'It answers:\n```json\n{ "id": 1 }\n```']) {
      answers(answer(text));
      expect(await runPlanTurn(input)).toMatchObject({ plan: null, choices: null, reply: text });
    }
    expect(world.generate).toHaveBeenCalledTimes(3);
  });

  it("never puts a second reply in the place of what a person can read", async () => {
    const broken = `I would start small.\n${JSON.stringify(PLAN).slice(0, 60)}`;
    answers(answer(broken), answer(PLAN));
    expect(await runPlanTurn(input)).toMatchObject({ plan: PLAN, reply: `I would start small.\n\n${JSON.stringify(PLAN)}` });
    expect(openPlan(messages())).toEqual(PLAN);
    answers(answer(TALK), answer({ summary: "ok", codeArtifacts: { "a.ts": "1" } }));
    expect((await runStageTurn(input)).reply).toMatch(new RegExp(`^${TALK}\n\n\\{`));
    expect(messages().at(-1)!.content).toContain(TALK);
  });

  it("shows the summary of a plan without actions as the message", async () => {
    answers(answer({ type: "plan", summary: "There is nothing to change.", actions: [], warnings: ["The scan is old."] }));
    const reply = "There is nothing to change.\n\n- The scan is old.";
    expect(await runPlanTurn(input)).toMatchObject({ plan: null, choices: null, reply });
    expect(world.generate).toHaveBeenCalledTimes(1);
    expect(messages().at(-1)!.content).toBe(reply);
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

  it("says of its reply whether the results were stored", async () => {
    answers(answer({ codeArtifacts: { "a.ts": "1" } }), answer({ codeArtifacts: { "a.ts": "1" } }));
    await runBuildTurn(build);
    expect(messages().at(-1)!.promptMeta).toMatchObject({ mode: "build", saved: true, usage: { prompt: 10 } });
    world.persist.mockRejectedValue(new Error("no database"));
    await expect(runBuildTurn(build)).rejects.toThrow("no database");
    expect(messages().at(-1)!.promptMeta).toMatchObject({ mode: "build", saved: false });
  });

  it("does not take a plan for a result", async () => {
    answers(answer(PLAN), answer({ codeArtifacts: { "a.ts": "1" } }));
    expect((await runBuildTurn(build)).result?.codeArtifacts).toEqual({ "a.ts": "1" });
    expect(sent(1).system).toContain('the required "stage_result" JSON');

    world.persist.mockClear();
    answers(answer(PLAN), answer({ plan: PLAN }));
    expect(await runBuildTurn(build)).toMatchObject({ result: null, choices: null });
    expect(world.persist).not.toHaveBeenCalled();
    expect(messages().at(-1)!.promptMeta).toMatchObject({ saved: false });
  });

  it("stores nothing and asks for nothing more when it only has a question", async () => {
    answers(answer({ choices: CHOICES, codeArtifacts: null, uiDesign: [], recommendations: [] }));
    world.persist.mockResolvedValue({ recommendations: [], securityScore: null, snapshotSaved: false });
    for (const run of [runBuildTurn, runStageTurn]) {
      world.generate.mockReset();
      answers(answer({ choices: CHOICES, codeArtifacts: null, uiDesign: [], recommendations: [] }));
      expect(await run(build)).toMatchObject({ choices: CHOICES, recommendations: [], changedSteps: [] });
      expect(world.generate).toHaveBeenCalledTimes(1);
      expect(messages().at(-1)!.promptMeta).toMatchObject({ choices: CHOICES, saved: false });
      expect(messages().at(-1)!.content).not.toContain("sub-step");
    }
    expect(world.persist).not.toHaveBeenCalled();
  });
});

describe("trying a stage or build turn again", () => {
  const turns = [
    ["stage", () => runStageTurn({ ...input, retry: true }), () => runStageTurn(input), "Plan the site."],
    ["build", () => runBuildTurn({ ...input, approvedPlan: PLAN as never, retry: true }), () => runBuildTurn({ ...input, approvedPlan: PLAN as never }), "[BUILD MODE] Plan the site."],
  ] as const;

  it.each(turns)("replaces the reply of a %s turn that failed, and counts both", async (_, again, first, asked) => {
    answers(answer("{"), answer("{"), answer({ codeArtifacts: { "a.ts": "1" } }));
    expect((await first()).result).toBeNull();
    expect((await again()).result).not.toBeNull();
    expect(sent(2).messages).toEqual(sent(0).messages);
    expect(messages().map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(messages()[0].content).toBe(asked);
    expect(messages()[1].promptMeta).toMatchObject({ saved: true, usage: { prompt: 20, completion: 10 } });
  });

  it.each(turns)("never writes over the results of a %s turn", async (_, again, first) => {
    answers(answer({ codeArtifacts: { "a.ts": "1" } }), answer({ codeArtifacts: { "a.ts": "2" } }));
    await first();
    await again();
    expect(messages()).toHaveLength(4);
  });
});

describe("a turn whose results are stored", () => {
  const code = { codeArtifacts: { "a.ts": "1" } };
  const build = { ...input, approvedPlan: PLAN as never };
  const runs = [["stage", runStageTurn, undefined], ["build", runBuildTurn, "build"]] as const;

  it.each(runs)("says so before a %s turn asks for more recommendations, on its own message", async (_, run) => {
    world.persist.mockResolvedValue({ recommendations: [], securityScore: null, snapshotSaved: false });
    answers(answer(code));
    let own: Message | undefined;
    world.persist.mockImplementationOnce(async () => {
      own = messages().at(-1);
      say("user", "From another tab");
      say("assistant", "Another reply");
      return { recommendations: [], securityScore: null, snapshotSaved: false };
    });
    world.generate.mockImplementationOnce(async () => {
      expect(own!.promptMeta).toMatchObject({ saved: true });
      return answer({ recommendations: [] });
    });
    await run(build);
    expect(world.generate).toHaveBeenCalledTimes(2);
    expect(own!.promptMeta).toMatchObject({ saved: true, usage: { prompt: 10, completion: 5 } });
    expect(messages().at(-1)).toMatchObject({ content: "Another reply", promptMeta: null });
  });

  it("tries to say so once more, and reports it when that fails as well", async () => {
    answers(answer(code), answer(code));
    world.update.mockImplementationOnce(() => { throw new Error("busy"); });
    await runBuildTurn(build);
    expect(messages().at(-1)!.promptMeta).toMatchObject({ saved: true });
    vi.mocked(console.error).mockClear();
    world.update.mockImplementation(() => { throw new Error("down"); });
    // The results are in the project: the turn is no failure.
    expect((await runBuildTurn(build)).result).not.toBeNull();
    expect(console.error).toHaveBeenCalled();
  });

  it.each(runs)("does not say a %s turn was cut off", async (_, run) => {
    answers(answer("{", "length"), answer(code));
    expect(await run(build)).toMatchObject({ truncated: false });
    answers(answer(`${JSON.stringify(code)}\nAnd so`, "length"));
    expect(await run(build)).toMatchObject({ truncated: false });
    answers(answer({ choices: CHOICES }, "length"));
    expect(await run(build)).toMatchObject({ truncated: false });
    answers(answer("{", "length"), answer("{"));
    expect(await run(build)).toMatchObject({ truncated: true, result: null });
  });

  it("counts a build with only a summary in Stage 1 without a brief alone", async () => {
    for (const [stage, analysis, finished] of [["analysis", undefined, true], ["analysis", { source: "brief" }, false], ["design", undefined, false]] as const) {
      Object.assign(world, { stage, spec: { analysis } });
      world.generate.mockReset();
      answers(answer({ summary: "Notes for a team." }), answer({ summary: "Notes for a team." }));
      expect(Boolean((await runBuildTurn(build)).result), `${stage} ${JSON.stringify(analysis)}`).toBe(finished);
      expect(world.generate).toHaveBeenCalledTimes(finished ? 1 : 2);
    }
  });

  it("names the files of the plan that a build did not make", async () => {
    const files = (...given: string[]) => ({ ...PLAN, actions: given.map((file, i) => ({ step: i + 1, description: "d", files: [file, "a.ts"], impact: "" })) }) as never;
    answers(answer(code));
    expect((await runBuildTurn({ ...build, approvedPlan: files("c.ts") })).missingFiles).toEqual([]);
    // Only this stage makes files.
    world.stage = "development";
    answers(answer({ codeArtifacts: { "a.ts": "1", "b.ts": "2" }, deletedFiles: ["old.ts"] }));
    expect((await runBuildTurn({ ...build, approvedPlan: files("b.ts", "c.ts", "old.ts", "here.ts", "d.ts") })).missingFiles).toEqual(["c.ts", "d.ts"]);
    answers(answer(code));
    expect((await runBuildTurn({ ...build, approvedPlan: files("a.ts") })).missingFiles).toEqual([]);
  });
});

describe("two tabs that try the same turn again", () => {
  it("a failed one never overwrites the results of the other, and both are counted", async () => {
    const build = { ...input, approvedPlan: PLAN as never };
    answers(answer("{"), answer("{"));
    await runBuildTurn(build);
    // While this one waits for the model, the other one finishes.
    world.generate.mockImplementationOnce(async () => {
      answers(answer({ codeArtifacts: { "a.ts": "1" } }));
      await runBuildTurn({ ...build, retry: true });
      answers(answer("{"));
      return answer("{");
    });
    expect((await runBuildTurn({ ...build, retry: true })).result).toBeNull();
    expect(messages().map((m) => [m.role, m.promptMeta?.saved, (m.promptMeta?.usage as { prompt: number } | undefined)?.prompt])).toEqual([
      ["user", undefined, undefined], ["assistant", true, 20], ["user", undefined, undefined], ["assistant", false, 10],
    ]);
    expect(openPlan([{ role: "assistant", content: JSON.stringify(PLAN), promptMeta: { mode: "plan" } }, ...messages()])).toBeNull();
  });

  it("the same for a plan", async () => {
    answers(answer(TALK));
    await runPlanTurn(input);
    world.generate.mockImplementationOnce(async () => {
      answers(answer(PLAN));
      await runPlanTurn({ ...input, retry: true });
      return answer(TALK);
    });
    await runPlanTurn({ ...input, retry: true });
    expect(shown().map(([, content]) => content)).toEqual([input.userPrompt, JSON.stringify(PLAN), input.userPrompt, TALK]);
  });
});

describe("an answer without any text", () => {
  it("is stored as empty, counted, and not sent to the model again", async () => {
    answers(answer(" "), answer(""), answer(PLAN));
    expect(await runPlanTurn(input)).toMatchObject({ plan: null, reply: "" });
    expect(messages().at(-1)).toMatchObject({ content: "", promptMeta: { usage: { prompt: 10 } } });
    await runPlanTurn({ ...input, userPrompt: "Go on." });
    expect(sent(2).messages).toEqual([{ role: "user", content: "Plan the site.\n\nGo on." }]);
  });
});

describe("a cancelled turn", () => {
  const cancelled = (run: typeof runPlanTurn | typeof runStageTurn | typeof runBuildTurn, retry = false) => {
    const controller = new AbortController();
    answers(answer('{"type":"plan"'));
    world.generate.mockImplementationOnce(async () => {
      controller.abort();
      throw new DOMException("cancelled", "AbortError");
    });
    return run({ ...input, approvedPlan: PLAN as never, retry, signal: controller.signal });
  };

  it.each([["plan", runPlanTurn], ["stage", runStageTurn], ["build", runBuildTurn]] as const)("during the second call of a %s turn leaves nothing in the chat but counts the first one", async (_, run) => {
    await expect(cancelled(run)).rejects.toThrow("cancelled");
    expect(messages()).toEqual([]);
    expect(world.usage).toHaveBeenCalledExactlyOnceWith({ data: expect.objectContaining({ userId: "u1", projectId: "p1", source: "chat", promptTokens: 10, completionTokens: 5 }) });
  });

  it.each([["plan", runPlanTurn], ["stage", runStageTurn], ["build", runBuildTurn]] as const)("is not stored either when the second reply of a %s turn came first but could not be read", async (_, run) => {
    const controller = new AbortController();
    answers(answer("{"));
    world.generate.mockImplementationOnce(async () => {
      controller.abort();
      return answer("{");
    });
    await expect(run({ ...input, approvedPlan: PLAN as never, signal: controller.signal })).rejects.toThrow();
    expect(messages()).toEqual([]);
    expect(world.usage).toHaveBeenCalledTimes(1);
  });

  it.each([["stage", runStageTurn], ["build", runBuildTurn]] as const)("keeps the results of a %s turn when it is cancelled while more recommendations are asked for", async (_, run) => {
    const controller = new AbortController();
    say("user", "Plan it.");
    say("assistant", JSON.stringify(PLAN), { mode: "plan" });
    world.persist.mockResolvedValue({ recommendations: [], securityScore: null, snapshotSaved: true });
    answers(answer({ codeArtifacts: { "a.ts": "1" } }));
    world.generate.mockImplementationOnce(async () => {
      controller.abort();
      throw new DOMException("cancelled", "AbortError");
    });
    expect((await run({ ...input, approvedPlan: PLAN as never, signal: controller.signal })).result).not.toBeNull();
    expect(world.generate).toHaveBeenCalledTimes(2);
    expect(sent(1).abortSignal.aborted).toBe(true);
    expect(world.persist).toHaveBeenCalledTimes(1);
    expect(messages()).toHaveLength(4);
    expect(messages().at(-1)!.promptMeta).toMatchObject({ saved: true });
    expect(openPlan(messages())).toBeNull();
  });

  it("leaves the reply it would have replaced", async () => {
    answers(answer(TALK));
    await runPlanTurn(input);
    const before = structuredClone(world.messages);
    await expect(cancelled(runPlanTurn, true)).rejects.toThrow("cancelled");
    expect(world.messages).toEqual(before);
  });
});
