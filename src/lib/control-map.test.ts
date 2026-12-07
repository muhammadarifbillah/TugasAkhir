import { test } from "vitest";
import assert from "node:assert/strict";
import { buildControlMap, controlCodeOrder, controlReadiness } from "./control-map";
import type { TraceRow } from "./docs";

const task = (taskCode: string, iso27001Mapping: unknown) => ({
  taskCode,
  title: `Task ${taskCode}`,
  iso27001Mapping,
});

const requirement = (reqId: string, iso: string[], status: TraceRow["status"]): TraceRow => ({
  reqId,
  text: `Requirement ${reqId}`,
  nist: "PW.1.1",
  iso,
  files: [],
  status,
});

test("satu tugas dipetakan ke dua kontrol muncul di keduanya; duplikat tidak menggandakan", () => {
  const rows = buildControlMap(
    [
      task("PW.1.1", ["A.8.25", "A.8.26"]),
      task("PW.1.2", ["A.8.25", "A.8.25"]),
    ],
    [],
  );
  const codes = rows.map((r) => r.code);
  assert.deepEqual(codes, ["A.8.25", "A.8.26"]);
  assert.deepEqual(rows[0].tasks.map((t) => t.taskCode), ["PW.1.1", "PW.1.2"]);
  assert.deepEqual(rows[1].tasks.map((t) => t.taskCode), ["PW.1.1"]);
});

test("kebutuhan dihitung per kontrol sesuai statusnya", () => {
  const rows = buildControlMap(
    [task("PW.1.1", ["A.8.25"]), task("PW.1.2", ["A.8.26"])],
    [
      requirement("R1", ["A.8.25"], "Implemented"),
      requirement("R2", ["A.8.25", "A.8.26"], "Partial"),
      requirement("R3", ["A.8.25"], "Gap"),
      requirement("R4", ["A.8.25"], "Issue"),
    ],
  );
  const a25 = rows.find((r) => r.code === "A.8.25")!;
  assert.deepEqual(a25.coverage, { total: 4, implemented: 1, partial: 1, gap: 1, issue: 1 });
  const a26 = rows.find((r) => r.code === "A.8.26")!;
  assert.deepEqual(a26.coverage, { total: 1, implemented: 0, partial: 1, gap: 0, issue: 0 });
});

test("urutan alami: A.5.2 sebelum A.5.15 dan A.8.8 sebelum A.8.25", () => {
  assert.ok(controlCodeOrder("A.5.2", "A.5.15") < 0);
  assert.ok(controlCodeOrder("A.8.8", "A.8.25") < 0);
  const rows = buildControlMap(
    [
      task("PW.1.2", ["A.5.15"]),
      task("PW.1.10", ["A.5.2"]),
      task("PW.1.3", ["A.8.25"]),
      task("PW.1.1", ["A.8.8"]),
    ],
    [],
  );
  assert.deepEqual(rows.map((r) => r.code), ["A.5.2", "A.5.15", "A.8.8", "A.8.25"]);
  assert.deepEqual(rows[0].tasks.map((t) => t.taskCode), ["PW.1.10"]);
});

test("controlReadiness: empty, ready, partial (implemented gap), partial (issue)", () => {
  assert.equal(controlReadiness({ total: 0, implemented: 0, partial: 0, gap: 0, issue: 0 }), "empty");
  assert.equal(controlReadiness({ total: 2, implemented: 2, partial: 0, gap: 0, issue: 0 }), "ready");
  assert.equal(controlReadiness({ total: 2, implemented: 1, partial: 0, gap: 1, issue: 0 }), "partial");
  assert.equal(controlReadiness({ total: 2, implemented: 1, partial: 0, gap: 0, issue: 1 }), "partial");
});

test("controlReadiness treats partial and gap coverage as not ready", () => {
  assert.equal(controlReadiness({ total: 1, implemented: 0, partial: 1, gap: 0, issue: 0 }), "partial");
  assert.equal(controlReadiness({ total: 3, implemented: 2, partial: 0, gap: 1, issue: 0 }), "partial");
});

test("kontrol dari seed tetap tampil walau tanpa kebutuhan; masukan kosong menghasilkan daftar kosong", () => {
  const rows = buildControlMap([task("PW.1.1", ["A.8.25"]), task("PW.1.2", ["A.8.26"])], []);
  assert.deepEqual(rows.map((r) => r.code), ["A.8.25", "A.8.26"]);
  assert.ok(rows.every((r) => r.coverage.total === 0));
  assert.deepEqual(buildControlMap([], []), []);
});
