import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
const source = read("src/components/smooth-scroll.tsx");

describe("app smooth scroll", () => {
  it("mounts once in the app shell", () => {
    expect(read("src/app/[lang]/layout.tsx")).toContain("<SmoothScroll />");
  });

  it("drives the app scroller, not the window", () => {
    expect(source).toContain('document.getElementById("main")');
    expect(source).toContain("wrapper: main");
    expect(source).toContain("autoRaf: true");
  });

  it("leaves the corridor and reduced-motion visitors alone", () => {
    expect(source).toContain(".lorong-page");
    expect(source).toContain("(prefers-reduced-motion: reduce)");
  });

  it("lets nested panes keep their own wheel", () => {
    expect(source).toContain("allowNestedScroll: true");
  });
});
