import { test } from "vitest";
import assert from "node:assert/strict";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";

function strings(node: unknown, path = ""): [string, string][] {
  if (typeof node === "string") return [[path, node]];
  if (node && typeof node === "object") {
    return Object.entries(node).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  }
  return [];
}

for (const [lang, dict] of [["id", id], ["en", en]] as const) {
  test(`${lang}: every hint that names the repo scope also names workflow`, () => {
    const hits = strings(dict).filter(([, s]) => /\brepo\b[^a-z]{0,3}\bscope|scope\W+\\?"?repo\b|\brepo\b.*\bscopes?\b/i.test(s));
    assert.ok(hits.length >= 3, "expected the PAT hints to be found");
    for (const [path, text] of hits) assert.match(text, /workflow/i, path);
  });
}

test("deliverables.githubPatHint names classic and fine-grained permissions in both languages", () => {
  for (const dict of [id, en]) {
    const hint = (dict as { deliverables?: { githubPatHint?: string } }).deliverables?.githubPatHint;
    assert.ok(hint, "deliverables.githubPatHint missing");
    assert.match(hint, /repo/);
    assert.match(hint, /workflow/i);
    assert.match(hint, /Contents/);
    assert.match(hint, /Workflows/);
  }
});
