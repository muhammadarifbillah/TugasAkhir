import { test } from "vitest";
import assert from "node:assert/strict";

import { choicesSchema, mergeArtifacts, stageResultSchema } from "./result";

const option = (label: string, extra: Record<string, unknown> = {}) => ({
  label,
  ...extra,
});

test("choicesSchema accepts 2-4 options with one recommendation", () => {
  const parsed = choicesSchema.parse({
    question: "Which auth method?",
    options: [
      option("Email + password", { recommended: true, value: "email" }),
      option("Magic link", { description: "No passwords to store" }),
    ],
  });
  assert.equal(parsed.options.length, 2);
  assert.equal(parsed.options[0].recommended, true);
});

test("choicesSchema rejects a single option and more than four", () => {
  const one = { question: "Q?", options: [option("only")] };
  const five = {
    question: "Q?",
    options: [option("a"), option("b"), option("c"), option("d"), option("e")],
  };
  assert.equal(choicesSchema.safeParse(one).success, false);
  assert.equal(choicesSchema.safeParse(five).success, false);
});

test("stageResultSchema keeps choices and unrelated fields", () => {
  const parsed = stageResultSchema.parse({
    summary: "ok",
    choices: { question: "Scope?", options: [option("Web"), option("Mobile")] },
    recommendedStack: { frontend: "Next.js" },
  });
  assert.equal(parsed.choices?.question, "Scope?");
  assert.equal(parsed.choices?.options.length, 2);
  assert.deepEqual(parsed.recommendedStack, { frontend: "Next.js" });
});

test("mergeArtifacts removes deleted files and reports the change", () => {
  const { files, changed } = mergeArtifacts(
    { "src/old.ts": "x", "src/keep.ts": "y" },
    { "src/new.ts": "z" },
    ["src/old.ts"],
  );
  assert.deepEqual(files, { "src/keep.ts": "y", "src/new.ts": "z" });
  assert.equal(changed, true);

  const noop = mergeArtifacts({ "a.ts": "x" }, {}, ["missing.ts"]);
  assert.equal(noop.changed, false);
  assert.deepEqual(noop.files, { "a.ts": "x" });
});

test("stageResultSchema rejects a traversing deletedFiles path", () => {
  const parsed = stageResultSchema.safeParse({ deletedFiles: ["../../.env"] });
  assert.equal(parsed.success, false);
});
