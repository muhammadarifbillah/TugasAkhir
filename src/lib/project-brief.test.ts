import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import { SITE_THEMES } from "./site-themes";
import { TEMPLATE_PAGE_IDS } from "./site-templates";
import { projectBrief, validateProjectChoices } from "./project-brief";

const glass = SITE_THEMES.find((t) => t.id === "glass")!;
const palette = glass.palettes[0];
const GLASS = { themeId: "glass", paletteId: palette.id };

describe("validateProjectChoices", () => {
  it("rejects a feature that is not in the category", () => {
    expect(validateProjectChoices("e-commerce", ["cart", "zzz"], null).ok).toBe(false);
  });

  it("accepts known features with a known theme and palette", () => {
    expect(validateProjectChoices("e-commerce", ["cart"], GLASS)).toEqual({ ok: true, features: ["cart"], theme: GLASS });
  });

  it("gives custom no features, but allows a theme", () => {
    expect(validateProjectChoices("custom", ["cart"], null).ok).toBe(false);
    expect(validateProjectChoices("custom", null, GLASS)).toEqual({ ok: true, features: null, theme: GLASS });
  });

  it("rejects an unknown theme or a palette from another theme", () => {
    expect(validateProjectChoices("saas", null, { themeId: "nope", paletteId: "x" }).ok).toBe(false);
    expect(validateProjectChoices("saas", null, { themeId: "glass", paletteId: "smooth-peach" }).ok).toBe(false);
  });

  it("treats missing choices as null", () => {
    expect(validateProjectChoices("saas", undefined, undefined)).toEqual({ ok: true, features: null, theme: null });
    expect(validateProjectChoices("saas", [], null)).toEqual({ ok: true, features: null, theme: null });
  });

  it("drops duplicates", () => {
    expect(validateProjectChoices("e-commerce", ["cart", "cart"], null)).toMatchObject({ ok: true, features: ["cart"] });
  });
});

describe("projectBrief", () => {
  const brief = projectBrief({ template: "e-commerce", features: ["cart", "checkout"], theme: GLASS }, en);

  it("names each chosen feature in English", () => {
    expect(brief).toContain(en.wizard.features.ecommerce.cart.name);
    expect(brief).toContain(en.wizard.features.ecommerce.checkout.name);
  });

  it("carries the theme name, radius and accent", () => {
    expect(brief).toContain(en.wizard.themes.glass.name);
    expect(brief).toContain(glass.tokens.radius);
    expect(brief).toContain(palette.accent);
  });

  it("lists the starting page ids of the site type", () => {
    for (const page of TEMPLATE_PAGE_IDS.ecommerce) expect(brief).toContain(page);
  });

  it("keeps the site type and starting pages when no feature was picked", () => {
    const bare = projectBrief({ template: "e-commerce", features: [], theme: null }, en);
    expect(bare).toContain("Site type: ecommerce.");
    for (const page of TEMPLATE_PAGE_IDS.ecommerce) expect(bare).toContain(page);
    expect(bare).not.toContain("Chosen features");
  });

  it("is empty without choices", () => {
    expect(projectBrief({ template: "custom", features: null, theme: null }, en)).toBe("");
    expect(projectBrief({ template: null, features: null, theme: null }, en)).toBe("");
  });

  it("ignores stored values that no longer exist", () => {
    expect(projectBrief({ template: "saas", features: ["zzz"], theme: { themeId: "x", paletteId: "y" } }, en)).not.toContain("zzz");
  });
});

describe("prompt call sites", () => {
  it.each([
    "src/app/api/projects/[id]/design/plan/route.ts",
    "src/app/api/projects/[id]/design/generate/route.ts",
    "src/lib/ai/auto-analysis.ts",
    "src/lib/ai/engine.ts",
  ])("%s calls projectBrief(", (file) => {
    expect(readFileSync(file, "utf8")).toContain("projectBrief(");
  });
});
