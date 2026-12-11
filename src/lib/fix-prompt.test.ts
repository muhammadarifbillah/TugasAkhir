import { test } from "vitest";
import assert from "node:assert/strict";
import { buildFixPrompt, fixTargetFile, parseFixPatch } from "./fix-prompt";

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

test("recommendation prompt carries the advice and still asks for one file", () => {
  const p = buildFixPrompt({
    kind: "recommendation",
    title: "Gunakan Redis untuk mencegah double-booking",
    detail: "Terapkan penguncian kursi dengan Redis.",
    filePath: null,
    artifacts: { "src/lib/booking.ts": "export const a = 1;" },
  });
  assert.match(p, /Fix this recommendation/);
  assert.match(p, /double-booking/);
  assert.match(p, /src\/lib\/booking\.ts/);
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

test("fixTargetFile sends a lockfile finding to the package.json the project ships", () => {
  const artifacts = { "package.json": "{}", "web/package.json": "{}", "src/a.ts": "" };
  assert.equal(fixTargetFile("package-lock.json", artifacts), "package.json");
  assert.equal(fixTargetFile("web/yarn.lock", artifacts), "web/package.json");
  assert.equal(fixTargetFile("src/a.ts", artifacts), "src/a.ts");
  assert.equal(fixTargetFile(null, artifacts), null);
  // No manifest to fall back to: keep the original path so the route reports it.
  assert.equal(fixTargetFile("api/pnpm-lock.yaml", artifacts), "api/pnpm-lock.yaml");
});
