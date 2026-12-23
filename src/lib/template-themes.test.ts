import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FIXED_PAIRS, FONTS, STARS, THEMES, doc } from "../../scripts/templates-local/lib.mjs";
import { contrastRatio } from "./contrast";
import { SITE_TEMPLATES, type PhotoCategoryId } from "./site-templates";

const ROOT = process.cwd();
const CATS = Object.keys(SITE_TEMPLATES) as PhotoCategoryId[];
const slugs = CATS.flatMap((c) => SITE_TEMPLATES[c].map((t) => t.slug));
type Theme = {
  bg: string; surface: string; ink: string; muted: string; accent: string; accentInk: string; soft: string;
  up: string; down: string; navBg: string; navInk: string; code: string; heroInk: string; hero: { stops: string[] };
  heroBtn: string; heroBtnInk: string;
  radius: string; head: string; body: string; nav: string;
};
const theme = (slug: string): Theme => (THEMES as unknown as Record<string, Theme>)[slug];

// Linux (fontconfig) families that Playwright's Chromium finds on common distributions.
const LINUX = /DejaVu|Liberation|Carlito|Caladea|P052|URW|TeX Gyre|EB Garamond/;
const WINDOWS = /Arial|Georgia|Verdana|Trebuchet|Tahoma|Corbel|Candara|Cambria|Palatino|Bookman|Garamond|Constantia|Franklin|Rockwell|Consolas/;

/** Text/background pairs every template paints, as [label, text, background]. */
function pairs(t: Theme): [string, string, string][] {
  const list: [string, string, string][] = [
    ["ink/bg", t.ink, t.bg],
    ["ink/surface", t.ink, t.surface],
    ["ink/soft", t.ink, t.soft],
    ["muted/soft", t.muted, t.soft],
    ["heroBtnInk/heroBtn", t.heroBtnInk, t.heroBtn],
    ["muted/bg", t.muted, t.bg],
    ["muted/surface", t.muted, t.surface],
    ["accent/bg", t.accent, t.bg],
    ["accent/surface", t.accent, t.surface],
    ["accentInk/accent", t.accentInk, t.accent],
    ["up/surface", t.up, t.surface],
    ["down/surface", t.down, t.surface],
    ["navInk/navBg", t.navInk, t.navBg],
    ["code/codeBg", "#DCE9F4", t.code],
    ["codeComment/codeBg", "#7E95AE", t.code],
    ["codeKey/codeBg", "#9CC7EA", t.code],
    ["codeString/codeBg", "#F2C98B", t.code],
  ];
  for (const stop of t.hero.stops) list.push([`heroInk/${stop}`, t.heroInk, stop]);
  return list;
}

