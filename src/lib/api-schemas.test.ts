import { test } from "vitest";
import assert from "node:assert/strict";

import { chatPromptSchema, createKeySchema, createProjectSchema, githubPatSchema, parseJsonBody, updateRecommendationSchema } from "./api-schemas";

const req = (body: string) => new Request("http://x/api", { method: "POST", body, headers: { "content-type": "application/json" } });

test("parseJsonBody rejects malformed JSON with 400", async () => {
  const r = await parseJsonBody(req("{bad"), chatPromptSchema);
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.equal(r.response.status, 400);
    assert.deepEqual(await r.response.json(), { error: "Invalid JSON" });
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
  const many = Array.from({ length: 21 }, (_, i) => `f${i}`);
  assert.equal((await parseJsonBody(req(JSON.stringify({ name: "A", features: many })), createProjectSchema)).ok, false);
  assert.equal((await parseJsonBody(req(JSON.stringify({ name: "A", theme: { themeId: "glass" } })), createProjectSchema)).ok, false);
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
