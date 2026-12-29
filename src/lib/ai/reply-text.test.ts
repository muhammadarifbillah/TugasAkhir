import { describe, expect, it, vi } from "vitest";
import { attemptsJson, joinReplies, messageProse, proseOf, withoutBlankResults } from "./reply-text";
import { stageResultSchema } from "./result";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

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

describe("an object in the middle of a reply", () => {
  const file = { "a.ts": "1" };
  it.each<[object, boolean, boolean]>([
    // The object, whether it calls for a second call, and whether the chat hides it.
    [{ type: "plan", summary: "s" }, true, true],
    [{ summary: "s", actions: [{ description: "d" }] }, true, true],
    [{ plan: { summary: "s", actions: [{ description: "d" }] } }, true, true],
    [{ stage_result: { roles: [] } }, true, true],
    [{ choices: { question: "Q?", options: ["a"] } }, true, true],
    [{ summary: "s", codeArtifacts: file }, true, true],
    [{ summary: "I renamed the page." }, false, true],
    [{ summary: "s", mermaid: ["flowchart TD"] }, false, true],
    [{ architecture: ["Browser"] }, false, true],
    [{ note: "n", findings: [] }, false, true],
    [{ id: 1, plan: "pro" }, false, false],
    [{ title: "a", summary: "b" }, false, false],
    [{ actions: ["read"] }, false, false],
    [{ type: "plan", price: 5 }, false, false],
    [{ user: { roles: ["admin"], summary: "s" } }, false, false],
    [{ choices: { color: "red" } }, false, false],
  ])("%j: second call %s, hidden %s", (object, calls, hidden) => {
    for (const json of [JSON.stringify(object), `\`\`\`json\n${JSON.stringify(object, null, 2)}\n\`\`\``]) {
      const text = `Before.\n\n${json}\n\nAfter.`;
      expect(attemptsJson(text), json).toBe(calls);
      expect(proseOf(text), json).toBe(hidden ? "Before.\n\nAfter." : text);
      // What was stored is always hidden, whatever its keys.
      expect(proseOf(text, "stored"), json).toBe("Before.\n\nAfter.");
      // Plan mode stores no result, so there only what looks like the format is hidden.
      expect(proseOf(text, "plan"), json).toBe(calls ? "Before.\n\nAfter." : text);
    }
  });

  it("is read by what its message says of itself", () => {
    const text = 'It sends {"sub":"1","roles":["admin"]} back.';
    expect(messageProse({ content: text, promptMeta: { mode: "plan" } })).toBe(text);
    expect(joinReplies(text, PLAN, "plan")).toBe(`${text}\n\n${PLAN}`);
    for (const promptMeta of [null, undefined, { mode: "build" }, { mode: "plan", saved: true }]) expect(messageProse({ content: text, promptMeta })).toBe("It sends\n\nback.");
    const other = 'Done. {"extra":1}';
    expect(messageProse({ content: other, promptMeta: { saved: true } })).toBe("Done.");
    expect(messageProse({ content: other, promptMeta: { saved: false } })).toBe(other);
  });

  it("is hidden for every key a stage result can have", () => {
    for (const key of Object.keys(stageResultSchema.shape).filter((name) => name !== "choices")) expect(proseOf(JSON.stringify({ [key]: "x" })), key).toBe("");
  });

  it("is only the last one of a reply that was stored", () => {
    const example = '{ "id": 1 }';
    expect(proseOf(`It sends ${example}.\n\n{"extra":1,"summary":"s"}`, "stored")).toBe(`It sends ${example}.`);
  });
});

