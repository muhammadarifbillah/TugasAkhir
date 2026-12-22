import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import { contrastRatio } from "./contrast";
import { SITE_CATEGORIES } from "./site-categories";
import { featureIdsFor } from "./site-features";
import { LAYOUT_IDS } from "./layout-styles";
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

  it("keeps a known layout style inside the theme and rejects an unknown one", () => {
    expect(validateProjectChoices("saas", null, { ...GLASS, layoutId: "focused" })).toEqual({
      ok: true,
      features: null,
      theme: { ...GLASS, layoutId: "focused" },
    });
    expect(validateProjectChoices("saas", null, { ...GLASS, layoutId: "bento" })).toEqual({ ok: false, error: "Unknown layout style." });
    expect(validateProjectChoices("saas", null, { ...GLASS, layoutId: 3 }).ok).toBe(false);
    // Saved without a layout style: nothing is added.
    expect(validateProjectChoices("saas", null, GLASS)).toEqual({ ok: true, features: null, theme: GLASS });
  });

  it("drops duplicates", () => {
    expect(validateProjectChoices("e-commerce", ["cart", "cart"], null)).toMatchObject({ ok: true, features: ["cart"] });
  });

  it("accepts shared common.* features for every type but custom, and AI features of the type", () => {
    expect(validateProjectChoices("e-commerce", ["cart", "common.whatsapp", "aiRecommendations"], null)).toMatchObject({
      ok: true,
      features: ["cart", "common.whatsapp", "aiRecommendations"],
    });
    expect(validateProjectChoices("custom", ["common.whatsapp"], null).ok).toBe(false);
    // Company already has its own contact form, so the shared one is not offered there.
    expect(validateProjectChoices("company", ["common.contactForm"], null).ok).toBe(false);
    expect(validateProjectChoices("e-commerce", ["common.nope"], null).ok).toBe(false);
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

  it("groups the chosen features and marks AI and own-account ones", () => {
    const b = projectBrief(
      { template: "e-commerce", features: ["cart", "shipping", "aiRecommendations", "common.whatsapp", "common.aiChatbot"], theme: null },
      en,
    );
    const f = en.wizard.features;
    expect(b).toContain(`- Core: ${f.ecommerce.cart.name}.`);
    expect(b).toContain(`- Additional: ${f.ecommerce.shipping.name} [owner's own account].`);
    expect(b).toContain(`- AI: ${f.ecommerce.aiRecommendations.name}.`);
    expect(b).toContain(`- Common: ${f.common.whatsapp.name} [owner's own account], ${f.common.aiChatbot.name} [AI].`);
    expect(b.indexOf("- Core:")).toBeLessThan(b.indexOf("- Additional:"));
    expect(b.indexOf("- Additional:")).toBeLessThan(b.indexOf("- AI:"));
    expect(b.indexOf("- AI:")).toBeLessThan(b.indexOf("- Common:"));
  });

  it("adds the AI security notes only when an AI feature was chosen", () => {
    const withAi = projectBrief({ template: "e-commerce", features: ["cart", "common.aiSummary"], theme: null }, en);
    expect(withAi).toContain("AI security");
    for (const s of ["untrusted", "secrets", "rate limit", "human"]) expect(withAi, s).toContain(s);
    expect(projectBrief({ template: "e-commerce", features: ["cart", "common.whatsapp"], theme: null }, en)).not.toContain("AI security");
  });

  it("carries the people-related AI limits of clinic, jobs, school, nonprofit and marketplace", () => {
    const b = (template: string, features: string[]) => projectBrief({ template, features, theme: null }, en);
    expect(b("clinic", ["aiBookingAssistant"])).toMatch(/no diagnosis or treatment advice/);
    expect(b("clinic", ["aiBookingAssistant"])).toMatch(/Patient-facing AI handles scheduling and general information only/);
    // The limit also holds when the only AI feature is a shared one.
    expect(b("clinic", ["common.aiChatbot"])).toMatch(/no diagnosis or treatment advice/);
    expect(b("clinic", ["schedule"])).not.toMatch(/diagnosis/);
    expect(b("jobs", ["aiCandidateMatch"])).toMatch(/never reject/);
    expect(b("school", ["aiAdmissionsHelper"])).toMatch(/no automated decisions about people/);
    expect(b("nonprofit", ["aiDonorThanks"])).toMatch(/no automated decisions about people/);
    expect(b("marketplace", ["aiFraudFlags"])).toMatch(/only flag/);
  });

  it("lists the distinct checks of the chosen features once each, by stage, with their NIST/ISO codes", () => {
    const b = projectBrief({ template: "e-commerce", features: ["cart", "checkout", "common.aiSummary"], theme: null }, en);
    const items = en.categories.items.ecommerce.checks;
    expect(b).toContain("Security checks to cover");
    expect(b.split(`${items.clientPrice} (PW.5.1, A.8.28)`)).toHaveLength(2);
    expect(b).toContain(`${items.checkoutCsrf} (RV.1.2, A.8.29)`);
    expect(b).toContain(`${en.wizard.commonChecks.promptInjection} (RV.1.2, A.8.29)`);
    expect(b).toContain(`${en.wizard.commonChecks.llmOutputHandling} (PW.5.1, A.8.28)`);
    const order = ["- Analysis:", "- Development:", "- Testing:"].map((s) => b.indexOf(s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
  });

  it("keeps the type's own three checks when no feature is ticked", () => {
    const b = projectBrief({ template: "e-commerce", features: [], theme: null }, en);
    for (const text of Object.values(en.categories.items.ecommerce.checks)) expect(b).toContain(text);
  });

  it("keeps saved picks that the picker now hides for the type", () => {
    // common.aiChatbot is no longer offered to clinics, but a stored pick must not vanish from the brief.
    const b = projectBrief({ template: "clinic", features: ["common.aiChatbot"], theme: null }, en);
    expect(b).toContain(en.wizard.features.common.aiChatbot.name);
  });

  // Caps raised from 3000/3500: features alone were 2783 before layout styles; the per-page layout line
  // with every fixed group marked, the summary pattern and the precedence rule add up to ~430 (clinic, auto).
  // Now 3127 without and 3591 with a theme.
  it("stays compact with every feature of the largest type selected", () => {
    for (const c of SITE_CATEGORIES) {
      const all = [...featureIdsFor(c.id)];
      const b = projectBrief({ template: c.templates[0], features: all, theme: null }, en);
      expect(b.length, c.id).toBeLessThan(3300);
    }
  });

  it("stays compact with any theme and layout style added", () => {
    for (const c of SITE_CATEGORIES) {
      const all = [...featureIdsFor(c.id)];
      for (const t of SITE_THEMES)
        for (const p of t.palettes)
          for (const layoutId of LAYOUT_IDS) {
            const b = projectBrief({ template: c.templates[0], features: all, theme: { themeId: t.id, paletteId: p.id, layoutId } }, en);
            // 4000: theme notes (control borders, aurora readability, type style), web-font role and the link rule; longest 3913 (clinic, memphis-pop).
            expect(b.length, `${c.id} ${p.id} ${layoutId}`).toBeLessThan(4000);
          }
    }
  });

  const PRECEDENCE =
    "Layout precedence: the user's own described look wins over the layout style; fixed patterns always apply, and a described look may restyle a fixed page but never removes its purpose.";

  it("passes theme notes, a verified web-font suggestion and accent-based tokens as concrete values", () => {
    const neu = SITE_THEMES.find((t) => t.id === "neumorphic")!;
    const b = projectBrief({ template: "saas", features: [], theme: { themeId: "neumorphic", paletteId: neu.palettes[0].id } }, en);
    expect(b).toContain(neu.note!);
    expect(b).toContain("WCAG 1.4.11");
    const mag = projectBrief({ template: "news", features: [], theme: { themeId: "editorial", paletteId: "editorial-newsprint" } }, en);
    expect(mag).toContain("Visual theme: Magazine,");
    expect(mag).toContain("(optional web font from Google Fonts: Playfair Display, for headings only; body text stays in the stack above)");
    expect(mag).toContain("Magazine: large serif headings");
    const swiss = projectBrief({ template: "company", features: [], theme: { themeId: "swiss", paletteId: "swiss-red" } }, en);
    expect(swiss).toContain("(optional web font from Google Fonts: Inter, for headings and body)");
    expect(swiss).toContain("Swiss: bold sans-serif headings");
    const term = projectBrief({ template: "rest-api", features: [], theme: { themeId: "terminal", paletteId: "terminal-green" } }, en);
    expect(term).toMatch(/scan-line texture on the page background only, never behind body text or code/);
    const neon = SITE_THEMES.find((t) => t.id === "neon")!;
    const nb = projectBrief({ template: "event", features: [], theme: { themeId: "neon", paletteId: neon.palettes[1].id } }, en);
    expect(nb).not.toContain("var(--accent)");
    expect(nb).toContain(`shadow ${neon.tokens.shadow.replaceAll("var(--accent)", neon.palettes[1].accent)};`);
    // Themes without a suggestion get none.
    expect(projectBrief({ template: "saas", features: [], theme: GLASS }, en)).not.toContain("Google Fonts");
  });

  it("tells the AI to use ink, underlined, for links whenever the accent is under 4.5:1 on bg or surface", () => {
    const RULE = "Links: the accent is under 4.5:1 on the background or surface, so link text uses the text colour with an underline; keep the accent for buttons and decoration.";
    let weak = 0;
    for (const t of SITE_THEMES)
      for (const p of t.palettes) {
        const low = contrastRatio(p.accent, p.bg) < 4.5 || contrastRatio(p.accent, p.surface) < 4.5;
        if (low) weak++;
        const b = projectBrief({ template: "blog", features: [], theme: { themeId: t.id, paletteId: p.id } }, en);
        expect(b.includes(RULE), p.id).toBe(low);
      }
    expect(weak).toBeGreaterThan(0);
  });

  it("gives the layout pattern per starting page, grouped by role, every fixed group marked, plus the precedence rule", () => {
    const p = en.wizard.layoutPatterns;
    const b = projectBrief({ template: "e-commerce", features: [], theme: { ...GLASS, layoutId: "visual" } }, en);
    expect(b).toContain(
      `Pages (layout style visual): home: ${p.visual.home}; catalog: ${p.visual.list}; product: ${p.visual.detail}; checkout, login: ${p.fixed.form} (fixed); cart: ${p.fixed.summary} (fixed); account: ${p.fixed.dashboard} (fixed).`,
    );
    expect(b).toContain(PRECEDENCE);
    const news = projectBrief({ template: "news", features: [], theme: { ...GLASS, layoutId: "focused" } }, en);
    expect(news).toContain(`category, search: ${p.focused.list};`);
    expect(news).toContain(`article: ${p.fixed.longform} (fixed).`);
  });

  it("under auto, or for projects saved without a layout style, names roles (not patterns) and fixed rules and lets the AI pick", () => {
    const auto = projectBrief({ template: "e-commerce", features: [], theme: { ...GLASS, layoutId: "auto" } }, en);
    expect(auto).toContain(
      "Pages (layout style auto: you pick the patterns; home/list/detail are page roles, not patterns): home: home role; catalog: list role; product: detail role;",
    );
    expect(auto).toContain(`checkout, login: ${en.wizard.layoutPatterns.fixed.form} (fixed);`);
    expect(auto).toContain(PRECEDENCE);
    expect(auto).not.toContain(en.wizard.layoutPatterns.visual.home);
    expect(projectBrief({ template: "e-commerce", features: [], theme: GLASS }, en)).toBe(auto);
    expect(projectBrief({ template: "e-commerce", features: [], theme: null }, en)).toContain("page roles, not patterns");
  });

  it("gives a type whose pages are all fixed the same line in every style", () => {
    const p = en.wizard.layoutPatterns;
    const lines = LAYOUT_IDS.map((layoutId) => projectBrief({ template: "saas", features: [], theme: { ...GLASS, layoutId } }, en));
    expect(new Set(lines).size).toBe(1);
    expect(lines[0]).toContain(
      `Pages (all fixed patterns): login: ${p.fixed.form} (fixed); overview, analytics, billing, team, settings: ${p.fixed.dashboard} (fixed).`,
    );
  });

  it("gives Custom a per-role layout line only when a style was chosen", () => {
    const p = en.wizard.layoutPatterns;
    const b = projectBrief({ template: "custom", features: null, theme: { ...GLASS, layoutId: "editorial" } }, en);
    expect(b).toContain(`Layout style editorial: home pages: ${p.editorial.home}; list pages: ${p.editorial.list};`);
    expect(b).toContain(`longform pages: ${p.fixed.longform} (fixed); form pages: ${p.fixed.form} (fixed); summary pages: ${p.fixed.summary} (fixed);`);
    expect(b).toContain(PRECEDENCE);
    expect(projectBrief({ template: "custom", features: null, theme: { ...GLASS, layoutId: "auto" } }, en)).not.toContain("Layout");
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
    "src/lib/ai/system-prompt.ts",
  ])("%s calls projectBrief(", (file) => {
    expect(readFileSync(file, "utf8")).toContain("projectBrief(");
  });
});
