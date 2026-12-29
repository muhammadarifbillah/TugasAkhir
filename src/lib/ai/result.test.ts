import { test } from "vitest";
import assert from "node:assert/strict";

import { analysisKnowledge, answersCheck, choicesSchema, mergeArtifacts, parseCheckResult, parsePlanReply, parsePlanResult, parseStageResult, parseTurnResult, stageResultSchema } from "./result";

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

const full = { type: "plan", summary: "s", actions: [{ step: 1, description: "d", files: ["a.ts"], impact: "i" }], estimatedSubSteps: ["ui"] };
const planOf = (reply: unknown) => parsePlanResult(JSON.stringify(reply));

test("parsePlanResult reads a plan that differs a little from the format, and returns the whole format", () => {
  const action = { step: 1, description: "d", files: ["a.ts"], impact: "i" };
  const cases: [string, unknown, object][] = [
    ["a number as text", { ...full, actions: [{ ...action, step: "1" }] }, full],
    ["null for what is optional", { ...full, warnings: null, actions: [{ ...action, subStep: null }] }, full],
    ["no files", { ...full, actions: [{ step: 1, description: "d", impact: "i" }] }, { ...full, actions: [{ ...action, files: [] }] }],
    ["one file without a list", { ...full, actions: [{ ...action, files: "a.ts" }] }, full],
    ["no impact", { ...full, actions: [{ step: 1, description: "d", files: ["a.ts"] }] }, { ...full, actions: [{ ...action, impact: "" }] }],
    ["no step", { ...full, actions: [{ description: "d" }, { step: "two", description: "e" }] }, { ...full, actions: [{ step: 1, description: "d", files: [], impact: "" }, { step: 2, description: "e", files: [], impact: "" }] }],
    ["no sub-steps", { type: "plan", summary: "s", actions: [action] }, { ...full, estimatedSubSteps: [] }],
    ["one warning without a list", { ...full, warnings: "w" }, { ...full, warnings: ["w"] }],
    ["a wrapper", { plan: { summary: "s", actions: [action], estimatedSubSteps: ["ui"] } }, full],
    ["a wrapper inside the format", { type: "plan", summary: "s", plan: { actions: [action], estimatedSubSteps: ["ui"] } }, full],
    ["the wrapper of the other format", { stage_result: full }, full],
  ];
  for (const [name, reply, expected] of cases) assert.deepEqual(planOf(reply), expected, name);
});

test("parsePlanResult refuses what is no plan, and what it cannot show whole", () => {
  for (const reply of [
    { ...full, actions: [] },
    { ...full, actions: null },
    { ...full, actions: ["Build it"] },
    { ...full, actions: [{ step: 1, files: ["a.ts"] }] },
    // Dropping a file it cannot read would hide from the user what the build changes.
    { ...full, actions: [{ step: 1, description: "d", files: [{ path: "a.ts" }] }] },
    { actions: full.actions },
    { summary: "Done", codeArtifacts: { "a.ts": "1" }, recommendations: [] },
    [full],
    "plan",
  ]) assert.equal(planOf(reply), null, JSON.stringify(reply));
  assert.equal(parsePlanResult(`${JSON.stringify(full)}${" ".repeat(4 * 1024 * 1024)}`), null);
});

test("parsePlanReply reads a question, wherever the model puts it", () => {
  const choices = { question: "Which login?", options: [{ label: "Email" }, { label: "Google" }] };
  for (const reply of [
    { type: "plan", summary: "", actions: [], choices },
    { choices },
    { stage_result: { choices } },
    { plan: { choices } },
    choices,
    { choices: { ...choices, options: choices.options.map((o) => ({ ...o, description: null, recommended: null })) } },
  ]) assert.deepEqual(parsePlanReply(JSON.stringify(reply)), { plan: null, choices, message: null }, JSON.stringify(reply));
  assert.deepEqual(parsePlanReply(JSON.stringify({ ...full, choices })), { plan: full, choices, message: null });
  for (const text of ["Which login do you want?", '{"choices":{"question":"Q?","options":[]}}', "{}", "null"]) assert.deepEqual(parsePlanReply(text), { plan: null, choices: null, message: null }, text);
});

