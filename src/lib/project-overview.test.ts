import { test } from "vitest";
import assert from "node:assert/strict";
import { activeStageCode, overviewRows } from "./project-overview";

const row = (code: string, orderIndex: number, status = "not_started", gaps: string[] = []) => ({
  code, orderIndex, status, gaps,
});

test("tahap pertama tidak pernah terkunci, sisanya terkunci", () => {
  const rows = overviewRows([row("design", 1), row("analysis", 0), row("testing", 2)]);
  assert.deepEqual(rows.map((r) => r.code), ["analysis", "design", "testing"]);
  assert.deepEqual(rows.map((r) => r.locked), [false, true, true]);
  assert.deepEqual(rows.map((r) => r.complete), [false, false, false]);
});

test("pendahulu yang selesai membuka tahap berikutnya", () => {
  const rows = overviewRows([row("analysis", 0, "completed"), row("design", 1)]);
  assert.deepEqual(rows.map((r) => r.locked), [false, false]);
});

test("status completed dengan celah tetap mengunci tahap berikutnya", () => {
  const rows = overviewRows([row("analysis", 0, "completed", ["security"]), row("design", 1)]);
  assert.deepEqual(rows.map((r) => r.complete), [false, false]);
  assert.equal(rows[1].locked, true);
  assert.equal(rows[0].gapCount, 1);
});

test("activeStageCode memilih tahap pertama yang belum selesai", () => {
  assert.equal(
    activeStageCode([row("analysis", 0, "completed"), row("design", 1), row("testing", 2)]),
    "design",
  );
  assert.equal(activeStageCode([row("analysis", 0, "completed")]), "analysis");
  assert.equal(activeStageCode([]), null);
});

test("tahap berstatus completed tetap terbuka walau celahnya tersisa", () => {
  const rows = overviewRows([
    row("analysis", 0, "completed", ["security"]),
    row("design", 1, "completed", ["stride"]),
  ]);
  assert.deepEqual(rows.map((r) => r.locked), [false, false]);
  assert.deepEqual(rows.map((r) => r.complete), [false, false]);
});
