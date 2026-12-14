import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("corridor hero", () => {
  it("caps the idle frame rate", () => {
    const source = readFileSync(join(process.cwd(), "src/components/landing/lorong/scene.ts"), "utf8");
    expect(source).toContain('import { createFrameGate } from "@/lib/frame-gate"');
    expect(source).toContain("createFrameGate(30)");
    expect(source).toMatch(/if \(still \|\| !entered\) \{\s*\n\s*if \(!idleGate\(/);
  });
});
