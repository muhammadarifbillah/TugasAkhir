import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { contrastRatio } from "./contrast";
import { LAYOUT_IDS } from "./layout-styles";
import { SITE_CATEGORIES } from "./site-categories";
import { SITE_THEMES, THEME_GROUPS, findTheme, recommendedThemes, themeForType, type PaletteDef } from "./site-themes";

type Tree = { [key: string]: Tree | string };
const DICTS = { en, id } as unknown as Record<string, { wizard?: Tree; dashboard: Record<string, string> }>;
const at = (tree: Tree | undefined, path: string): unknown =>
  path.split(".").reduce<unknown>((node, key) => (node && typeof node === "object" ? (node as Tree)[key] : undefined), tree);
const HEX = /^#[0-9A-F]{6}$/i;
const theme = (themeId: string) => SITE_THEMES.find((t) => t.id === themeId)!;

describe("site themes", () => {
  it("17 themes in four groups, three palettes each, globally unique palette ids", () => {
    expect(SITE_THEMES.map((t) => t.id)).toEqual([
      "glass", "smooth", "minimal", "neumorphic", "aurora",
      "corporate", "editorial", "swiss", "academic",
      "brutalist", "clay", "memphis", "organic", "riso",
      "terminal", "neon", "luxury",
    ]);
    expect(THEME_GROUPS).toEqual(["modern", "professional", "expressive", "dark"]);
    const count = (g: string) => SITE_THEMES.filter((t) => t.group === g).length;
    expect(THEME_GROUPS.map(count)).toEqual([5, 4, 5, 3]);
    // Grouped in catalogue order, so the picker's "All" lists one group after another.
    expect(SITE_THEMES.map((t) => THEME_GROUPS.indexOf(t.group))).toEqual([...SITE_THEMES.map((t) => THEME_GROUPS.indexOf(t.group))].sort());
    const ids = SITE_THEMES.flatMap((t) => t.palettes.map((p) => p.id));
    expect(ids).toHaveLength(51);
    expect(new Set(ids).size).toBe(51);
    for (const t of SITE_THEMES) {
      expect(t.palettes).toHaveLength(3);
      for (const k of ["radius", "shadow", "border", "blur", "font", "texture", "motion"] as const)
        expect(t.tokens[k].trim(), `${t.id}.${k}`).not.toBe("");
      for (const p of t.palettes) expect(p.id.startsWith(`${t.id}-`), p.id).toBe(true);
    }
  });

  it("saved projects keep resolving: the original themes and palettes are unchanged", () => {
    const old: [string, string, Record<string, string>][] = [
      ["glass", "glass-ocean", { bg: "#0B1E2D", accent: "#5CC8E8" }],
      ["glass", "glass-dusk", { bg: "#1C1630", accent: "#F2A65A" }],
      ["smooth", "smooth-peach", { bg: "#FFF6F0", accent: "#C2410C" }],
      ["smooth", "smooth-sage", { bg: "#F2F6F1", accent: "#2F6B4F" }],
      ["minimal", "minimal-paper", { bg: "#FAFAFA", accent: "#1F4FD8" }],
      ["minimal", "minimal-ink", { bg: "#121212", accent: "#E8E8E8" }],
      ["retro-pixel", "retro-pixel-arcade", { bg: "#1A1033", accent: "#FFD23F" }],
      ["retro-pixel", "retro-pixel-meadow", { bg: "#E0F0C8", accent: "#306230" }],
    ];
    for (const [t, p, colours] of old) {
      const hit = findTheme(t, p);
      expect(hit, p).not.toBeNull();
      expect(hit!.palette, p).toMatchObject(colours);
    }
    expect(theme("glass").tokens).toMatchObject({ radius: "16px", blur: "12px", texture: "frosted" });
    expect(findTheme("retro-pixel", "retro-pixel-arcade")!.theme.tokens).toMatchObject({
      radius: "0",
      border: "2px solid currentColor",
      motion: "160ms steps(4)",
    });
  });

  it("theme tokens carry the look: glass blurs, minimal is flat, riso is square, hard-shadowed and halftone", () => {
    const tok = (themeId: string) => theme(themeId).tokens;
    expect(tok("glass").blur).not.toBe("0");
    expect(tok("minimal").shadow).toBe("none");
    expect(tok("riso").radius).toBe("0");
    expect(tok("riso").shadow).toBe("6px 6px 0 rgba(0, 0, 0, 0.9)");
    expect(tok("riso").border).toBe("2px solid currentColor");
    expect(tok("riso").texture).toBe("halftone");
    expect(tok("terminal").font).toContain("monospace");
    for (const serif of ["editorial", "academic", "luxury"]) expect(tok(serif).font, serif).toMatch(/serif$/);
    expect(tok("editorial").font).not.toBe(tok("academic").font);
    // Neumorphic: one shadow pair, dark down-right and light up-left.
    expect(tok("neumorphic").shadow).toMatch(/^\d+px \d+px .+, -\d+px -\d+px /);
    expect(tok("aurora").texture).toBe("aurora");
    expect(parseInt(tok("smooth").radius)).toBeGreaterThan(parseInt(tok("minimal").radius));
    expect(parseInt(tok("organic").radius)).toBeGreaterThan(parseInt(tok("corporate").radius));
  });

  it("themes differ by form, not only colour: radius + border + shadow + font + texture is unique per theme", () => {
    const combos = SITE_THEMES.map((t) => [t.tokens.radius, t.tokens.border, t.tokens.shadow, t.tokens.font, t.tokens.texture].join(" | "));
    expect(new Set(combos).size).toBe(SITE_THEMES.length);
  });

  it("every palette is hex and readable: ink and muted on bg and surface, accentInk on accent, all >= 4.5", () => {
    for (const t of SITE_THEMES)
      for (const p of t.palettes) {
        for (const k of ["bg", "surface", "ink", "muted", "accent", "accentInk"] as const) expect(p[k], `${p.id}.${k}`).toMatch(HEX);
        for (const [fg, bg] of [["ink", "bg"], ["ink", "surface"], ["muted", "bg"], ["muted", "surface"], ["accentInk", "accent"]] as const)
          expect(contrastRatio(p[fg], p[bg]), `${p.id} ${fg}/${bg}`).toBeGreaterThanOrEqual(4.5);
      }
  });

  it("control borders reach 3:1 against bg and surface of every palette (WCAG 1.4.11); only the original themes may use a note instead", () => {
    const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const over = (fg: number[], a: number, bg: string) =>
      `#${fg.map((v, i) => Math.round(v * a + rgb(bg)[i] * (1 - a)).toString(16).padStart(2, "0")).join("")}`;
    /** The border colour drawn over `bg`, or null for no border. */
    const borderOver = (border: string, p: PaletteDef, bg: string): string | null => {
      if (border === "none") return null;
      const rgba = border.match(/rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/);
      if (rgba) return over(rgba.slice(1, 4).map(Number), Number(rgba[4]), bg);
      const mix = border.match(/color-mix\(in srgb, currentColor (\d+)%, transparent\)/);
      if (mix) return over(rgb(p.ink), Number(mix[1]) / 100, bg);
      if (border.endsWith("currentColor")) return p.ink;
      if (border.endsWith("var(--accent)")) return p.accent;
      throw new Error(`unparsed border ${border}`);
    };
    const original = ["glass", "smooth", "minimal"];
    for (const t of SITE_THEMES) {
      const weak = t.palettes.filter((p) =>
        [p.bg, p.surface].some((bg) => {
          const c = borderOver(t.tokens.border, p, bg);
          return !c || contrastRatio(c, bg) < 3;
        }),
      );
      if (weak.length === 0) continue;
      expect(original, `${t.id}: ${weak.map((p) => p.id).join(", ")}`).toContain(t.id);
      expect(t.note, t.id).toContain("WCAG 1.4.11");
    }
    // The new themes need no exception, aurora on its light palettes included.
    expect(theme("aurora").tokens.border).toContain("currentColor");
    expect(theme("neumorphic").note).toContain("1.4.11");
  });

  it("suggests display faces for headings only; body text stays in the system stack", () => {
    const DISPLAY = ["Orbitron", "Playfair Display", "Cormorant Garamond", "Space Grotesk", "Quicksand"];
    const suggested = SITE_THEMES.filter((t) => t.googleFont);
    expect(suggested.map((t) => t.googleFont!.family).sort()).toEqual(
      ["Cormorant Garamond", "Inter", "JetBrains Mono", "Nunito", "Orbitron", "Playfair Display", "Poppins", "Quicksand", "Source Serif 4", "Space Grotesk"],
    );
    for (const t of suggested)
      expect(t.googleFont!.role, t.id).toBe(DISPLAY.includes(t.googleFont!.family) ? "headings" : "headings and body");
  });

  it("the dark & technical group is dark in every palette", () => {
    for (const t of SITE_THEMES.filter((x) => x.group === "dark"))
      for (const p of t.palettes) expect(contrastRatio(p.bg, "#000000"), p.id).toBeLessThan(1.5);
  });

  it("every theme suits at least one type and every type gets 2 to 4 recommended themes", () => {
    const known = new Set(SITE_CATEGORIES.map((c) => c.id));
    for (const t of SITE_THEMES) {
      expect(t.recommendedFor.length, t.id).toBeGreaterThanOrEqual(1);
      for (const c of t.recommendedFor) expect(known.has(c), `${t.id}: ${c}`).toBe(true);
      expect(new Set(t.recommendedFor).size, t.id).toBe(t.recommendedFor.length);
    }
    for (const c of SITE_CATEGORIES) {
      const n = recommendedThemes(c.id).length;
      expect(n, c.id).toBeGreaterThanOrEqual(2);
      expect(n, c.id).toBeLessThanOrEqual(4);
    }
    expect(recommendedThemes("api")).toContain("terminal");
    expect(recommendedThemes("docs")).toContain("terminal");
    expect(recommendedThemes(null)).toEqual([]);
  });

  it("themeForType preselects the first recommended theme with its first palette, Glass for Custom", () => {
    for (const c of SITE_CATEGORIES) {
      const first = theme(recommendedThemes(c.id)[0]);
      expect(themeForType(c.id), c.id).toEqual({ themeId: first.id, paletteId: first.palettes[0].id });
    }
    expect(themeForType("api").themeId).toBe("terminal");
    expect(themeForType(null)).toEqual({ themeId: "glass", paletteId: "glass-ocean" });
  });

  it("findTheme resolves a theme and one of its own palettes, else null", () => {
    const hit = findTheme("glass", "glass-ocean");
    expect(hit?.theme.id).toBe("glass");
    expect(hit?.palette.id).toBe("glass-ocean");
    expect(findTheme("glass", "smooth-peach")).toBeNull();
    expect(findTheme("zzz", "glass-ocean")).toBeNull();
    expect(findTheme("glass", "zzz")).toBeNull();
  });

  it("every theme, palette and group is named in both dictionaries", () => {
    for (const [lang, d] of Object.entries(DICTS)) {
      for (const g of ["recommended", "all", ...THEME_GROUPS]) {
        const v = at(d.wizard, `themeGroups.${g}`);
        expect(typeof v === "string" && v.trim(), `${lang}:themeGroups.${g}`).toBeTruthy();
      }
      for (const t of SITE_THEMES) {
        for (const k of ["name", "desc"]) {
          const v = at(d.wizard, `themes.${t.id}.${k}`);
          expect(typeof v, `${lang}:${t.id}.${k}`).toBe("string");
          expect((v as string).trim(), `${lang}:${t.id}.${k}`).not.toBe("");
        }
        const desc = at(d.wizard, `themes.${t.id}.desc`) as string;
        expect(desc.length, `${lang}:${t.id}.desc`).toBeLessThanOrEqual(160);
        expect(desc.endsWith("."), `${lang}:${t.id}.desc`).toBe(true);
        // Card text: short enough for two lines on a ~150px card at 1280px; the full desc shows beside the preview.
        const short = at(d.wizard, `themes.${t.id}.short`) as string;
        expect(typeof short, `${lang}:${t.id}.short`).toBe("string");
        expect(short.length, `${lang}:${t.id}.short`).toBeLessThanOrEqual(48);
        expect(short.endsWith("."), `${lang}:${t.id}.short`).toBe(true);
        for (const p of t.palettes) {
          const v = at(d.wizard, `palettes.${p.id}`);
          expect(typeof v, `${lang}:${p.id}`).toBe("string");
          expect((v as string).trim(), `${lang}:${p.id}`).not.toBe("");
        }
      }
    }
  });

  it("no theme name collides with a layout style, a site type or a theme group in the same step", () => {
    expect(en.wizard.themes.editorial.name).toBe("Magazine");
    expect(id.wizard.themes.editorial.name).toBe("Majalah");
    for (const [lang, d] of Object.entries(DICTS)) {
      const norm = (s: string) => s.trim().toLowerCase();
      const names = SITE_THEMES.map((t) => norm(at(d.wizard, `themes.${t.id}.name`) as string));
      expect(new Set(names).size, lang).toBe(SITE_THEMES.length);
      const taken = new Set([
        ...LAYOUT_IDS.map((l) => norm(at(d.wizard, `layouts.${l}.name`) as string)),
        ...Object.entries(d.dashboard).filter(([k]) => /^template[A-Z]\w*$/.test(k) && !/(Desc|Req|Card)$/.test(k)).map(([, v]) => norm(v)),
        ...["recommended", "all", ...THEME_GROUPS].map((g) => norm(at(d.wizard, `themeGroups.${g}`) as string)),
      ]);
      for (const n of names) expect(taken.has(n), `${lang}: ${n}`).toBe(false);
    }
  });
});
