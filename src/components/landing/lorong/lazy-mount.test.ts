import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("below-fold turntables", () => {
  for (const file of [
    "src/components/landing/lorong/scanner-3d.tsx",
    "src/components/landing/lorong/deliverable-3d.tsx",
  ]) {
    it(`${file} arms its renderer only near the viewport`, () => {
      const source = read(file);
      expect(source).toContain("useState(false)");
      expect(source).toContain('rootMargin: "400px"');
      expect(source).toMatch(/if \(!armed\) return;/);
    });
  }
});
