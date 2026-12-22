import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import helpEn from "@/dictionaries/wizard-help.en.json";
import helpId from "@/dictionaries/wizard-help.id.json";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { fmt } from "./format";
import { LAYOUT_IDS, recommendedLayout } from "./layout-styles";
import { SITE_CATEGORIES } from "./site-categories";
import { SITE_FEATURES, featuresFor } from "./site-features";
import { TEMPLATE_PAGE_IDS } from "./site-templates";
import { SITE_THEMES, recommendedThemes } from "./site-themes";
import { infoContent, infoKey, visualTraits } from "./wizard-info";

const LANGS = [
  ["en", en as unknown as Dictionary, helpEn as WizardHelp],
  ["id", id as unknown as Dictionary, helpId as WizardHelp],
] as const;

const keysOf = (o: unknown, p = ""): string[] =>
  o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => keysOf(v, p ? `${p}.${k}` : k)) : [p];
const sentences = (s: string) => s.split(/[.!?](?:\s|$)/).filter((x) => x.trim()).length;

describe("wizard help texts", () => {
  it("both languages have the same keys, none empty", () => {
    expect(keysOf(helpId).sort()).toEqual(keysOf(helpEn).sort());
    for (const [, , help] of LANGS)
      for (const k of keysOf(help)) {
        const v = k.split(".").reduce<unknown>((o, part) => (o as Record<string, unknown>)[part], help);
        expect(typeof v === "string" && v.trim().length > 0, k).toBe(true);
      }
  });

  it("cover every catalogue item, each hand-written text in at most two sentences", () => {
    for (const [lang, , help] of LANGS) {
      expect(Object.keys(help.types).sort(), lang).toEqual([...SITE_CATEGORIES.map((c) => c.id), "custom"].sort());
      for (const [k, t] of Object.entries(help.types)) {
        expect(sentences(t.summary), `${lang} ${k}`).toBeLessThanOrEqual(2);
        expect(sentences(t.suitedFor), `${lang} ${k}`).toBeLessThanOrEqual(2);
      }
      expect(Object.keys(help.themes).sort()).toEqual(SITE_THEMES.map((t) => t.id).sort());
      expect(Object.keys(help.palettes).sort()).toEqual(SITE_THEMES.flatMap((t) => t.palettes.map((p) => p.id)).sort());
      expect(Object.keys(help.layouts).sort()).toEqual([...LAYOUT_IDS].sort());
      for (const v of [...Object.values(help.themes), ...Object.values(help.layouts), help.github.now, help.github.later, help.language.affects, help.language.notAffects])
        expect(sentences(v), `${lang} ${v}`).toBeLessThanOrEqual(2);
      // Every trait a theme can produce has words.
      for (const t of SITE_THEMES) {
        const tr = visualTraits(t.tokens);
        for (const [group, value] of Object.entries(tr))
          expect((help.traits as Record<string, Record<string, string>>)[group][value], `${t.id} ${group}.${value}`).toBeTruthy();
      }
    }
  });

  it("every starting page has a readable name in both dictionaries", () => {
    for (const [lang, dict] of LANGS)
      for (const c of SITE_CATEGORIES)
        for (const p of TEMPLATE_PAGE_IDS[c.id]) expect((dict.templatePages as Record<string, string>)[p], `${lang} ${c.id}.${p}`).toBeTruthy();
  });
});

describe("visualTraits", () => {
  const of = (id: string) => visualTraits(SITE_THEMES.find((t) => t.id === id)!.tokens);
  it("reads corners, shadow, outline and letters from the tokens", () => {
    expect(of("editorial").radius).toBe("none");
    expect(of("corporate").radius).toBe("small");
    expect(of("memphis").radius).toBe("medium");
    expect(of("organic").radius).toBe("large");
    expect(of("minimal").shadow).toBe("none");
    expect(of("corporate").shadow).toBe("subtle");
    expect(of("glass").shadow).toBe("soft");
    expect(of("brutalist").shadow).toBe("hard");
    expect(of("neon").shadow).toBe("glow");
    expect(of("neumorphic").shadow).toBe("embossed");
    expect(of("clay").shadow).toBe("puffy");
    expect(of("glass").border).toBe("faint");
    expect(of("corporate").border).toBe("clear");
    expect(of("editorial").border).toBe("line");
    expect(of("brutalist").border).toBe("thick");
    expect(of("terminal").border).toBe("dashed");
    expect(of("luxury").border).toBe("accent");
    expect(of("glass").font).toBe("sans");
    expect(of("academic").font).toBe("serif");
    expect(of("terminal").font).toBe("mono");
    expect(of("clay").font).toBe("rounded");
    expect(of("brutalist").font).toBe("heavy");
  });
});

