import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** The app has one palette: no light/dark mode, no theme switch, nothing keyed on a `.dark` class. */
const ROOT = process.cwd();

function sources(dir: string): string[] {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) return rel === "src/generated" ? [] : sources(rel);
    return /\.(ts|tsx|css)$/.test(e.name) && !/\.test\./.test(e.name) ? [rel] : [];
  });
}
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

describe("no colour mode", () => {
  it("no Tailwind dark: variant anywhere in src", () => {
    // A class token: `dark:` directly followed by a utility (object keys like `dark: THREE.Material` are not classes).
    const hits = sources("src").flatMap((f) =>
      [...read(f).matchAll(/(?<![\w-])dark:[^\s"'`:]/g)].map((m) => `${f}:${read(f).slice(0, m.index).split("\n").length}`),
    );
    expect(hits).toEqual([]);
  });

  it("globals.css defines one palette: no .dark block, no :not(.dark), no dark variant", () => {
    const css = read("src/app/globals.css");
    expect(css).not.toMatch(/\.dark\b/);
    expect(css).not.toContain("@custom-variant dark");
    // Exactly one :root palette, rendered dark (light bands on the landing are surfaces, not a mode).
    const roots = [...css.matchAll(/(?:^|\n):root \{([^}]*)\}/g)].map((m) => m[1]);
    expect(roots).toHaveLength(1);
    expect(roots[0]).toMatch(/color-scheme:\s*dark/);
  });

  it("no stylesheet keys anything on a .dark class", () => {
    const hits = sources("src").filter((f) => f.endsWith(".css") && /\.dark\b/.test(read(f)));
    expect(hits).toEqual([]);
  });

  it("the app uses the Porcelain Citadel & Starlight Cobalt palette: no retired emerald tokens left", () => {
    // Generated documents, the OG card, and PDF exports use the updated Cobalt tokens cleanly.
    const EXEMPT = /^src\/(components\/iso\/|lib\/palette\.ts)/;
    const RETIRED_EMERALD = /#(02D564|2AC66A|8DE0B4|04532B|0C502D|104E2D|047842|F6FAF7|FCFEFD|EBF3EE|0B140F|45554C|5E6B64|65776E|A3B0A8|F4F7F5|070709|040406|16151A|1F2326)(?![0-9A-Fa-f])/i;
    const hits = sources("src").filter((f) => !EXEMPT.test(f) && RETIRED_EMERALD.test(read(f)));
    expect(hits).toEqual([]);
  });

  it("no light-mode surface hides under a dark gradient in the same class list", () => {
    // Left behind when dark:bg-[gradient] replaced a light bg colour: harmless until the gradient is dropped
    // (high-contrast mode removes background images), then light text lands on a light surface.
    const LIGHT_BG = /(?<![\w-])bg-\[#(F4F7FC|FCFDFF|EEF4FC|E4EEFC|FAF8F4|FFFFFF)\](?!\/)/i;
    const hits = sources("src")
      .filter((f) => f.endsWith(".tsx") && !f.startsWith("src/components/landing/"))
      .flatMap((f) =>
        [...read(f).matchAll(/"[^"\n]*"|`[^`]*`/g)]
          .filter((m) => LIGHT_BG.test(m[0]) && /bg-\[linear-gradient/.test(m[0]))
          .map((m) => `${f}: ${m[0].slice(0, 80)}`),
      );
    expect(hits).toEqual([]);
  });

  it("no theme library, provider or toggle", () => {
    const hits = sources("src").filter((f) => /next-themes|useTheme\(|ThemeToggle|forcedTheme/.test(read(f)));
    expect(hits).toEqual([]);
    expect(fs.existsSync(path.join(ROOT, "src/components/theme-toggle.tsx"))).toBe(false);
    const pkg = JSON.parse(read("package.json")) as { dependencies: Record<string, string> };
    expect(pkg.dependencies["next-themes"]).toBeUndefined();
  });

  it("workspace light surface overrides never apply while .landing is present", () => {
    const checked: string[] = [];
    for (const file of sources("src").filter((f) => f.endsWith(".css"))) {
      const sheet = read(file);
      const selectors = [
        ...sheet.matchAll(/([^\r\n{};,]*data-workspace-surface="light"[^\r\n{};]*)/g),
      ].map((m) => m[1].trim());
      if (selectors.length === 0) continue;
      checked.push(file);
      for (const sel of selectors) {
        expect(sel, `${file}: ${sel}`).toContain(":not(:has(.landing))");
      }
    }
    expect(checked).toContain("src/app/globals.css");
    expect(checked).toContain("src/components/dashboard/dashboard.css");
  });
});
