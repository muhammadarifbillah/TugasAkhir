import { test } from "vitest";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const file = path.join(process.cwd(), "src/app/[lang]/[...notFound]/page.tsx");

test("catch-all memanggil notFound supaya 404 yang dirancang tampil", () => {
  assert.ok(fs.existsSync(file), "catch-all page hilang");
  const text = fs.readFileSync(file, "utf8");
  assert.match(text, /from "next\/navigation"/);
  assert.match(text, /notFound\(\)/);
});

test("tidak ada not-found di akar app (tidak ada root layout)", () => {
  assert.equal(fs.existsSync(path.join(process.cwd(), "src/app/not-found.tsx")), false);
});