test("a question that is too long or too rich is cut to size, in a plan and in a stage result", () => {
  const long = "x".repeat(600);
  const ask = (choices: unknown) => {
    const inPlan = parsePlanReply(JSON.stringify({ choices })).choices;
    assert.deepEqual(parseStageResult(JSON.stringify({ choices, summary: "s" }))?.choices, inPlan ?? undefined);
    return inPlan;
  };
  const labels = (options: unknown[]) => ask({ question: "Q?", options })?.options.map((o) => o.label);
  assert.deepEqual(labels(["Email", " Google ", "", null]), ["Email", "Google"]);
  assert.deepEqual(labels(["a", "b", "c", "d", "e"]), ["a", "b", "c", "d"]);
  // The one the AI recommends is not the one to lose.
  assert.deepEqual(labels(["a", "b", "c", "d", { label: "e", recommended: true }]), ["a", "b", "c", "e"]);
  const cut = ask({ question: long, options: [{ label: long, description: long, recommended: "yes" }, { label: "b", value: long }] })!;
  assert.equal(cut.question.length, 240);
  assert.equal(cut.options[0].label.length, 120);
  assert.equal(cut.options[0].description?.length, 240);
  assert.equal(cut.options[0].recommended, undefined);
  // What is sent back is as much of it as fits, not the shortened label.
  assert.equal(cut.options[0].value?.length, 500);
  assert.equal(cut.options[1].value?.length, 500);
});

test("a question beside null fields is still a question", () => {
  const choices = { question: "Q?", options: ["a", "b"] };
  assert.deepEqual(parseStageResult(JSON.stringify({ choices, codeArtifacts: null, recommendations: null, uiDesign: [] })), { choices: { question: "Q?", options: [{ label: "a" }, { label: "b" }] }, uiDesign: [] });
  assert.deepEqual(parseStageResult('{"summary":"s","choices":null}'), { summary: "s" });
});

test("a plan without actions is a message", () => {
  const reply = { type: "plan", summary: "Nothing to change.", actions: [] };
  assert.deepEqual(parsePlanReply(JSON.stringify(reply)), { plan: null, choices: null, message: "Nothing to change." });
  assert.equal(parsePlanReply(JSON.stringify({ ...reply, warnings: ["The scan is old.", ""] })).message, "Nothing to change.\n\n- The scan is old.");
  for (const other of [{ ...reply, summary: " " }, { type: "plan", summary: "s" }, { ...reply, actions: ["Build it"] }]) assert.equal(parsePlanReply(JSON.stringify(other)).message, null, JSON.stringify(other));
});

test("the files of a plan are single, safe paths", () => {
  const files = (...given: unknown[]) => planOf({ ...full, actions: [{ step: 1, description: "d", files: given }] })?.actions[0].files;
  assert.deepEqual(files("a.ts, b.ts", " c.ts ", "", "a.ts", "d.ts,e.ts\nf.ts"), ["a.ts", "b.ts", "c.ts", "d.ts", "e.ts", "f.ts"]);
  assert.deepEqual(files("../../.env", "/etc/passwd", "C:/x.ts", "src/app/[id]/page.tsx"), ["src/app/[id]/page.tsx"]);
  assert.deepEqual(planOf({ ...full, actions: [{ step: 1, description: "d", files: "a.ts, b.ts" }] })?.actions[0].files, ["a.ts", "b.ts"]);
});

test("a plan is found between braces and other JSON", () => {
  const json = JSON.stringify(full);
  for (const text of [
    `The route /api/notes/{id} stays as it is.\n${json}`,
    `Use {curly} and { "a": 1 } first.\n\n\`\`\`json\n${json}\n\`\`\``,
    `${json}\n\n${JSON.stringify({ note: "done" })}`,
    `\`\`\`json\n${json}\n\`\`\`\nAnd an example:\n\`\`\`json\n{"id": 1}\n\`\`\``,
    `An open { brace, then ${json} and } another`,
    `${JSON.stringify({ summary: "s", codeArtifacts: {} })}\n${json}`,
  ]) assert.deepEqual(parsePlanResult(text), full, text);
  assert.equal(parsePlanResult("{ ".repeat(200_000)), null);
});

