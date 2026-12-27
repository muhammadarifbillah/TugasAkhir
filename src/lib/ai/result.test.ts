import { test } from "vitest";
import assert from "node:assert/strict";

import { analysisKnowledge, answersCheck, choicesSchema, mergeArtifacts, parseCheckResult, parsePlanResult, parseStageResult, stageResultSchema } from "./result";

test("analysisKnowledge keeps stored fields the model did not send", () => {
  // A follow-up chat answer often carries only a summary; it must not erase
  // the stack or requirements, or every later stage gate locks.
  assert.deepEqual(analysisKnowledge({}), {});
  assert.deepEqual(analysisKnowledge({ securityRequirements: [], dataClassification: [] }), {});

  const full = analysisKnowledge({
    recommendedStack: { framework: "Next.js" },
    securityRequirements: ["Hash passwords"],
    dataClassification: ["PII"],
  });
  assert.deepEqual(full.recommendedStack, { framework: "Next.js" });
  assert.deepEqual(full.securityRequirements, ["Hash passwords"]);
  assert.equal((full.requirementItems as unknown[]).length, 1);
  assert.deepEqual(full.dataClassification, ["PII"]);
});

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

test("parseStageResult accepts codeArtifacts supplied as a file list", () => {
  const result = parseStageResult(
    JSON.stringify({
      summary: "ok",
      codeArtifacts: [
        { path: "src/app/page.tsx", content: "export default 1" },
        { file: "src/lib/a.ts", code: "export const a = 1" },
      ],
    }),
  );
  assert.deepEqual(result?.codeArtifacts, {
    "src/app/page.tsx": "export default 1",
    "src/lib/a.ts": "export const a = 1",
  });
});

test("parseStageResult still rejects an unsafe path in the file list", () => {
  const result = parseStageResult(
    JSON.stringify({ codeArtifacts: [{ path: "../../.env", content: "x" }] }),
  );
  assert.equal(result, null);
});

test("parseStageResult unwraps a reply whose only key is stage_result", () => {
  assert.deepEqual(parseStageResult('{"stage_result":{"roles":["Kasir"]}}'), { roles: ["Kasir"] });
  assert.deepEqual(parseStageResult('{"stage_result":{"roles":["A"]},"summary":"s"}')?.roles, undefined);
  assert.deepEqual(parseStageResult('{"stage_result":"none"}'), { stage_result: "none" });
});

test("a recommendation may name one basis without a list", () => {
  assert.deepEqual(parseStageResult('{"recommendations":[{"title":"A","basis":"stack"}]}')?.recommendations, [{ title: "A", basis: ["stack"] }]);
});

test("null in a finding counts as absent, and a malformed finding costs no other", () => {
  const nulls = { title: "A", content: "x", basis: null, nistTask: null, severity: null, suggestedCode: null, requirementIds: null, file: null };
  const reply = (recommendations: unknown[], rest = {}) => JSON.stringify({ recommendations, ...rest });
  for (const read of [parseStageResult, parseCheckResult]) {
    assert.deepEqual(read(reply([nulls]))?.recommendations, [{ title: "A", content: "x" }]);
    assert.deepEqual(read(reply([{ title: 5 }, "text", null, { title: "B" }]))?.recommendations, [{ title: "B" }]);
    assert.deepEqual(read(reply([]))?.recommendations, []);
  }
  assert.deepEqual(parseStageResult('{"findings":[{"title":"A","file":null},7],"threatModel":[{"threat":"T","impact":null}]}'), { findings: [{ title: "A" }], threatModel: [{ threat: "T" }] });
  // Nothing readable is not "nothing found".
  assert.equal(parseStageResult(reply([{ title: 5 }])), null);
  assert.equal(parseStageResult('{"findings":[7]}'), null);
  assert.equal(parseCheckResult(reply([{ title: 5 }])), null);
  assert.deepEqual(parseCheckResult(reply([{ title: 5 }], { roles: ["Kasir"] })), { roles: ["Kasir"] });
});

test("answersCheck wants every key the check needs, with all its findings readable", () => {
  const answers = (reply: object, ...needs: Parameters<typeof answersCheck>[1][number][]) => answersCheck(parseCheckResult(JSON.stringify(reply))!, needs);
  assert.equal(answers({ recommendations: [] }, "recommendations"), true);
  assert.equal(answers({ roles: [] }, "recommendations"), false);
  assert.equal(answers({ recommendations: [{ title: "A" }, 5] }, "recommendations"), false);
  assert.equal(answers({ roles: [], idea: [] }, "idea", "roles"), true);
  assert.equal(answers({ roles: [], idea: null }, "idea", "roles"), true);
  assert.equal(answers({ roles: [] }, "idea", "roles"), false);
});

test("parseCheckResult reads null as an empty list and refuses a reply that answers nothing", () => {
  assert.deepEqual(parseCheckResult('{"roles":null,"recommendations":null}'), { roles: [], recommendations: [] });
  assert.deepEqual(parseCheckResult('{"stage_result":{"extraRequirements":null}}'), { extraRequirements: [] });
  for (const text of ["Baik.", "{}", '{"error":"overloaded"}', '{"summary":"ok"}', '{"roles":"Kasir"}']) assert.equal(parseCheckResult(text), null, text);
  assert.equal(parseStageResult('{"roles":null}'), null);
});

test("parseStageResult keeps the design processes for BPMN", () => {
  const result = parseStageResult(
    JSON.stringify({
      summary: "design",
      processes: [{ name: "Checkout", steps: [{ name: "Pay", actor: "Buyer" }] }],
    }),
  );
  assert.equal(result?.processes?.[0].name, "Checkout");
  assert.equal(result?.processes?.[0].steps[0].actor, "Buyer");
});

test("parsePlanResult reads a plan wrapped in prose and a json fence", () => {
  // Real shape: prose intro, CRLF, then a ```json fence.
  const text = [
    "Berikut adalah rencana analisis kebutuhan.",
    "",
    "```json",
    JSON.stringify(
      {
        type: "plan",
        summary: "Rencana",
        actions: [{ step: 1, description: "Tentukan tujuan", files: [], impact: "Scope" }],
        estimatedSubSteps: ["scope"],
      },
      null,
      2,
    ),
    "```",
  ].join("\r\n");
  assert.equal(parsePlanResult(text)?.actions.length, 1);
  assert.equal(parsePlanResult("Hanya prosa tanpa JSON."), null);
  assert.equal(parsePlanResult('{"type":"plan","summary":"x"}'), null);
});
