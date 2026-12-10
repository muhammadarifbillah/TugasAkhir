import { test } from "vitest";
import assert from "node:assert/strict";
import { buildFixPrompt, parseFixPatch } from "./fix-prompt";

test("finding prompt names the location and asks for one file", () => {
  const p = buildFixPrompt({
    kind: "finding",
    title: "SQL injection",
    detail: "Unsanitised query",
    filePath: "src/app/api/x/route.ts",
    line: 42,
    artifacts: { "src/app/api/x/route.ts": "export const a = 1;" },
  });
  assert.match(p, /src\/app\/api\/x\/route\.ts/);
  assert.match(p, /42/);
  assert.match(p, /ONE file/);
});

test("parseFixPatch rejects unknown files and traversal", () => {
  const artifacts = { "src/a.ts": "x" };
  assert.equal(parseFixPatch('{"file":"../etc/passwd","content":"x"}', artifacts), null);
  assert.equal(parseFixPatch('{"file":"src/missing.ts","content":"x"}', artifacts), null);
  assert.deepEqual(parseFixPatch('{"file":"src/a.ts","content":"y"}', artifacts), {
    file: "src/a.ts",
    content: "y",
    explanation: "",
  });
});