describe("text after JSON that was broken off", () => {
  const pretty = JSON.stringify({ type: "plan", summary: "s", actions: [{ step: 1, files: ["a.ts", "b.ts"] }] }, null, 2);
  const after = ['I cannot "plan" this [yet].', "I would use {id}.\nAnd then stop.", '[Note] "Later" is better.', "First line.\n\n\"Quoted\" line.\n- a list"];

  it.each(after)("stays: %j", (text) => {
    for (const broken of [PLAN.slice(0, 60), pretty.slice(0, -12), pretty.slice(0, 40)]) {
      for (const gap of ["\n", "\n\n"]) {
        expect(proseOf(`${broken}${gap}${text}`), broken).toContain(text);
        expect(joinReplies(`${broken}${gap}${text}`, PLAN)).toContain(text);
      }
    }
  });

  describe("in a long result with one broken line", () => {
    const lines = JSON.stringify(
      {
        summary: "A design.",
        uiDesign: Array.from({ length: 40 }, (_, i) => `Page ${i} has a Save button`),
        threatModel: Array.from({ length: 15 }, (_, i) => ({ threat: `Threat ${i}`, likelihood: "low", impact: "high", mitigation: "Check it." })),
      },
      null,
      2,
    ).split("\n");
    const at = lines.findIndex((line) => line.includes("Page 3 "));
    const broken = {
      "an unescaped quote": lines.with(at, '    "Page 3 has a "Save" button",'),
      "one quote too many": lines.with(at, '    "Page 3 fits a 5" screen",'),
      "a comment": lines.toSpliced(at, 0, "    // the main pages"),
      "an ellipsis": lines.toSpliced(at, 0, "    ..."),
    };
    const second = JSON.stringify({ summary: "A design.", uiDesign: ["Page"] });

    it.each(Object.entries(broken))("%s: shows none of it, and all text after it", (_, given) => {
      const json = given.join("\n");
      expect(lines.length).toBeGreaterThan(130);
      expect(proseOf(json)).toBe("");
      expect(joinReplies(json, second)).toBe(second);
      for (const fenced of [json, `\`\`\`json\n${json}\n\`\`\``]) {
        expect(joinReplies(`Here it is.\n\n${fenced}`, second)).toBe(`Here it is.\n\n${second}`);
        for (const text of ["That is all.", 'I left "Save" out [for now].\n\nUse {id} there.']) {
          expect(proseOf(`Here it is.\n${fenced}\n${text}`)).toBe(`Here it is.\n\n${text}`);
          expect(proseOf(joinReplies(`${fenced}\n\n${text}`, second), "stored")).toBe(text);
          // A good one after it is another object, and what stands between them is text.
          expect(proseOf(`${fenced}\n\n${text}\n\n${second}`)).toBe(text);
        }
      }
    });
  });

  it("leaves nothing of JSON that only stops", () => {
    // From where it can be told from any other object of the type "plan".
    for (let end = pretty.indexOf('"summary":') + 10; end < pretty.length; end++) expect(proseOf(`Here.\n${pretty.slice(0, end)}`).split("\n").length, pretty.slice(0, end)).toBeLessThanOrEqual(3);
    expect(proseOf(`Here.\n${pretty.slice(0, -4)}`)).toBe("Here.");
  });

  it("does not cut a value with a line break in it", () => {
    expect(proseOf('Here.\n{"type":"plan","summary":"one\ntwo","actions":[]}\nDone.')).toBe("Here.\n\nDone.");
  });

  it("is read in time, also in a text full of braces", () => {
    const started = Date.now();
    proseOf('{ "a\n'.repeat(100_000));
    expect(Date.now() - started).toBeLessThan(3_000);
  });
});

describe("an answer without its blank results", () => {
  it("loses an empty object only where that stands by itself at the end", () => {
    for (const end of ["{}", "  { }", "```json\n{\n}\n```"]) for (const gap of ["\n", "\n\n \n"]) expect(withoutBlankResults(`Sudah lengkap.${gap}${end}\n`), end).toBe("Sudah lengkap.");
    for (const text of ["Kirim {}", "Kirim `{}` saja.", "{}\nItu saja."]) expect(withoutBlankResults(text)).toBe(text);
    for (const alone of ["{}", '{"recommendations": []}', "```\n{}\n```"]) expect(withoutBlankResults(alone)).toBe("");
  });

  it("is read in time, also with a long blank run in it", () => {
    const started = Date.now();
    for (const blank of ["\n", " ", " \n"]) expect(withoutBlankResults(`Satu.${blank.repeat(100_000)}Dua.`)).toContain("Dua.");
    expect(Date.now() - started).toBeLessThan(1_000);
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
