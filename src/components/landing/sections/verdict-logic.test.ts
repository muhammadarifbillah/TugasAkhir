import { describe, expect, it } from "vitest";
import { nextTab, statusOf } from "./verdict-logic";

describe("verdict logic", () => {
  it("marks gates 1-3 passed, gate 4 failed, gate 5 locked", () => {
    expect([0, 1, 2, 3, 4].map(statusOf)).toEqual(["pass", "pass", "pass", "fail", "locked"]);
  });

  it("wraps arrow keys and clamps Home/End", () => {
    expect(nextTab(0, "ArrowRight", 5)).toBe(1);
    expect(nextTab(4, "ArrowRight", 5)).toBe(0);
    expect(nextTab(0, "ArrowLeft", 5)).toBe(4);
    expect(nextTab(3, "ArrowLeft", 5)).toBe(2);
    expect(nextTab(3, "Home", 5)).toBe(0);
    expect(nextTab(1, "End", 5)).toBe(4);
  });

  it("ignores unrelated keys and empty lists", () => {
    expect(nextTab(2, "Enter", 5)).toBe(2);
    expect(nextTab(0, "ArrowRight", 0)).toBe(0);
  });
});
