import { test } from "vitest";
import assert from "node:assert/strict";

import { droppedRequirementIds, requirementIdFor, surplusRequirementIds } from "./requirement-id";

test("requirementIdFor produces stable zero-padded ids", () => {
  assert.equal(requirementIdFor(0), "REQ-SEC-001");
  assert.equal(requirementIdFor(9), "REQ-SEC-010");
  assert.equal(requirementIdFor(41), "REQ-SEC-042");
});

test("droppedRequirementIds names the ids that left the list, never a hand-written one", () => {
  assert.deepEqual(droppedRequirementIds(["REQ-SEC-001", "REQ-SEC-004", "CUSTOM-1"], ["REQ-SEC-004"]), ["REQ-SEC-001"]);
});

test("surplusRequirementIds keeps only ids past the new list length", () => {
  assert.deepEqual(
    surplusRequirementIds(["REQ-SEC-001", "REQ-SEC-003", "REQ-SEC-005", "CUSTOM-1"], 3),
    ["REQ-SEC-005"],
  );
  assert.deepEqual(surplusRequirementIds(["REQ-SEC-001"], 5), []);
});
