import { test } from "vitest";
import assert from "node:assert/strict";

import { buildProcessesPrompt, parseProcesses } from "./processes";

test("the prompt carries the project context and asks for JSON only", () => {
  const prompt = buildProcessesPrompt({
    name: "Eduvista",
    description: "Question bank for schools",
    outputLanguage: "id",
    analysisSummary: "Teachers write questions, reviewers approve them.",
    securityRequirements: ["SSO login"],
    roles: ["Teacher", "Reviewer"],
    pagesByRole: [{ role: "Teacher", pages: ["Question Bank", "Create Question"] }],
    tables: ["questions(id, text)"],
  });
  assert.match(prompt, /Eduvista/);
  assert.match(prompt, /Teachers write questions/);
  assert.match(prompt, /Teacher: Question Bank, Create Question/);
  assert.match(prompt, /"processes"/);
  assert.match(prompt, /questions\(id, text\)/);
  assert.match(prompt, /"decision"/);
  assert.match(prompt, /Never output BPMN XML/);
});

test("parseProcesses accepts a fenced JSON answer and drops invalid entries", () => {
  const text = [
    "Here are the processes:",
    "```json",
    JSON.stringify({
      processes: [
        { name: "Create question", description: "x", steps: [{ name: "Write", actor: "Teacher" }] },
        { name: "", steps: [] },
      ],
    }),
    "```",
  ].join("\n");
  const out = parseProcesses(text);
  assert.equal(out?.length, 1);
  assert.equal(out?.[0].steps[0].actor, "Teacher");
});

test("parseProcesses returns null when nothing usable came back", () => {
  assert.equal(parseProcesses("no json here"), null);
  assert.equal(parseProcesses(JSON.stringify({ processes: [] })), null);
});