describe("infoContent", () => {
  const titles = (c: { sections: { title: string }[] }) => c.sections.map((s) => s.title);

  it("site type: written summary and audience, then pages, core and AI features, checks with codes and suggestions from the catalogues", () => {
    for (const [lang, dict, help] of LANGS) {
      const c = infoContent({ kind: "type", code: "restaurant", name: "R" }, dict, help, lang);
      expect(c.title).toBe("R");
      const u = help.ui;
      expect(titles(c)).toEqual([u.summary, u.suitedFor, u.pages, u.coreFeatures, u.aiFeatures, u.checks, u.suggested]);
      const [summary, suited, pages, core, ai, checks, suggested] = c.sections;
      expect(summary.text).toBe(help.types.restaurant.summary);
      expect(suited.text).toBe(help.types.restaurant.suitedFor);
      expect(pages.items!.map((i) => i.text)).toEqual(TEMPLATE_PAGE_IDS.restaurant.map((p) => (dict.templatePages as Record<string, string>)[p]));
      const names = dict.wizard.features.restaurant as Record<string, { name: string }>;
      expect(core.items!.map((i) => i.text)).toEqual(SITE_FEATURES.restaurant.filter((f) => f.core).map((f) => names[f.id].name));
      const aiIds = featuresFor("restaurant").filter((f) => f.ai).map((f) => f.id);
      expect(ai.items).toHaveLength(aiIds.length);
      expect(ai.items!.map((i) => i.text)).toContain((dict.wizard.features.common as Record<string, { name: string }>).aiChatbot.name);
      expect(ai.text).toBe(dict.wizard.aiKeyNote);
      const cat = SITE_CATEGORIES.find((x) => x.id === "restaurant")!;
      expect(checks.items).toEqual(
        cat.checks.map((k) => ({
          text: (dict.categories.items.restaurant.checks as Record<string, string>)[k.id],
          meta: fmt(u.checkCodes, { stage: dict.stages[k.stage].name, nist: k.nist, iso: k.iso }),
        })),
      );
      expect(suggested.items![0].text).toBe(fmt(u.suggestedThemes, { names: recommendedThemes("restaurant").map((t) => dict.wizard.themes[t].name).join(", ") }));
      expect(suggested.items![1].text).toBe(fmt(u.suggestedLayout, { name: dict.wizard.layouts[recommendedLayout("restaurant")!].name }));
    }
    // A type whose pages are all fixed has no style to suggest.
    const saas = infoContent({ kind: "type", code: "saas", name: "S" }, en as unknown as Dictionary, helpEn, "en");
    expect(saas.sections.at(-1)!.items![1].text).toBe(en.wizard.layoutAllFixed);
  });

  it("custom: only the written summary and audience", () => {
    const c = infoContent({ kind: "type", code: "custom", name: "C" }, en as unknown as Dictionary, helpEn, "en");
    expect(titles(c)).toEqual([helpEn.ui.summary, helpEn.ui.suitedFor]);
    expect(c.sections[0].text).toBe(helpEn.types.custom.summary);
  });

  it("theme: description, character, suited types, traits in words and its three palettes", () => {
    for (const [lang, dict, help] of LANGS) {
      const t = SITE_THEMES.find((x) => x.id === "editorial")!;
      const c = infoContent({ kind: "theme", themeId: "editorial" }, dict, help, lang);
      expect(c.title).toBe(dict.wizard.themes.editorial.name);
      expect(c.lead).toBe(dict.wizard.themes.editorial.desc);
      expect(titles(c)).toEqual([help.ui.character, help.ui.suitedFor, help.ui.visual, help.ui.palettes]);
      const [character, suited, visual, palettes] = c.sections;
      expect(character.text).toBe(help.themes.editorial);
      expect(suited.items!.map((i) => i.text)).toEqual(t.recommendedFor.map((k) => dict.categories.items[k].name));
      expect(suited.text).toBe(help.ui.suitedNote);
      const tr = visualTraits(t.tokens);
      expect(visual.items!.map((i) => i.text)).toEqual([
        help.traits.radius[tr.radius],
        help.traits.shadow[tr.shadow],
        help.traits.border[tr.border],
        help.traits.font[tr.font],
        fmt(help.ui.webFont, { family: "Playfair Display", role: help.ui.fontRoles.headings }),
      ]);
      expect(palettes.items!.map((i) => [i.text, i.meta])).toEqual(
        t.palettes.map((p) => [(dict.wizard.palettes as Record<string, string>)[p.id], (help.palettes as Record<string, string>)[p.id]]),
      );
    }
    // No web font suggestion, no line for it.
    const corporate = infoContent({ kind: "theme", themeId: "corporate" }, en as unknown as Dictionary, helpEn, "en");
    expect(corporate.sections[2].items).toHaveLength(4);
  });

  it("palette: mood, light or dark, and its four colours with swatches", () => {
    const c = infoContent({ kind: "palette", themeId: "glass", paletteId: "glass-ocean" }, en as unknown as Dictionary, helpEn, "en");
    expect(c.title).toBe(en.wizard.palettes["glass-ocean"]);
    expect(c.lead).toBe(fmt(helpEn.ui.ofTheme, { name: en.wizard.themes.glass.name }));
    expect(c.sections[0]).toEqual({ title: helpEn.ui.mood, text: helpEn.palettes["glass-ocean"] });
    expect(c.sections[1].text).toBe(helpEn.ui.darkBg);
    expect(c.sections[1].items!.map((i) => i.swatch)).toEqual(["#0B1E2D", "#13304A", "#EAF4FB", "#5CC8E8"]);
    const light = infoContent({ kind: "palette", themeId: "minimal", paletteId: "minimal-paper" }, en as unknown as Dictionary, helpEn, "en");
    expect(light.sections[1].text).toBe(helpEn.ui.lightBg);
  });

  it("layout style: summary, the type's flexible pages with this style's pattern and its fixed pages", () => {
    const dict = en as unknown as Dictionary;
    const c = infoContent({ kind: "layout", layoutId: "editorial", category: "news" }, dict, helpEn, "en");
    expect(c.title).toBe(en.wizard.layouts.editorial.name);
    expect(titles(c)).toEqual([helpEn.ui.summary, helpEn.ui.patterns, helpEn.ui.fixedPages]);
    expect(c.sections[0].text).toBe(helpEn.layouts.editorial);
    expect(c.sections[1].items).toEqual([
      { text: `${en.wizard.pageRoles.home} (${en.templatePages.home})`, meta: en.wizard.layoutPatterns.editorial.home },
      { text: `${en.wizard.pageRoles.list} (${en.templatePages.category}, ${en.templatePages.search})`, meta: en.wizard.layoutPatterns.editorial.list },
      { text: `${en.wizard.pageRoles.detail} (${en.templatePages.author})`, meta: en.wizard.layoutPatterns.editorial.detail },
    ]);
    expect(c.sections[2].items).toEqual([{ text: `${en.wizard.pageRoles.longform} (${en.templatePages.article})`, meta: en.wizard.layoutPatterns.fixed.longform }]);
    const auto = infoContent({ kind: "layout", layoutId: "auto", category: "news" }, dict, helpEn, "en");
    expect(auto.sections[1].items!.every((i) => i.meta === en.wizard.layoutAiPick)).toBe(true);
    // Custom: every role, without page names.
    const custom = infoContent({ kind: "layout", layoutId: "visual", category: null }, dict, helpEn, "en");
    expect(custom.sections[1].items![0]).toEqual({ text: en.wizard.pageRoles.home, meta: en.wizard.layoutPatterns.visual.home });
    expect(custom.sections[2].items).toHaveLength(4);
  });

  it("GitHub: now, later, the token it needs and a link to the guide section", () => {
    for (const [lang, dict, help] of LANGS) {
      const c = infoContent({ kind: "github" }, dict, help, lang);
      expect(c.title).toBe(dict.dashboard.githubRepoTitle);
      expect(c.sections.map((s) => [s.title, s.text])).toEqual([
        [dict.dashboard.githubRepoNow, help.github.now],
        [dict.dashboard.githubRepoLater, help.github.later],
        [help.ui.token, dict.dashboard.githubPatHint],
      ]);
      expect(c.sections[2].link).toEqual({ href: `/${lang}/guide#handover`, label: help.ui.guideLink });
    }
  });

  it("content language: what it sets, the languages offered and what stays the same", () => {
    const c = infoContent({ kind: "language" }, id as unknown as Dictionary, helpId, "id");
    expect(c.title).toBe(id.dashboard.contentLanguage);
    expect(c.sections[0]).toEqual({ title: helpId.ui.languageAffects, text: helpId.language.affects, items: Object.values(id.dashboard.languages).map((text) => ({ text })) });
    expect(c.sections[1]).toEqual({ title: helpId.ui.languageNotAffects, text: helpId.language.notAffects });
  });

  it("keys tell items apart", () => {
    expect(infoKey({ kind: "type", code: "blog", name: "x" })).toBe("type:blog");
    expect(infoKey({ kind: "palette", themeId: "glass", paletteId: "glass-ocean" })).toBe("palette:glass-ocean");
    expect(infoKey({ kind: "layout", layoutId: "auto", category: null })).toBe("layout:auto");
    expect(infoKey({ kind: "github" })).toBe("github");
  });
});
