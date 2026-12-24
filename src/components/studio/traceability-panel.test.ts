import { readFileSync } from "node:fs";
import { test } from "vitest";
import assert from "node:assert/strict";
import id from "@/dictionaries/id.json";
import en from "@/dictionaries/en.json";
import { traceStatusText } from "./traceability-panel";

const read = (path: string) => readFileSync(path, "utf8");

test("traceability uses the applied wording in both languages", () => {
  for (const [dict, expected] of [
    [id, "Perubahan diterapkan"],
    [en, "Change applied"],
  ] as const) {
    assert.equal(dict.studio.overview.implemented, expected);
    assert.equal(dict.studio.controls.implemented, expected);
    assert.equal(dict.admin.reqImplemented, expected);
  }
  for (const [dict, map] of [
    [
      id,
      {
        Implemented: id.admin.reqImplemented,
        Partial: id.studio.overview.partial,
        Gap: id.admin.reqGap,
        Issue: id.admin.reqIssue,
      },
    ],
    [
      en,
      {
        Implemented: en.admin.reqImplemented,
        Partial: en.studio.overview.partial,
        Gap: en.admin.reqGap,
        Issue: en.admin.reqIssue,
      },
    ],
  ] as const) {
    assert.equal(traceStatusText("Implemented", map), dict.admin.reqImplemented);
    assert.equal(traceStatusText("Partial", map), dict.studio.overview.partial);
    assert.equal(traceStatusText("Gap", map), dict.admin.reqGap);
    assert.equal(traceStatusText("Issue", map), dict.admin.reqIssue);
    assert.equal(traceStatusText("Unknown", map), "Unknown");
  }
  assert.match(read("src/components/studio/traceability-panel.tsx"), /traceStatusText\(r\.status,\s*labels\.status\)/);
  const right = read("src/components/studio/studio-right-panel.tsx");
  assert.match(right, /status:\s*\{\s*Implemented:\s*dict\.admin\.reqImplemented/);
});