describe("example template themes (scripts/templates-local/lib.mjs)", () => {
  it("has one theme per template, each with its own accent and background", () => {
    expect(Object.keys(THEMES).sort()).toEqual([...slugs].sort());
    const accents = slugs.map((s) => theme(s).accent.toUpperCase());
    const bgs = slugs.map((s) => theme(s).bg.toUpperCase());
    expect(new Set(accents).size).toBe(24);
    expect(new Set(bgs).size).toBe(24);
  });

  it("keeps the mood background and ink of the first template per category", () => {
    const MOOD: Record<string, [string, string]> = {
      "pasar-padang": ["#F1F7EC", "#16301C"],
      "toko-bahari": ["#EEF5FA", "#0B2A40"],
      "akademi-curug": ["#FAFDFE", "#12313A"],
      "dasbor-senja": ["#FFF6EF", "#2A1A12"],
      "klinik-samudra": ["#EAF3F6", "#062636"],
      "studio-savana": ["#FBF2EC", "#2E140D"],
      "kabar-fajar": ["#F7F2FA", "#23133A"],
      "dok-salju": ["#FBFDFF", "#10233A"],
    };
    for (const c of CATS) {
      const slug = SITE_TEMPLATES[c][0].slug;
      expect([theme(slug).bg, theme(slug).ink], slug).toEqual(MOOD[slug]);
    }
  });

  it("no two templates of a category are twins: radius, heading font and header treatment all differ", () => {
    for (const c of CATS) {
      const ts = SITE_TEMPLATES[c].map((t) => theme(t.slug));
      for (const key of ["radius", "head", "nav"] as const) expect(new Set(ts.map((t) => t[key])).size, `${c} ${key}`).toBe(3);
    }
  });

  it("every text pair reaches a contrast of 4.5", () => {
    const bad: string[] = [];
    for (const s of slugs)
      for (const [label, fg, bg] of pairs(theme(s))) {
        const r = contrastRatio(fg, bg);
        if (r < 4.5) bad.push(`${s} ${label} ${r.toFixed(2)}`);
      }
    for (const [label, fg, bg] of FIXED_PAIRS) {
      const r = contrastRatio(fg, bg);
      if (r < 4.5) bad.push(`fixed ${label} ${r.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });

  it("the hero's primary button and the rating stars stand out (3:1) from what they sit on", () => {
    const bad: string[] = [];
    for (const s of slugs) {
      const t = theme(s);
      const ends = [t.hero.stops[0], t.hero.stops[t.hero.stops.length - 1]];
      for (const end of ends) {
        const r = contrastRatio(t.heroBtn, end);
        if (r < 3) bad.push(`${s} heroBtn/${end} ${r.toFixed(2)}`);
      }
      for (const [label, bg] of [["surface", t.surface], ["bg", t.bg]]) {
        const r = contrastRatio(STARS, bg);
        if (r < 3) bad.push(`${s} stars/${label} ${r.toFixed(2)}`);
      }
    }
    expect(bad).toEqual([]);
    const html = doc({ title: "x", slug: "pasar-padang", body: "" });
    expect(html).toContain(".hero .btn:not(.ghost){background:var(--hero-btn);color:var(--hero-btn-ink);border-color:var(--hero-btn)}");
    expect(html).toContain(`--hero-btn:${theme("pasar-padang").heroBtn}`);
    // A card inside the hero (clinic search form) paints its own surface, so its button keeps the accent fill.
    expect(html).toContain(".hero .card .btn:not(.ghost){background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}");
    expect(html).toContain(`.stars{color:${STARS}`);
  });

  it("font stacks run on Windows and Linux, never start with Segoe UI and end in a generic family", () => {
    for (const [key, stack] of Object.entries(FONTS)) {
      expect(stack, key).not.toMatch(/Segoe/);
      expect(stack, key).toMatch(WINDOWS);
      expect(stack, key).toMatch(LINUX);
      expect(stack, key).toMatch(/(sans-serif|serif|monospace)$/);
    }
    for (const s of slugs) {
      expect(FONTS, s).toHaveProperty(theme(s).head);
      expect(FONTS, s).toHaveProperty(theme(s).body);
    }
  });

  it("every generated page is self-contained: no external URL, web font or @import", async () => {
    for (const c of CATS) {
      const { build } = await import(`../../scripts/templates-local/kategori/${c}.mjs`);
      for (const t of SITE_TEMPLATES[c]) {
        const pages = build({ category: c, slug: t.slug, brand: t.name, tagline: "Contoh" });
        for (const p of t.pages) {
          const html = doc({ title: t.name, slug: t.slug, body: pages[p.id] });
          const where = `${t.slug}/${p.id}`;
          expect(html, where).not.toMatch(/(src|href)="https?:|url\(|@import|@font-face/);
          expect(html, where).not.toMatch(/Segoe/);
          expect(html, where).not.toMatch(/font-family:Georgia/);
        }
      }
    }
  });

  it("npm run templates:build generates then captures, preferring Playwright's Chromium over Edge", () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
    expect(pkg.scripts["templates:build"]).toMatch(/generate\.mjs.*&&.*capture\.py/);
    // Linux and macOS often ship only python3.
    expect(pkg.scripts["templates:build"]).toContain("process.platform==='win32'?'python':'python3'");
    const py = readFileSync(join(ROOT, "scripts/templates-local/capture.py"), "utf8");
    const own = py.indexOf("p.chromium.launch()");
    const edge = py.indexOf('channel="msedge"');
    expect(own).toBeGreaterThan(-1);
    expect(edge).toBeGreaterThan(own);
  });
});
