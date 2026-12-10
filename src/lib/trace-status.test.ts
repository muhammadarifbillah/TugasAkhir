import { test } from "vitest";
import assert from "node:assert/strict";
import { scanStatusForLinks } from "./trace-status";

test("only applied links can become verified or issue", () => {
  assert.equal(scanStatusForLinks([{ status: "recommended", applied: false }], true), "recommended");
  assert.equal(scanStatusForLinks([{ status: "implemented", applied: true }], true), "issue");
  assert.equal(scanStatusForLinks([{ status: "implemented", applied: true }], false), "verified");
});
