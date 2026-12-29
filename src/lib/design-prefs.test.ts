import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import type { Dictionary } from "@/lib/i18n";
import { contrastRatio } from "./contrast";
import { defaultDesignPrefs, designBrief, normalizeNavigation, parseDesignPrefs, parseReferenceLines } from "./design-prefs";
import { SITE_THEMES } from "./site-themes";

const dict = en as unknown as Dictionary;

describe("design-prefs", () => {
  it("derives smart defaults from category, theme and targets", () => {
    expect(defaultDesignPrefs("saas", null, ["web"]).navigation).toBe("sidebar");
    expect(defaultDesignPrefs("lms", null, ["web"]).density).toBe("compact");
    expect(defaultDesignPrefs("docs", null, ["web"]).imagery).toBe("minimal");
    expect(defaultDesignPrefs("ecommerce", null, ["web", "mobile"]).navigation).toBe("bottomNav");
    expect(defaultDesignPrefs("portfolio", null, ["web"]).imagery).toBe("photo");
    expect(defaultDesignPrefs("api", null, ["web"]).imagery).toBe("minimal");
    expect(defaultDesignPrefs("saas", null, ["mobile"]).navigation).toBe("bottomNav");
    expect(defaultDesignPrefs("saas", { themeId: "neon", paletteId: "neon-cyber" }, ["web"]).colorMode).toBe("dark");
    expect(defaultDesignPrefs("company", null, ["web"]).colorMode).toBe("light");
    expect(defaultDesignPrefs("company", null, ["web"]).motionLevel).toBe("subtle");
    expect(defaultDesignPrefs("company", null, ["web"]).brand.logo).toBe("text");
  });

  it("assumes a web-only site and picks imagery per site type", () => {
    expect(defaultDesignPrefs("ecommerce", null).navigation).toBe("topbar");
    expect(defaultDesignPrefs("docs", null).imagery).toBe("minimal");
    expect(defaultDesignPrefs("saas", null).imagery).toBe("illustration");
    expect(defaultDesignPrefs("api", null).imagery).toBe("minimal");
    expect(defaultDesignPrefs("portfolio", null).imagery).toBe("photo");
    expect(defaultDesignPrefs("company", null).imagery).toBe("illustration");
    expect(defaultDesignPrefs(null, null).imagery).toBe("illustration");
  });

  it("starts in the mode of the chosen palette's background, whatever the theme group", () => {
    const mode = (themeId: string, paletteId: string) => defaultDesignPrefs("company", { themeId, paletteId }).colorMode;
    for (const theme of SITE_THEMES)
      for (const { id, bg } of theme.palettes) {
        const expected = contrastRatio(bg, "#FFFFFF") > contrastRatio(bg, "#000000") ? "dark" : "light";
        expect(mode(theme.id, id), id).toBe(expected);
      }
    for (const id of ["glass-ocean", "glass-dusk", "glass-midnight"]) expect(mode("glass", id), id).toBe("dark");
    expect(mode("smooth", "smooth-peach")).toBe("light");
    expect(mode("gone", "gone")).toBe("light");
  });

  it("normalizes bottomNav without mobile target", () => {
    expect(normalizeNavigation("bottomNav", ["web"])).toBe("hamburger");
    expect(normalizeNavigation("bottomNav", ["mobile"])).toBe("bottomNav");
  });

  it("parses and rejects invalid values", () => {
    expect(parseDesignPrefs(null)).toBeNull();
    const def = parseDesignPrefs(defaultDesignPrefs("company", null, ["web"]));
    expect(def?.brand.logo).toBe("text");
    expect(() => parseDesignPrefs({ ...defaultDesignPrefs("company", null, ["web"]), colorMode: "blue" })).toThrow();
    expect(() => parseDesignPrefs({ ...defaultDesignPrefs("company", null, ["web"]), brand: { name: "x".repeat(61), tagline: "", logo: "text" } })).toThrow();
    expect(() => parseDesignPrefs({ ...defaultDesignPrefs("company", null, ["web"]), brand: { name: "", tagline: "x".repeat(121), logo: "text" } })).toThrow();
    expect(() => parseDesignPrefs({ ...defaultDesignPrefs("company", null, ["web"]), content: { source: "aiSample", references: ["http://example.com"] } })).toThrow();
  });

  it("keeps up to three valid https references while typing", () => {
    expect(parseReferenceLines("https://a.com\nhttps://b.com\nhttps://c.com\nhttps://d.com")).toEqual([
      "https://a.com",
      "https://b.com",
      "https://c.com",
    ]);
    expect(parseReferenceLines("https://a.com\nhttps://")).toEqual(["https://a.com"]);
    expect(parseReferenceLines("http://a.com https://b.com https://b.com")).toEqual(["https://b.com"]);
    expect(parseReferenceLines(`https://a.com/${"x".repeat(200)}`)).toEqual([]);
  });

  it("builds a localized English brief with dark/light palette instructions", () => {
    expect(designBrief(null, dict)).toBe("");
    const p = { ...defaultDesignPrefs("company", null, ["web"]), colorMode: "dark" as const };
    const darkOnLight = designBrief(p, dict, { themeId: "smooth", paletteId: "smooth-peach" });
    expect(darkOnLight).toContain("Derive a dark variant of the palette keeping text contrast ≥ 4.5:1 and accent ≥ 3:1");
    const lightOnDark = designBrief({ ...p, colorMode: "light" }, dict, { themeId: "neon", paletteId: "neon-cyber" });
    expect(lightOnDark).toContain("Derive a light variant of the palette keeping text contrast ≥ 4.5:1 and accent ≥ 3:1");
    const system = designBrief({ ...p, colorMode: "system" }, dict);
    expect(system).toContain("prefers-color-scheme");
    expect(darkOnLight).toContain("prefers-reduced-motion");
  });
});
