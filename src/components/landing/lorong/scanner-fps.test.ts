import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("3D turntables", () => {
  for (const file of [
    "src/components/landing/lorong/scanner-3d.tsx",
    "src/components/landing/lorong/deliverable-3d.tsx",
  ]) {
    it(`${file} renders at a capped rate`, () => {
      const source = read(file);
      expect(source).toContain('import { createFrameGate } from "@/lib/frame-gate"');
      expect(source).toContain("createFrameGate(15)");
      expect(source).toContain("Math.min(0.1,");
    });

    // Pointer tracking needs every frame; the cap is for passive motion only.
    it(`${file} keeps full frame rate while dragging`, () => {
      const source = read(file);
      expect(source).toMatch(/dragRef\.current === null && !gate\(/);
    });
  }
});
