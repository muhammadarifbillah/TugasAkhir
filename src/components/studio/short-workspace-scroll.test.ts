import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
const SHORT = "md:[@media(max-height:820px)]";

describe("short laptop screens: the code canvas floor stays inside the workspace shell", () => {
  it("puts the 360px floor on the center section instead of an inner panel that overflows the grid", () => {
    expect(ws).toContain("const codeSurfaceMinHeight = (isCodeStage || isHandover) && hasCode;");
    expect(ws).toMatch(/"relative flex min-h-0 min-w-0 flex-col bg-background",\s*codeSurfaceMinHeight && "md:\[@media\(max-height:820px\)\]:min-h-\[360px\]"/);
  });

  it("scrolls the grid as one surface when the floor is taller than the body", () => {
    expect(ws).toContain(`codeSurfaceMinHeight && "${SHORT}:overflow-y-auto"`);
    expect(ws).toMatch(/"grid min-h-0 flex-1 grid-cols-1",\s*codeSurfaceMinHeight && "md:\[@media\(max-height:820px\)\]:overflow-y-auto"/);
  });
});

describe("on phones, where the studio's bar stays on top of the page that scrolls", () => {
  it("stops what takes focus below the bar instead of behind it", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toMatch(/@media \(width < 48rem\) \{\s*:is\(#studio-steps, #studio-center, #studio-security-panel\) :is\([^)]*\) \{\s*scroll-margin-top: 16rem;/);
    for (const pane of ["studio-steps", "studio-center", "studio-security-panel"]) expect(ws).toContain(`id="${pane}"`);
  });
});
