import { describe, expect, it } from "vitest";
import { attemptsJson, joinReplies, proseOf } from "./reply-text";

const PLAN = JSON.stringify({ type: "plan", summary: "s { }", actions: [{ step: 1, description: "d" }] });
const EXPLAINED = 'Each note has a route: `/api/notes/{id}`.\n\n```ts\nexport function GET() {\n  return { ok: true };\n}\n```\n\nIt answers:\n\n```json\n{ "id": 1, "title": "Milk" }\n```\n\nThat is all.';

describe("what a person can read in a reply", () => {
  it("is all of an explanation, with its code and its examples", () => {
    for (const text of [EXPLAINED, "Use `{id}`.", "{id} is the number of the note.", "[Note] This is a chat."]) expect(proseOf(text)).toBe(text);
  });

  it("is what stands around the JSON of a result, a plan or a question", () => {
    expect(proseOf(`Here it is.\n\`\`\`json\n${PLAN}\n\`\`\``)).toBe("Here it is.");
    expect(proseOf(`Here it is: ${PLAN}`)).toBe("Here it is:");
    expect(proseOf(`Here it is.\n${PLAN}\nAsk me anything.`)).toBe("Here it is.\n\nAsk me anything.");
    expect(proseOf(`${EXPLAINED}\n${PLAN}`)).toBe(EXPLAINED);
    // Cut off by the output limit.
    expect(proseOf(`Here it is.\n\`\`\`json\n${PLAN.slice(0, 60)}`)).toBe("Here it is.");
    expect(proseOf(`One.\n${PLAN}\nTwo.\n\`\`\`json\n{"summary":"x"}\n\`\`\``)).toBe("One.\n\nTwo.");
    expect(proseOf(PLAN)).toBe("");
  });
});

describe("whether a reply tried to be JSON", () => {
  it("does when it is empty, starts as JSON or holds a key of the format", () => {
    for (const text of ["", " \n", "{", '{"type":"plan"', "{ type: 'plan' }", '[{"step":1}]', '```json\n{"a":1}\n```', '```\n{"a":1}\n```', `Here: ${PLAN}`, 'Sure.\n{"choices": {"question": "Q?"']) {
      expect(attemptsJson(text), text).toBe(true);
    }
  });

  it("does not when it explains something", () => {
    for (const text of [EXPLAINED, "Use `/api/notes/{id}`.", "The \"actions\" of a plan are its steps.", "```ts\nconst a = {};\n```", "Baik."]) expect(attemptsJson(text), text).toBe(false);
  });
});

describe("a second reply", () => {
  it("takes the place of JSON that could not be read, and follows what a person can read", () => {
    expect(joinReplies(PLAN.slice(0, 40), PLAN)).toBe(PLAN);
    expect(joinReplies("{ type: 'plan', actions: [] }", PLAN)).toBe(PLAN);
    expect(joinReplies("", PLAN)).toBe(PLAN);
    expect(joinReplies(`I kept it short.\n${PLAN.slice(0, 60)}`, PLAN)).toBe(`I kept it short.\n\n${PLAN}`);
    expect(joinReplies("{id} is the number of the note.", PLAN)).toBe(`{id} is the number of the note.\n\n${PLAN}`);
    expect(proseOf(joinReplies(EXPLAINED, PLAN))).toBe(EXPLAINED);
  });
});
