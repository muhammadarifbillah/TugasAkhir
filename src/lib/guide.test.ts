import { test } from "vitest";
import { readFileSync } from "node:fs";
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

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const dicts = {
  id: readJson("src/dictionaries/id.json"),
  en: readJson("src/dictionaries/en.json"),
};

const flatten = (sections: typeof GUIDE.en) =>
  sections
    .flatMap((section) => [
      section.title,
      ...section.blocks.flatMap((block) => {
        switch (block.kind) {
          case "steps":
            return block.items;
          case "table":
            return [...block.head, ...block.rows.flat()];
          default:
            return [block.text];
        }
      }),
    ])
    .join("\n");

for (const locale of ["id", "en"] as const) {
  const text = flatten(GUIDE[locale]);
  const dict = dicts[locale];

  test(`${locale}: tidak ada klaim yang tidak sesuai aplikasi`, () => {
    for (const stale of [
      /Komunitas|Community|Dokumentasi|Documentation/,
      /Node\.js 20/,
      /cd fuse/,
      /::/,
      /claude-3-5-sonnet-latest/,
      /(ketik|type): init/,
    ]) {
      assert.doesNotMatch(text, stale);
    }
  });

  test(`${locale}: Node 22, Docker untuk Scan/Run, Ctrl+Enter, label tombol dari kamus`, () => {
    assert.match(text, /22\.x/);
    assert.match(text, /Scan/);
    assert.match(text, /Ctrl/);
    assert.match(text, /Enter/);
    assert.ok(text.includes(`“${dict.dashboard.newProject}”`));
    assert.ok(text.includes("claude-sonnet-5-5"));
    assert.ok(text.includes("npm run db:generate"));
  });

  test(`${locale}: daftar template sama dengan dialog Proyek Baru`, () => {
    for (const key of [
      "templateCustom",
      "templateEcommerce",
      "templateSaas",
      "templateRestApi",
      "templateLms",
    ]) {
      assert.ok(text.includes(dict.dashboard[key]), key);
    }
  });

  test(`${locale}: faqHelp.body tidak menjanjikan bagian yang belum ada`, () => {
    assert.doesNotMatch(dict.landing.faqHelp.body, /pindai|scan|sub-langkah|sub-step/i);
  });
}

test("model default Anthropic di seed bukan model lama", () => {
  const seed = readFileSync("prisma/seed.ts", "utf8");
  assert.match(seed, /code: "anthropic".*defaultModel: "claude-sonnet-5-5"/);
});
