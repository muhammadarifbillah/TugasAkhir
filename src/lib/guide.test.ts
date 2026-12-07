import { test } from "vitest";
import assert from "node:assert/strict";
import { GUIDE } from "./guide";

test("kedua locale punya urutan id bagian yang sama", () => {
  assert.deepEqual(
    GUIDE.en.map((section) => section.id),
    GUIDE.id.map((section) => section.id),
  );
});

test("kedua locale punya jenis blok yang sama per bagian", () => {
  assert.deepEqual(
    GUIDE.en.map((section) => section.blocks.map((block) => block.kind)),
    GUIDE.id.map((section) => section.blocks.map((block) => block.kind)),
  );
});

test("semua blok kode identik di kedua locale", () => {
  const codesOf = (sections: typeof GUIDE.en) =>
    sections.flatMap((section) =>
      section.blocks.flatMap((block) => (block.kind === "code" ? [block.text] : [])),
    );
  assert.deepEqual(codesOf(GUIDE.en), codesOf(GUIDE.id));
});