test("a build answered with a plan holds no result", () => {
  for (const reply of [full, { plan: full }, { stage_result: full }, { type: "plan", summary: "s", actions: [] }]) {
    assert.equal(parseTurnResult(JSON.stringify(reply)), null, JSON.stringify(reply));
  }
  const choices = { question: "Q?", options: ["a", "b"] };
  for (const reply of [{ ...full, codeArtifacts: { "a.ts": "1" } }, { summary: "s" }, { choices }]) {
    assert.deepEqual(parseTurnResult(JSON.stringify(reply)), parseStageResult(JSON.stringify(reply)));
  }
  // Empty results and a question beside a plan make it no build.
  const empty = { recommendations: [], codeArtifacts: {}, uiPlan: { roles: [] }, manualBook: "" };
  for (const reply of [{ ...full, choices }, { ...full, ...empty }, { plan: full, choices }, { stage_result: { ...full, choices, ...empty } }, { stage_result: full, summary: "s" }, { plan: full, warnings: ["w"], summary: "s" }]) {
    assert.equal(parseTurnResult(JSON.stringify(reply)), null, JSON.stringify(reply));
    assert.equal(parseTurnResult(JSON.stringify(reply), "build"), null, JSON.stringify(reply));
  }
  // A plan without actions that asks something is that question.
  const question = { choices: { question: "Q?", options: [{ label: "a" }, { label: "b" }] } };
  assert.deepEqual(parseTurnResult(JSON.stringify({ type: "plan", summary: "", actions: [], choices, ...empty })), question);
  assert.deepEqual(parseTurnResult(JSON.stringify({ choices, note: "x", ...empty }), "build"), question);
});

test("a reply without a result of its own is no finished build", () => {
  for (const reply of [{}, { status: "done" }, { plan: "pro", files: 3 }, { stage_result: {} }]) {
    for (const turn of ["stage", "build", "summaryBuild"] as const) assert.equal(parseTurnResult(JSON.stringify(reply), turn), null, JSON.stringify(reply));
  }
  // In a stage turn an empty list is an answer; a build that made nothing is not finished.
  assert.deepEqual(parseTurnResult('{"recommendations":[]}'), { recommendations: [] });
  assert.equal(parseTurnResult('{"recommendations":[],"codeArtifacts":{}}', "build"), null);
  // The result is stored as well when something stands beside its wrapper.
  assert.deepEqual(parseTurnResult('{"summary":"s","stage_result":{"codeArtifacts":{"a.ts":"1"}}}', "build"), { summary: "s", codeArtifacts: { "a.ts": "1" } });
});

test("a build that only has a summary is finished where the summary is the result", () => {
  const reply = JSON.stringify({ summary: "Notes for a team.", recommendations: [] });
  assert.equal(parseTurnResult(reply, "build"), null);
  assert.equal(parseTurnResult('{"summary":"s"}', "build"), null);
  assert.equal(parseTurnResult(reply, "summaryBuild")?.summary, "Notes for a team.");
  assert.equal(parseTurnResult(reply)?.summary, "Notes for a team.");
  assert.equal(parseTurnResult('{"type":"plan","summary":"s","actions":[]}', "summaryBuild"), null);
});

test("a question that cannot be read costs no results", () => {
  for (const choices of ["Which one?", { question: "Q?", options: [] }, 5]) assert.deepEqual(parseStageResult(JSON.stringify({ choices, uiDesign: ["A page"] })), { uiDesign: ["A page"] });
});

