import { test } from "vitest";
import assert from "node:assert/strict";

import { chatPromptSchema, createKeySchema, createProjectSchema, githubPatSchema, updateRecommendationSchema } from "./api-schemas";
import { parseJsonBody } from "./http";
import { MAX_FEATURES } from "./site-features";

const req = (body: string) => new Request("http://x/api", { method: "POST", body, headers: { "content-type": "application/json" } });

test("parseJsonBody rejects malformed JSON with 400", async () => {
  const r = await parseJsonBody(req("{bad"), chatPromptSchema);
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.equal(r.response.status, 400);
    assert.deepEqual(await r.response.json(), { error: "Invalid JSON body", code: "INVALID_INPUT" });
  }
});

test("one parseJsonBody: api-schemas holds schemas only", async () => {
  const { readFileSync } = await import("node:fs");
  assert.doesNotMatch(readFileSync("src/lib/api-schemas.ts", "utf8"), /parseJsonBody/);
  for (const route of ["stages/complete", "stages/reopen", "projects/[id]/finalize"]) {
    const src = readFileSync(`src/app/api/${route}/route.ts`, "utf8");
    assert.match(src, /parseJsonBody\(request, bodySchema\)/, route);
    assert.doesNotMatch(src, /request\.json\(\)|bodySchema\.safeParse/, route);
  }
});

test("chatPromptSchema rejects blank and oversized prompts", async () => {
  assert.equal((await parseJsonBody(req(JSON.stringify({ projectStageId: "s", prompt: "   " })), chatPromptSchema)).ok, false);
  assert.equal((await parseJsonBody(req(JSON.stringify({ projectStageId: "s", prompt: "a".repeat(8001) })), chatPromptSchema)).ok, false);
  const ok = await parseJsonBody(req(JSON.stringify({ projectStageId: "s", prompt: " hi " })), chatPromptSchema);
  assert.ok(ok.ok && ok.data.prompt === " hi ");
});

test("createProjectSchema takes optional features and theme", async () => {
  const ok = await parseJsonBody(
    req(JSON.stringify({ name: "A", features: ["cart"], theme: { themeId: "glass", paletteId: "glass-ocean" } })),
    createProjectSchema,
  );
  assert.equal(ok.ok, true);
  assert.equal((await parseJsonBody(req(JSON.stringify({ name: "A", features: null, theme: null })), createProjectSchema)).ok, true);
  // The cap follows the catalogue: the largest type's full selection fits, one more does not.
  const list = (n: number) => Array.from({ length: n }, (_, i) => `f${i}`);
  assert.ok(MAX_FEATURES > 20);
  assert.equal((await parseJsonBody(req(JSON.stringify({ name: "A", features: list(MAX_FEATURES) })), createProjectSchema)).ok, true);
  assert.equal((await parseJsonBody(req(JSON.stringify({ name: "A", features: list(MAX_FEATURES + 1) })), createProjectSchema)).ok, false);
  assert.equal((await parseJsonBody(req(JSON.stringify({ name: "A", theme: { themeId: "glass" } })), createProjectSchema)).ok, false);
});

test("createProjectSchema keeps the optional layout style inside theme", async () => {
  const theme = { themeId: "glass", paletteId: "glass-ocean", layoutId: "visual" };
  const ok = await parseJsonBody(req(JSON.stringify({ name: "A", theme })), createProjectSchema);
  assert.ok(ok.ok && ok.data.theme?.layoutId === "visual");
  const long = { ...theme, layoutId: "x".repeat(61) };
  assert.equal((await parseJsonBody(req(JSON.stringify({ name: "A", theme: long })), createProjectSchema)).ok, false);
});

test("createKeySchema and createProjectSchema enforce required fields", async () => {
  assert.equal((await parseJsonBody(req(JSON.stringify({ providerCode: "openai" })), createKeySchema)).ok, false);
  assert.equal((await parseJsonBody(req(JSON.stringify({ name: "   " })), createProjectSchema)).ok, false);
  assert.equal((await parseJsonBody(req(JSON.stringify({ name: "x".repeat(121) })), createProjectSchema)).ok, false);
  assert.equal((await parseJsonBody(req("[]"), createProjectSchema)).ok, false);
  const p = await parseJsonBody(req(JSON.stringify({ name: "  Toko  " })), createProjectSchema);
  assert.ok(p.ok && p.data.name === "Toko");
});

test("updateRecommendationSchema accepts content edits and rejects empty payloads", () => {
  assert.equal(updateRecommendationSchema.safeParse({}).success, false);
  const ok = updateRecommendationSchema.safeParse({
    title: "Judul baru",
    content: "Isi baru",
    suggestedCode: "const a = 1;",
  });
  assert.equal(ok.success, true);
  assert.equal(updateRecommendationSchema.safeParse({ content: "x".repeat(20_001) }).success, false);
});

test("githubPatSchema rejects short tokens and accepts long ones", () => {
  assert.equal(githubPatSchema.safeParse({ pat: "ghp_short" }).success, false);
  assert.equal(githubPatSchema.safeParse({ pat: `ghp_${"a".repeat(36)}` }).success, true);
});
