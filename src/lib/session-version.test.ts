import { test } from "vitest";
import assert from "node:assert/strict";

import { isSessionVersionValid } from "./session-version";

test("accepts a token issued before versioning existed", () => {
  assert.equal(isSessionVersionValid(undefined, 3), true);
  assert.equal(isSessionVersionValid(null, 3), true);
});

test("accepts a token whose version matches the row", () => {
  assert.equal(isSessionVersionValid(3, 3), true);
});

test("rejects a token whose version was bumped", () => {
  assert.equal(isSessionVersionValid(2, 3), false);
});
