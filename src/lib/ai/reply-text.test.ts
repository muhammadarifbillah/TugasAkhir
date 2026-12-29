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
    expect(proseOf(`One.\n${PLAN}\nTwo.\n\`\`\`json\n{"summary":"x","uiDesign":["A page"]}\n\`\`\``)).toBe("One.\n\nTwo.");
    expect(proseOf(PLAN)).toBe("");
    // Broken off, and then explained.
    expect(proseOf(`${PLAN.slice(0, 60)}\n\nI cannot go on without a database.`)).toBe("I cannot go on without a database.");
  });

  it("does not lose an example that only shares a word with the format", () => {
    for (const example of ['{"id":1,"plan":"pro"}', '{"title":"a","summary":"b"}', '{"user":{"type":"admin"},"choices":"many"}', '{"actions":"read"}', '{"choices":{"color":"red"}}']) {
      for (const text of [`It sends ${example} back.`, `It sends:\n\`\`\`json\n${example}\n\`\`\`\nThat is all.`, `${example}\n\nThat is what it sends.`]) {
        expect(proseOf(text), text).toBe(text);
        expect(attemptsJson(text), text).toBe(false);
        expect(joinReplies(text, PLAN), text).toBe(`${text}\n\n${PLAN}`);
      }
    }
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

  it("keeps the text outside the JSON whatever the first one starts with", () => {
    const why = "I cannot plan this before you choose a database.";
    expect(joinReplies(`{"type":"plan","summary":"s"}\n${why}`, PLAN)).toBe(`${why}\n\n${PLAN}`);
    expect(joinReplies(`\`\`\`json\n{"type":"plan","summary":"s"}\n\`\`\`\n${why}`, PLAN)).toBe(`${why}\n\n${PLAN}`);
    expect(joinReplies(`${PLAN.slice(0, 60)}\n\n${why}`, PLAN)).toBe(`${why}\n\n${PLAN}`);
    for (const note of ["[Note: the scan is old] I would first scan again.", "[1] First the pages.", "{id} is the number of a note."]) expect(joinReplies(note, PLAN)).toBe(`${note}\n\n${PLAN}`);
    // Text after JSON that is no format is kept with it.
    expect(joinReplies(`{"summary":"s"}\n${why}`, PLAN)).toContain(why);
  });
});
