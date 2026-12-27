import { test } from "vitest";
import assert from "node:assert/strict";
import { panelTabsFor } from "./panel-tabs";

test("only testing exposes scan findings and traceability", () => {
  assert.deepEqual(panelTabsFor("testing"), [
    "score",
    "findings",
    "recommendations",
    "compliance",
    "traceability",
  ]);
  assert.deepEqual(panelTabsFor("handover"), ["score", "recommendations", "compliance"]);
  assert.deepEqual(panelTabsFor("analysis"), ["score", "recommendations", "compliance"]);
  assert.deepEqual(panelTabsFor("design"), ["score", "recommendations", "compliance"]);
  assert.deepEqual(panelTabsFor("development"), ["score", "recommendations", "compliance"]);
});

test("a brief-based Stage 1 has its suggestions in the findings panel only", () => {
  assert.deepEqual(panelTabsFor("analysis", true), ["score", "compliance"]);
});
