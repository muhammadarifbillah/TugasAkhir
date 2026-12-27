import { describe, expect, it, vi } from "vitest";
import { summarizeCodeArtifacts } from "./engine";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

const file = (size: number) => "x".repeat(size);

describe("the code a stage prompt shows", () => {
  it("is every file as it is while it fits", () => {
    expect(summarizeCodeArtifacts(null)).toBeNull();
    expect(summarizeCodeArtifacts({})).toBeNull();
    expect(summarizeCodeArtifacts({ "a.ts": "1", "b.ts": "2" })).toBe("--- a.ts ---\n1\n\n--- b.ts ---\n2");
    // Up to and with the last character of the limit.
    const full = summarizeCodeArtifacts({ "a.ts": file(60_000 - "--- a.ts ---\n".length) });
    expect(full).toHaveLength(60_000);
    expect(full).not.toContain("CODE CUT HERE");
  });

  it("names every file it leaves out, without its content", () => {
    const text = summarizeCodeArtifacts({ "a.ts": "shown", "big.ts": file(60_000), "faq.tsx": "secret words" })!;
    expect(text).toMatch(/^--- a\.ts ---\nshown\n\n=== CODE CUT HERE ===\n2 more file\(s\) /);
    expect(text).toContain("\n- big.ts\n- faq.tsx\n");
    expect(text).toContain("What one of them could hold is not missing.");
    expect(text).not.toContain("secret words");
    expect(text.length).toBeLessThan(400);
  });

  it("stops naming them after 100", () => {
    const files = Object.fromEntries(Array.from({ length: 130 }, (_, i) => [`f${i}.ts`, i === 0 ? file(60_000) : "1"]));
    const text = summarizeCodeArtifacts(files)!;
    expect(text).toContain("130 more file(s)");
    expect(text.match(/^- f\d+\.ts$/gm)).toHaveLength(100);
    expect(text).toContain("- and 30 more");
  });
});
