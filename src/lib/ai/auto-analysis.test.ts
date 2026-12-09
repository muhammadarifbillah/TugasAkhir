import { test } from "vitest";
import assert from "node:assert/strict";
import { initialAnalysisPrompt, needsInitialAnalysis } from "./auto-analysis";

test("skips when analysis already has content", () => {
  assert.equal(needsInitialAnalysis({ analysis: { summary: "x" } }, 0), false);
});

test("skips when the stage already has messages", () => {
  assert.equal(needsInitialAnalysis({}, 2), false);
});

test("runs on a fresh project", () => {
  assert.equal(needsInitialAnalysis({}, 0), true);
});

test("prompt carries brief, scope and UI preferences", () => {
  const p = initialAnalysisPrompt({
    name: "Toko",
    description: "Toko online",
    scopeRequirements: "Checkout, admin, laporan",
    uiPreferences: "Hijau gelap",
  });
  assert.match(p, /Toko online/);
  assert.match(p, /Checkout, admin, laporan/);
  assert.match(p, /Hijau gelap/);
  assert.match(p, /stage_result/);
});
