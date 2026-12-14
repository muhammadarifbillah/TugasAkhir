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

    // #main is the page scroller, so it is also the clipping ancestor; a
    // viewport-rooted rootMargin can never un-clip a target inside it.
    it(`${file} observes against the scrolling element`, () => {
      const source = read(file);
      expect(source).toContain('closest<HTMLElement>("#main")');
      expect(source).toMatch(/root:\s*scroller/);
    });
  }
});