test("a file given as JSON instead of text is stored as JSON text", () => {
  const files = (codeArtifacts: unknown) => parseStageResult(JSON.stringify({ codeArtifacts }))?.codeArtifacts;
  const scope = { goal: "Notes", roles: ["admin"], limit: null };
  const text = JSON.stringify(scope, null, 2);
  assert.deepEqual(files({ "scope.json": scope, "a.ts": "1" }), { "scope.json": text, "a.ts": "1" });
  assert.deepEqual(files([{ path: "scope.json", content: scope }, { "b.json": scope }]), { "scope.json": text, "b.json": text });
  assert.deepEqual(parseStageResult(JSON.stringify({ fixedArtifacts: { "scope.json": scope } }))?.fixedArtifacts, { "scope.json": text });
  assert.deepEqual(files({ "data/list.json": [1, { a: 2 }] }), { "data/list.json": JSON.stringify([1, { a: 2 }], null, 2) });
  // The map form of { path, content }.
  for (const key of ["content", "code", "source"]) assert.deepEqual(files({ "src/a.ts": { [key]: "export {}" } }), { "src/a.ts": "export {}" });
  // A JSON file in such a wrapper is what the wrapper holds, as long as that is JSON: otherwise "content" is a field of the file.
  for (const key of ["content", "code"]) assert.deepEqual(files({ "package.json": { [key]: '{"name":"notes"}' } }), { "package.json": '{"name":"notes"}' });
  assert.deepEqual(files({ "post.json": { content: "Hello" } }), { "post.json": '{\n  "content": "Hello"\n}' });
  assert.deepEqual(files({ "post.json": { content: "5" } }), { "post.json": '{\n  "content": "5"\n}' });
  // The same file in a list and in a map is the same text.
  for (const content of [{ name: "notes" }, [1], "{\n  // strict\n  \"strict\": true\n}", "", "[]"]) {
    const [listed, mapped] = [files([{ path: "a.json", content }]), files({ "a.json": { content } })];
    assert.deepEqual(mapped, listed, JSON.stringify(content));
    assert.equal(mapped?.["a.json"], typeof content === "string" ? content : JSON.stringify(content, null, 2));
  }
  // With a field of its own beside it, it is the file.
  assert.deepEqual(files({ "post.json": { id: 1, content: "{}" } }), { "post.json": '{\n  "id": 1,\n  "content": "{}"\n}' });
});

test("a file without content in a list refuses the reply", () => {
  const files = (codeArtifacts: unknown) => parseStageResult(JSON.stringify({ codeArtifacts, summary: "s" }));
  for (const list of [[{ "a.ts": "1" }, { "b.ts": null }], [{ "a.ts": "1" }, null], [{ "a.ts": "1" }, "b.ts"], [{ path: "b.ts" }]]) assert.equal(files(list), null, JSON.stringify(list));
  // In a map as well, also in the wrapper of a .json file.
  for (const content of [5, true, null]) for (const given of [{ "a.json": { content } }, [{ path: "a.json", content }]]) assert.equal(files(given), null, JSON.stringify(given));
});

test("an object that is no file refuses the reply instead of becoming one", () => {
  const files = (codeArtifacts: unknown) => parseStageResult(JSON.stringify({ codeArtifacts, summary: "s" }));
  for (const [name, artifacts] of Object.entries({
    "a tree of folders": { src: { app: { "page.tsx": "export {}" } } },
    "a description instead of code": { "page.tsx": { description: "The home page" } },
    "a wrapper around nothing": { "page.tsx": { content: null } },
    "a wrapper around nothing, for JSON": { "package.json": { content: null } },
    "a wrapper around lines": { "page.tsx": { content: ["a", "b"] } },
    "a wrapper around an object": { "page.tsx": { content: { a: 1 } } },
    "another format that is not .json": { ".prettierrc": { semi: true } },
    "the same in a list": [{ path: "page.tsx", content: { description: "x" } }],
  })) assert.equal(files(artifacts), null, name);
});

test("what is no content of a file still refuses the reply, and so does an unsafe path", () => {
  const files = (codeArtifacts: unknown) => parseStageResult(JSON.stringify({ codeArtifacts }));
  for (const content of [null, 5, true]) {
    assert.equal(files({ "a.json": content, "b.ts": "1" }), null, String(content));
    assert.equal(files([{ path: "a.json", content }]), null, String(content));
  }
  // Lines or JSON? In a file of code only the first would do.
  assert.equal(files({ "src/a.ts": ["line 1", "line 2"] }), null);
  for (const path of ["../scope.json", "/etc/scope.json", "a\\b.json", "C:/scope.json"]) assert.equal(files({ [path]: { a: 1 } }), null, path);
  assert.equal(files({ "big.json": { a: "x".repeat(512 * 1024) } }), null);
});
