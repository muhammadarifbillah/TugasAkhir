import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
const SHORT = "md:[@media(max-height:820px)]";

describe("short windows: the floor of the center stays inside the workspace shell, in every stage", () => {
  it("puts the 420px floor on the center section instead of an inner panel that overflows the grid", () => {
    expect(ws).toContain(`"relative flex min-h-0 min-w-0 flex-col bg-background ${SHORT}:min-h-[420px]"`);
  });

  it("scrolls the grid as one surface when the floor is taller than the body", () => {
    expect(ws).toContain(`"relative grid min-h-0 flex-1 grid-cols-1 ${SHORT}:overflow-y-auto"`);
  });
});

describe("on phones, where the studio's bar stays on top of the page that scrolls", () => {
  it("stops what takes focus below the bar instead of behind it", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    // On what scrolls the page: a margin on the controls would also count in the lists that scroll by themselves.
    expect(css).toMatch(/@media \(width < 48rem\) \{[^{}]*#main:has\(\[data-studio-bar\]\):not\(:has\(\[data-studio-bar\] :focus\)\) \{\s*scroll-padding-top: 18rem;/);
    expect(css).not.toContain("scroll-margin-top");
    expect(ws).toMatch(/data-studio-bar\s+className="sticky top-0/);
  });
});
