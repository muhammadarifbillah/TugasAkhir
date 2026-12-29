import { describe, expect, it, vi } from "vitest";
import { openPlan, planAsText } from "./open-plan";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

const PLAN = { type: "plan", summary: "s", actions: [{ step: 1, description: "d", files: [], impact: "i" }], estimatedSubSteps: [] };
const user = { role: "user", content: "Go on" };
const says = (content: unknown, promptMeta: object | null = null) => ({ role: "assistant", content: typeof content === "string" ? content : JSON.stringify(content), promptMeta });
const plan = says(PLAN, { mode: "plan" });

describe("the plan that waits for approval", () => {
  it("is the newest answer of the AI, whatever the user wrote since", () => {
    expect(openPlan([])).toBeNull();
    expect(openPlan([user, plan])).toEqual(PLAN);
    expect(openPlan([user, says(PLAN)])).toEqual(PLAN);
    expect(openPlan([user, plan, user])).toEqual(PLAN);
    expect(openPlan([user, says({ ...PLAN, summary: "old" }), user, plan])).toEqual(PLAN);
  });

  it("is gone once the AI has said something else", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const later of [says("Fine weather.", { mode: "plan" }), says({ choices: {} }, { mode: "plan" }), says({ summary: "ok" }), says("No result.")]) {
      expect(openPlan([user, plan, user, later])).toBeNull();
    }
  });

  it("is gone once it is built, and stays while its builds fail", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const build = { mode: "build" };
    const built = says({ codeArtifacts: { "a.ts": "1" } }, build);
    const failed = says("I would rather talk.", build);
    const refused = says({ codeArtifacts: { "a.ts": "1" } }, { ...build, saved: false });
    const choices = { question: "Q?", options: [{ label: "a" }, { label: "b" }] };
    const question = says({ choices }, build);
    const emptyQuestion = says({ choices, codeArtifacts: null, uiPlan: { roles: [] }, manualBook: "" }, build);
    const anotherPlan = says({ ...PLAN, summary: "again" }, build);
    expect(openPlan([user, plan, user, built])).toBeNull();
    // An older build that only has a summary, which is a result in Stage 1 without a brief alone.
    const summarised = says({ summary: "Done." }, build);
    expect(openPlan([user, plan, user, summarised])).toEqual(PLAN);
    expect(openPlan([user, plan, user, summarised], true)).toBeNull();
    // Newer messages say so themselves, whatever stands around their JSON.
    expect(openPlan([user, plan, user, says("Done with {care}.\n{}", { ...build, saved: true })])).toBeNull();
    for (const missed of [failed, refused, question, emptyQuestion, anotherPlan]) {
      expect(openPlan([user, plan, user, missed])).toEqual(PLAN);
      expect(openPlan([user, plan, user, failed, user, missed])).toEqual(PLAN);
      expect(openPlan([user, plan, user, missed, user, built])).toBeNull();
      expect(openPlan([user, plan, user, built, user, missed])).toBeNull();
    }
  });
});

describe("a plan in a chat that has none any more", () => {
  it("can be read as text, with its steps and files", () => {
    const actions = [{ step: 1, description: "Describe the users.", files: ["a.md", "b.md"], impact: "" }, { step: 1, description: "List the pages.", files: [], impact: "" }];
    const told = says(`I would start small.\n${JSON.stringify({ ...PLAN, summary: "Write the scope.", actions, warnings: ["The scan is old."] })}`, { mode: "plan" });
    expect(planAsText(told)).toBe("I would start small.\n\nWrite the scope.\n\n1. Describe the users. (`a.md`, `b.md`)\n2. List the pages.\n\n- The scan is old.");
  });

  it("leaves every other message as it is", () => {
    for (const message of [user, says("Fine weather.", { mode: "plan" }), says(PLAN, { mode: "build" }), says({ roles: ["admin"] })]) expect(planAsText(message)).toBe(message.content);
  });
});
