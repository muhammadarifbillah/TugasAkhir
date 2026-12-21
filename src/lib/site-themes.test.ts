import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { contrastRatio } from "./contrast";
import { SITE_THEMES, findTheme } from "./site-themes";

type Tree = { [key: string]: Tree | string };
const DICTS = { en, id } as unknown as Record<string, { wizard?: Tree }>;
const at = (tree: Tree | undefined, path: string): unknown =>
  path.split(".").reduce<unknown>((node, key) => (node && typeof node === "object" ? (node as Tree)[key] : undefined), tree);
const HEX = /^#[0-9A-F]{6}$/i;

describe("site themes", () => {
  it("four themes with fixed ids, two palettes each, globally unique palette ids", () => {
    expect(SITE_THEMES.map((t) => t.id)).toEqual(["glass", "smooth", "minimal", "retro-pixel"]);
    const ids = SITE_THEMES.flatMap((t) => t.palettes.map((p) => p.id));
    expect(ids).toHaveLength(8);
    expect(new Set(ids).size).toBe(8);
    for (const t of SITE_THEMES) {
      expect(t.palettes).toHaveLength(2);
      for (const k of ["radius", "shadow", "border", "blur", "font", "texture", "motion"] as const)
        expect(t.tokens[k].trim(), `${t.id}.${k}`).not.toBe("");
      for (const p of t.palettes) expect(p.id.startsWith(`${t.id}-`), p.id).toBe(true);
    }
  });

  it("theme tokens carry the look: glass blurs, minimal is flat, retro-pixel is square, stepped and monospace", () => {
    const tok = (id: string) => SITE_THEMES.find((t) => t.id === id)!.tokens;
    expect(tok("glass").blur).not.toBe("0");
    expect(tok("minimal").shadow).toBe("none");
    expect(tok("retro-pixel").radius).toBe("0");
    expect(tok("retro-pixel").motion).toContain("steps(");
    expect(tok("retro-pixel").font).toContain("monospace");
    expect(parseInt(tok("smooth").radius)).toBeGreaterThan(parseInt(tok("minimal").radius));
  });

  it("every palette is hex and readable: ink/bg, ink/surface and accentInk/accent ≥ 4.5", () => {
    for (const t of SITE_THEMES)
      for (const p of t.palettes) {
        for (const k of ["bg", "surface", "ink", "muted", "accent", "accentInk"] as const) expect(p[k], `${p.id}.${k}`).toMatch(HEX);
        expect(contrastRatio(p.ink, p.bg), `${p.id} ink/bg`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(p.ink, p.surface), `${p.id} ink/surface`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(p.accentInk, p.accent), `${p.id} accentInk/accent`).toBeGreaterThanOrEqual(4.5);
      }
  });

  it("findTheme resolves a theme and one of its own palettes, else null", () => {
    const hit = findTheme("glass", "glass-ocean");
    expect(hit?.theme.id).toBe("glass");
    expect(hit?.palette.id).toBe("glass-ocean");
    expect(findTheme("glass", "smooth-peach")).toBeNull();
    expect(findTheme("zzz", "glass-ocean")).toBeNull();
    expect(findTheme("glass", "zzz")).toBeNull();
  });

  it("every theme and palette is named in both dictionaries", () => {
    for (const [lang, d] of Object.entries(DICTS))
      for (const t of SITE_THEMES) {
        for (const k of ["name", "desc"]) {
          const v = at(d.wizard, `themes.${t.id}.${k}`);
          expect(typeof v, `${lang}:${t.id}.${k}`).toBe("string");
          expect((v as string).trim(), `${lang}:${t.id}.${k}`).not.toBe("");
        }
        const desc = at(d.wizard, `themes.${t.id}.desc`) as string;
        expect(desc.length, `${lang}:${t.id}.desc`).toBeLessThanOrEqual(160);
        expect(desc.endsWith("."), `${lang}:${t.id}.desc`).toBe(true);
        for (const p of t.palettes) {
          const v = at(d.wizard, `palettes.${p.id}`);
          expect(typeof v, `${lang}:${p.id}`).toBe("string");
          expect((v as string).trim(), `${lang}:${p.id}`).not.toBe("");
        }
      }
  });
});
