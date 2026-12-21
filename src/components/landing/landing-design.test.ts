import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) walk(path, out);
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) out.push(path);
  }
  return out;
}

const SECTION_FILES = [
  ...walk("src/components/landing/sections"),
  "src/components/landing/landing-section.tsx",
  "src/components/landing/landing-data.ts",
  "src/components/landing/standards-strip.tsx",
];

const MONO_ALLOWED = new Set([
  "src/components/landing/landing-data.ts",
  "src/components/landing/sections/verdict-board.tsx",
  "src/components/landing/sections/results-section.tsx",
  "src/components/landing/sections/problem-section.tsx",
]);

describe("landing design guard", () => {
  it("has section files to scan", () => {
    expect(SECTION_FILES.length).toBeGreaterThanOrEqual(8);
  });

  it("section sources use theme tokens, never literal hex colours", () => {
    const hits: string[] = [];
    for (const f of SECTION_FILES) {
      const text = read(f);
      if (/#[0-9a-fA-F]{3,8}\b/.test(text)) hits.push(`${f}: hex colour`);
    }
    expect(hits).toEqual([]);
  });

  it("drops template tells: uppercase eyebrows, Reveal, fake indices, glow, arrow CTA labels", () => {
    const patterns: [RegExp, string][] = [
      [/uppercase tracking-\[/, "uppercase eyebrow"],
      [/<Reveal\b/, "Reveal wrapper"],
      [/0\{i\s*\+/, "fake index"],
      [/fuse-horizon-glow/, "horizon glow"],
      [/→/, "arrow in copy/label"],
    ];
    const hits: string[] = [];
    for (const f of SECTION_FILES) {
      const text = read(f);
      for (const [re, name] of patterns) if (re.test(text)) hits.push(`${f}: ${name}`);
    }
    expect(hits).toEqual([]);
  });

  it("keeps landing text at 12px or larger (ui-ux-pro-max: readable font size)", () => {
    const files = [...SECTION_FILES, "src/components/landing/live-security-sandbox.tsx"];
    expect(files.filter((f) => /text-\[(?:[0-9]|1[01])px\]/.test(read(f)))).toEqual([]);
  });

  it("keeps Three.js out of the landing's first bundle: the 3D scanner is loaded on demand", () => {
    const page = read("src/app/[lang]/page.tsx");
    expect(page).not.toMatch(/from "@\/components\/landing\/lorong\/scanner-3d"/);
    const lazy = read("src/components/landing/scanner-3d-lazy.tsx");
    expect(lazy).toMatch(/dynamic\(\s*\(\) => import\("\.\/lorong\/scanner-3d"\)/);
    expect(lazy).toContain("ssr: false");
  });

  it("gives each section the pattern its content needs, from one family, and leaves the reading bands plain", () => {
    const sec = (f: string) => read(`src/components/landing/sections/${f}`);
    expect(sec("problem-section.tsx")).toMatch(/landing-grid\b(?!-)/);
    expect(sec("studio-section.tsx")).toContain("landing-spotlight");
    expect(sec("gates-section.tsx")).toContain("landing-grid-light");
    expect(sec("results-section.tsx")).toContain("landing-dots");
    for (const f of ["faq-section.tsx", "key-facts.tsx"]) expect(sec(f), f).not.toMatch(/landing-grid|landing-spotlight|landing-dots/);
    const css = read("src/app/globals.css");
    // The section grid and the closing card's grid share one size and one line colour.
    expect(css).toMatch(/--landing-grid-size:\s*44px/);
    expect(css).toMatch(/\.landing-grid::before\s*\{[^}]*mask-image/);
    expect(css).toMatch(/\.landing-spotlight::before\s*\{[^}]*radial-gradient/);
    const cta = css.slice(css.indexOf(".audit-cta {"), css.indexOf("}", css.indexOf(".audit-cta {")));
    expect(cta).toContain("var(--landing-grid-line)");
    expect(cta).toContain("var(--landing-grid-size)");
    expect(css).toMatch(/\.landing-grid-light::before\s*\{[^}]*mask-image/);
    expect(css).toMatch(/\.landing-dots::before\s*\{[^}]*mask-image/);
    for (const block of [".landing-grid::before {", ".landing-spotlight::before {", ".landing-grid-light::before {", ".landing-dots::before {"]) {
      const body = css.slice(css.indexOf(block), css.indexOf("}", css.indexOf(block)));
      expect(body, block).not.toMatch(/animation|transition/);
    }
  });

  it("restricts font-mono to real ids, files, codes and scores", () => {
    const hits = SECTION_FILES.filter((f) => !MONO_ALLOWED.has(f) && read(f).includes("font-mono"));
    expect(hits).toEqual([]);
  });

  it("speaks one accent: cobalt on navy, no brass anywhere outside the 3D corridor", () => {
    const files = [
      ...SECTION_FILES,
      "src/components/landing/live-security-sandbox.tsx",
      "src/components/landing/matrix-download.tsx",
      "src/components/landing/faq.tsx",
    ];
    expect(files.filter((f) => /fuse-brass|fuse-gold/.test(read(f)))).toEqual([]);
    // Cobalt is for actions only: dividers and card edges stay neutral.
    expect(files.filter((f) => /border-primary\/(1|2|3)\d/.test(read(f)))).toEqual([]);
    for (const f of ["problem-section.tsx", "gates-section.tsx", "studio-section.tsx", "results-section.tsx", "faq-section.tsx"]) {
      expect(read(`src/components/landing/sections/${f}`), f).toContain("border-t border-border/30");
    }
    expect(read("src/app/[lang]/page.tsx")).toContain("landing-audit");
    const css = read("src/app/globals.css");
    const audit = css.slice(css.indexOf(".landing-audit {"), css.indexOf(".wall-band::before {"));
    expect(audit).not.toMatch(/223 182 100|#DFB664/);
  });

  it("closes on the dark emerald-aurora closing portal with primary action and keeps the rest of the page still", () => {
    const closing = read("src/components/landing/sections/closing-section.tsx");
    expect(closing).toContain("audit-cta");
    expect(closing).toContain("audit-frame");
    expect(closing).toContain("bg-fuse-action");
    expect(read("src/components/landing/sections/verdict-board.tsx")).toContain("audit-frame");
    // Auto-moving content needs a pause control (WCAG 2.2.2), so the standards band does not move.
    expect(read("src/app/globals.css")).not.toMatch(/fuse-marquee/);
    expect(read("src/components/landing/standards-strip.tsx")).not.toMatch(/marquee|animate-/);
  });

  it("sets headings in the sans face matching the Synapse AI reference, with no all-caps or single-phrase colour accents", () => {
    const title = read("src/components/landing/landing-section.tsx");
    expect(title).toContain("font-sans");
    for (const f of SECTION_FILES) expect(read(f), f).not.toMatch(/\buppercase\b/);
    expect(read("src/components/landing/standards-strip.tsx")).not.toMatch(/\buppercase\b/);
  });

  it("page composition is thin and has no tells", () => {
    const page = read("src/app/[lang]/page.tsx");
    for (const s of ["<Reveal", "uppercase tracking-[", "fuse-horizon-glow", "isEn", "LandingCommandDock", "CountUp", "<GateLoop", "<ProductPreview", "<BookShelf", "<DeliverablesShowcase", "<OutputsStudio", "<ArchitectureStrip"])
      expect(page, s).not.toContain(s);
    expect(page.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).toEqual([]);
    expect(page.split("\n").length).toBeLessThan(140);
  });
});
