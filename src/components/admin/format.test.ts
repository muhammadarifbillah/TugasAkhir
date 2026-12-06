import { describe, expect, it } from "vitest";
import { initials } from "./format";

describe("initials", () => {
  it("takes one letter from the first two words", () => {
    expect(initials("Arif Budiman")).toBe("AB");
  });

  it("splits an email into two monogram letters", () => {
    expect(initials("test@example.com")).toBe("TE");
  });

  it("falls back to the only available letter", () => {
    expect(initials("admin")).toBe("A");
  });
});
