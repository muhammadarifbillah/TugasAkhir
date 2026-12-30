import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import helpEn from "@/dictionaries/wizard-help.en.json";
import helpId from "@/dictionaries/wizard-help.id.json";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { fmt } from "./format";
import { LAYOUT_IDS, recommendedLayout } from "./layout-styles";
import { SITE_CATEGORIES } from "./site-categories";
import { COMMON_CHECKS, COMMON_FEATURES, DATA_TAGS, LLM_CHECKS, SITE_FEATURES, featuresFor } from "./site-features";
import { GUIDE } from "./guide";
import { TEMPLATE_PAGE_IDS, pageName } from "./site-templates";
import { SITE_THEMES, recommendedThemes } from "./site-themes";
import { SECURITY_CONTROLS } from "./security-controls";
import { STACK_PRESETS } from "./stack-presets";
import { infoContent, infoKey, visualTraits } from "./wizard-info";
import { previewContext, resolveWizard, type WizardOverrides } from "./wizard-model";
import { OPTION_GROUPS, optionsFor } from "./wizard-options";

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
          if (value) expect((help.traits as Record<string, Record<string, string>>)[group][value], `${t.id} ${group}.${value}`).toBeTruthy();
      }
    }
  });

  it("a summary names a non-core feature only as something that can be added", () => {
    for (const [lang, dict, help] of LANGS) {
      const optional = lang === "id" ? "bisa ditambahkan" : "can be added";
      for (const c of SITE_CATEGORIES) {
        const names = dict.wizard.features[c.id] as Record<string, { name: string }>;
        const sentencesOf = help.types[c.id].summary.toLowerCase().split(/(?<=\.)\s/);
        for (const f of SITE_FEATURES[c.id].filter((x) => !x.core)) {
          const name = names[f.id].name.toLowerCase();
          for (const s of sentencesOf.filter((x) => x.includes(name))) expect(s, `${lang} ${c.id} ${f.id}`).toContain(optional);
        }
      }
    }
  });

  it("the community summary gives moderators what the Moderation feature does: hide posts, handle reports, ban members", () => {
    expect(helpEn.types.community.summary).not.toMatch(/close/i);
    expect(helpId.types.community.summary).not.toMatch(/menutup/i);
    expect(helpEn.types.community.summary).toMatch(/hide posts, handle reports and ban members/);
    expect(helpId.types.community.summary).toMatch(/menyembunyikan postingan, menangani laporan, dan memblokir anggota/);
  });

  it("every feature has one example sentence per language: at most 160 characters, not its description again, none twice in a type", () => {
    const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
    const words = (s: string) => new Set(fold(s).match(/\p{L}{4,}/gu) ?? []);
    for (const [lang, dict, help] of LANGS) {
      const ex = help.examples as Record<string, Record<string, string>>;
      expect(Object.keys(ex).sort(), lang).toEqual([...SITE_CATEGORIES.map((c) => c.id), "common"].sort());
      expect(Object.keys(ex.common).sort(), lang).toEqual(COMMON_FEATURES.map((f) => f.id.slice(7)).sort());
      for (const c of SITE_CATEGORIES) {
        expect(Object.keys(ex[c.id]).sort(), `${lang} ${c.id}`).toEqual(SITE_FEATURES[c.id].map((f) => f.id).sort());
        const shown: string[] = [];
        for (const f of featuresFor(c.id)) {
          const common = f.id.startsWith("common.");
          const key = f.id.replace(/^common\./, "");
          const text = ex[common ? "common" : c.id][key];
          const label = `${lang} ${c.id}.${f.id}`;
          expect(text.length, label).toBeLessThanOrEqual(160);
          expect(text.endsWith("."), label).toBe(true);
          expect(text.slice(0, -1), label).not.toMatch(/[.!?]\s/);
          const desc = ((common ? dict.wizard.features.common : dict.wizard.features[c.id]) as Record<string, { desc: string }>)[key].desc;
          expect(fold(text), label).not.toBe(fold(desc));
          // Largely repeating: at most half of the example's words also stand in the description.
          const own = words(text);
          const shared = [...own].filter((w) => words(desc).has(w)).length;
          expect(shared / own.size, `${label}: ${text}`).toBeLessThan(0.5);
          shown.push(fold(text));
        }
        expect(new Set(shown).size, `${lang} ${c.id}`).toBe(shown.length);
      }
    }
  });

  it("review round 1: example wording", () => {
    const ex = (h: WizardHelp, g: string, k: string) => (h.examples as Record<string, Record<string, string>>)[g][k];
    expect(ex(helpId, "marketplace", "productSearch")).toMatch(/menyaring/);
    expect(ex(helpEn, "marketplace", "productSearch")).toMatch(/filters/);
    expect(ex(helpId, "ecommerce", "catalogSearch")).toMatch(/menyaring/);
    expect(ex(helpEn, "ecommerce", "catalogSearch")).toMatch(/filters/);
    // The owner edits the draft, in both languages.
    expect(ex(helpId, "portfolio", "aiProjectWriter")).toMatch(/menyunting draf/);
    expect(ex(helpEn, "portfolio", "aiProjectWriter")).toMatch(/edit the draft/);
    for (const h of [helpId, helpEn]) {
      for (const k of ["rateLimits", "aiLlmGateway"]) expect(ex(h, "api", k), k).not.toMatch(/\b(60|500)\b/);
      expect(ex(h, "saas", "teamInvites")).not.toMatch(/until|sampai|probation|percobaan/);
      expect(ex(h, "hotel", "aiRoomMatch")).not.toMatch(/stairs|tangga|sakit|ill/);
      expect(h.dataTags.usage).not.toMatch(/search|pencarian/);
    }
  });

  it("every data tag and every AI risk has words in both languages", () => {
    for (const [lang, , help] of LANGS) {
      expect(Object.keys(help.dataTags).sort(), lang).toEqual([...DATA_TAGS].sort());
      expect(Object.keys(help.risks).sort(), lang).toEqual([...LLM_CHECKS].sort());
      for (const v of Object.values(help.risks)) expect(sentences(v), v).toBe(1);
    }
  });

  it("the guide link is named after the guide section it opens", () => {
    for (const [lang, , help] of LANGS) {
      const title = GUIDE[lang].find((s) => s.id === "handover")!.title;
      expect(help.ui.guideLink).toContain(title);
    }
  });

  it("page names can differ per type and fall back to the shared name", () => {
    for (const [, dict] of LANGS) {
      const generic = (dict.templatePages as Record<string, string>).booking;
      expect(pageName(dict, "clinic", "booking")).not.toBe(pageName(dict, "hotel", "booking"));
      expect(pageName(dict, "restaurant", "home")).toBe((dict.templatePages as Record<string, string>).home);
      expect(generic).toBeTruthy();
    }
    expect(pageName(id as unknown as Dictionary, "clinic", "booking")).toBe("Buat janji");
    expect(pageName(id as unknown as Dictionary, "clinic", "confirmation")).toBe("Konfirmasi janji");
    expect(pageName(id as unknown as Dictionary, "hotel", "booking")).toBe("Pesan kamar");
    expect(pageName(id as unknown as Dictionary, "hotel", "confirmation")).toBe("Konfirmasi pemesanan");
    expect(pageName(en as unknown as Dictionary, "clinic", "booking")).toBe("Book an appointment");
    expect(pageName(en as unknown as Dictionary, "clinic", "confirmation")).toBe("Appointment confirmation");
    expect(pageName(en as unknown as Dictionary, "hotel", "booking")).toBe("Book a room");
    expect(pageName(en as unknown as Dictionary, "hotel", "confirmation")).toBe("Booking confirmation");
    const hotel = infoContent({ kind: "type", code: "hotel", name: "H" }, id as unknown as Dictionary, helpId, "id");
    expect(hotel.sections[2].items!.map((i) => i.text)).toContain("Pesan kamar");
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
    expect(of("glass").surface).toBe("frosted");
    expect(of("smooth").surface).toBeUndefined();
    expect(of("aurora").background).toBe("aurora");
    expect(of("terminal").background).toBe("scanlines");
    expect(of("memphis").background).toBe("confetti");
    expect(of("riso").background).toBe("halftone");
    expect(of("riso").shadow).toBe("hard");
    expect(of("minimal").background).toBeUndefined();
  });

  it("no two themes get the same list of traits", () => {
    const lists = SITE_THEMES.map((t) => JSON.stringify(visualTraits(t.tokens)));
    expect(new Set(lists).size).toBe(SITE_THEMES.length);
    const words = SITE_THEMES.map((t) => infoContent({ kind: "theme", themeId: t.id }, en as unknown as Dictionary, helpEn, "en").sections[2].items!.map((i) => i.text).join("|"));
    expect(new Set(words).size).toBe(SITE_THEMES.length);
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

  it("draws a layout style and a feature when it knows the choices, the feature for the type it belongs to", () => {
    const dict = en as unknown as Dictionary;
    const context = previewContext(resolveWizard({ template: "news" }, dict));
    const layout = { kind: "layout", layoutId: "visual", category: "news" } as const;
    const feature = { kind: "feature", category: "blog", featureId: "comments" } as const;
    expect(infoContent(layout, dict, helpEn, "en", context).preview).toEqual({ group: "layouts", value: "visual", context });
    expect(infoContent(feature, dict, helpEn, "en", context).preview).toEqual({ group: "features", value: "comments", context: { ...context, category: "blog" } });
    for (const item of [layout, feature]) expect(infoContent(item, dict, helpEn, "en").preview).toBeUndefined();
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

  it("feature: what it does, the example, the data it handles and its checks with codes", () => {
    for (const [lang, dict, help] of LANGS) {
      const u = help.ui;
      const c = infoContent({ kind: "feature", category: "ecommerce", featureId: "checkout" }, dict, help, lang);
      const copy = dict.wizard.features.ecommerce.checkout;
      expect(c.title).toBe(copy.name);
      expect(titles(c)).toEqual([u.whatItDoes, u.example, u.dataHandled, u.checks, u.ownAccount]);
      const [what, example, data, checks, account] = c.sections;
      expect(what.text).toBe(copy.desc);
      expect(example.text).toBe(help.examples.ecommerce.checkout);
      expect(data.items!.map((i) => i.text)).toEqual(SITE_FEATURES.ecommerce.find((f) => f.id === "checkout")!.data.map((t) => help.dataTags[t]));
      const cat = SITE_CATEGORIES.find((x) => x.id === "ecommerce")!;
      expect(checks.items).toEqual(
        ["checkoutCsrf", "clientPrice"].map((id) => {
          const k = cat.checks.find((x) => x.id === id)!;
          return { text: (dict.categories.items.ecommerce.checks as Record<string, string>)[id], meta: fmt(u.checkCodes, { stage: dict.stages[k.stage].name, nist: k.nist, iso: k.iso }) };
        }),
      );
      expect(account.text).toBe(dict.wizard.needsOwnAccount);
    }
    // Shared feature without checks or account: no empty sections.
    const dark = infoContent({ kind: "feature", category: "blog", featureId: "common.darkMode" }, en as unknown as Dictionary, helpEn, "en");
    expect(titles(dark)).toEqual([helpEn.ui.whatItDoes, helpEn.ui.example, helpEn.ui.dataHandled]);
    expect(dark.sections[1].text).toBe(helpEn.examples.common.darkMode);
    expect(dark.sections[2].items).toEqual([{ text: helpEn.dataTags.none }]);
  });

  it("AI feature: own AI key, the main risk in plain words, and the safeguards FUSE asks for without claiming the risk is gone", () => {
    for (const [lang, dict, help] of LANGS) {
      const u = help.ui;
      const c = infoContent({ kind: "feature", category: "saas", featureId: "aiCopilot" }, dict, help, lang);
      expect(titles(c)).toEqual([u.whatItDoes, u.example, u.dataHandled, u.checks, u.aiKey, u.aiRisk, u.aiSafeguard]);
      const [, , , checks, key, risk, safeguard] = c.sections;
      // The LLM checks move to the safeguards; the type's own check stays.
      expect(checks.items!.map((i) => i.text)).toEqual([(dict.categories.items.saas.checks as Record<string, string>).tenantIsolation]);
      expect(key.text).toBe(dict.wizard.aiKeyNote);
      // One plain risk line per LLM check the feature lists.
      expect(risk.text).toBeUndefined();
      expect(risk.items).toEqual([{ text: help.risks.promptInjection }, { text: help.risks.llmOutputHandling }]);
      expect(safeguard.text).toBe(u.safeguardNote);
      expect(safeguard.items).toEqual(
        ["promptInjection", "llmOutputHandling"].map((id) => {
          const k = COMMON_CHECKS.find((x) => x.id === id)!;
          return { text: (dict.wizard.commonChecks as Record<string, string>)[id], meta: fmt(u.checkCodes, { stage: dict.stages[k.stage].name, nist: k.nist, iso: k.iso }) };
        }),
      );
    }
    expect(helpEn.ui.safeguardNote).toMatch(/do not remove/);
    expect(helpId.ui.safeguardNote).toMatch(/tidak menghilangkannya/);
    for (const t of [helpEn.ui.safeguardNote, ...Object.values(helpEn.risks)]) expect(t).not.toMatch(/eliminat|guarantee|fully safe|no risk/i);
    // An AI feature with only LLM checks has no separate checks section.
    const chat = infoContent({ kind: "feature", category: "blog", featureId: "common.aiChatbot" }, en as unknown as Dictionary, helpEn, "en");
    expect(titles(chat)).toEqual([helpEn.ui.whatItDoes, helpEn.ui.example, helpEn.ui.dataHandled, helpEn.ui.aiKey, helpEn.ui.aiRisk, helpEn.ui.aiSafeguard]);
    expect(chat.sections[4].items!.map((i) => i.text)).toEqual([helpEn.risks.promptInjection, helpEn.risks.llmDataLeak, helpEn.risks.llmUsageLimit]);
    expect(helpEn.ui.aiRisk).toBe("Risks");
    expect(helpId.ui.aiRisk).toBe("Risiko");
  });

  it("every feature of every type builds its panel in both languages", () => {
    for (const [lang, dict, help] of LANGS)
      for (const c of SITE_CATEGORIES)
        for (const f of featuresFor(c.id)) {
          const content = infoContent({ kind: "feature", category: c.id, featureId: f.id }, dict, help, lang);
          for (const s of content.sections) expect(Boolean(s.text || s.items?.length), `${lang} ${c.id}.${f.id} ${s.title}`).toBe(true);
          for (const i of content.sections.flatMap((s) => s.items ?? [])) expect(i.text, `${lang} ${c.id}.${f.id}`).toBeTruthy();
        }
  });

  describe("wizard options", () => {
    const contextOf = (overrides: WizardOverrides = {}) => previewContext(resolveWizard(overrides, en as unknown as Dictionary));

    it("option: its copy, why it is suggested, what it changes and what to draw", () => {
      const context = contextOf({ theme: { themeId: "neon", paletteId: "neon-cyber" } });
      for (const [lang, dict, help] of LANGS) {
        const c = infoContent({ kind: "option", group: "colorMode", value: "dark" }, dict, help, lang, context);
        const { choice, design, reasons } = dict.wizard;
        expect([c.title, c.lead]).toEqual([design.colorMode.items.dark.name, design.colorMode.items.dark.desc]);
        expect(c.sections).toEqual([
          { title: choice.popupWhy, text: reasons.theme },
          { title: choice.popupImpact, text: choice.optionImpact.colorMode.dark },
        ]);
        expect(c.preview).toEqual({ group: "colorMode", value: "dark", context });
        // Not the suggested one: no reason to recommend it.
        expect(titles(infoContent({ kind: "option", group: "colorMode", value: "light" }, dict, help, lang, context))).toEqual([choice.popupImpact]);
      }
    });

    it("a group without texts per option tells what the group changes, for an inherited key too", () => {
      const impact = (group: "imagery" | "auth", value: string) =>
        infoContent({ kind: "option", group, value }, en as unknown as Dictionary, helpEn, "en").sections.at(-1)!.text;
      expect(impact("imagery", "photo")).toBe(en.wizard.choice.optionImpact.imagery.photo);
      expect(impact("auth", "otp")).toBe(en.wizard.choice.optionImpact.auth.otp);
      expect(impact("auth", "constructor")).toBe(en.wizard.choice.impact.auth);
    });

    it("option without a context: the copy only, no preview", () => {
      const c = infoContent({ kind: "option", group: "roles", value: "doctor" }, en as unknown as Dictionary, helpEn, "en");
      expect(c.title).toBe(en.wizard.needs.roles.items.doctor.name);
      expect(titles(c)).toEqual([en.wizard.choice.popupImpact]);
      expect(c.preview).toBeUndefined();
    });

    it("a tone also gives its example in words, as the preview is hidden from assistive tech", () => {
      const c = infoContent({ kind: "option", group: "tone", value: "casual" }, en as unknown as Dictionary, helpEn, "en", contextOf());
      expect(c.sections).toContainEqual({ title: helpEn.ui.example, text: en.wizard.ux.tone.items.casual.example });
    });

    it("a later feature takes its name from the site type", () => {
      const context = contextOf({ template: "e-commerce", features: ["cart", "promoCodes"] });
      expect(context.category).toBe("ecommerce");
      const c = infoContent({ kind: "option", group: "laterFeatures", value: "promoCodes" }, en as unknown as Dictionary, helpEn, "en", context);
      expect(c.title).toBe(en.wizard.features.ecommerce.promoCodes.name);
    });

    it("control: its copy, status and state, what it changes and what to draw", () => {
      const context = contextOf({ template: "company", security: { level: "basic", controls: { "baseline.httpsHeaders": "waived" } } });
      for (const [lang, dict, help] of LANGS) {
        const { choice, security } = dict.wizard;
        const about = (controlId: string) => infoContent({ kind: "control", controlId }, dict, help, lang, context);
        const c = about("baseline.httpsHeaders");
        expect([c.title, c.lead]).toEqual([security.controls["baseline.httpsHeaders"].name, security.controls["baseline.httpsHeaders"].desc]);
        expect(c.sections[0].title).toBe(choice.popupAbout);
        expect(c.sections[0].items!.map((i) => i.text)).toEqual([security.status.required, choice.status.waived, security.groups.baseline]);
        expect(c.sections[0].items![2].meta).toBe("NIST PW.9.2 · ISO A.8.9");
        expect(c.sections[1]).toEqual({ title: choice.popupImpact, text: choice.impact.controls });
        expect(c.preview).toEqual({ group: "controls", value: "baseline.httpsHeaders", context });
        expect(about("baseline.dependencyCheck").sections[0].items!.map((i) => i.text)).toContain(choice.status.active);
        expect(about("baseline.backups").sections[0].items!.slice(0, 2).map((i) => i.text)).toEqual([security.status.optional, choice.status.inactive]);
      }
      const bare = infoContent({ kind: "control", controlId: "baseline.httpsHeaders" }, en as unknown as Dictionary, helpEn, "en");
      expect(bare.sections[0].items!.map((i) => i.text)).toEqual([en.wizard.security.groups.baseline]);
      expect(bare.preview).toBeUndefined();
    });

    it("stack preset: its copy, its three parts in words, what it changes and what to draw", () => {
      const context = contextOf();
      const c = infoContent({ kind: "stackPreset", presetId: "laravel-mysql" }, en as unknown as Dictionary, helpEn, "en", context);
      const { fields, presets } = en.wizard.needs.stack;
      expect([c.title, c.lead]).toEqual([presets["laravel-mysql"].name, presets["laravel-mysql"].desc]);
      expect(c.sections).toEqual([
        {
          title: en.wizard.choice.popupAbout,
          items: [
            { text: "PHP", meta: fields.language.label },
            { text: "Laravel", meta: fields.framework.label },
            { text: "MySQL", meta: fields.database.label },
          ],
        },
        { title: en.wizard.choice.popupImpact, text: en.wizard.choice.impact.stackMode },
      ]);
      expect(c.preview).toEqual({ group: "stackPreset", value: "laravel-mysql", context });
    });

    it("an unknown id falls back to the id instead of failing", () => {
      const dict = en as unknown as Dictionary;
      expect(infoContent({ kind: "control", controlId: "constructor" }, dict, helpEn, "en", contextOf()).title).toBe("constructor");
      expect(infoContent({ kind: "stackPreset", presetId: "gone" }, dict, helpEn, "en", contextOf()).title).toBe("gone");
      expect(infoContent({ kind: "option", group: "roles", value: "gone" }, dict, helpEn, "en", contextOf()).title).toBe("gone");
    });

    it("keys are unique across options, controls and presets", () => {
      const keys = [
        ...OPTION_GROUPS.flatMap((group) => optionsFor(group, contextOf({ template: "custom" })).map(({ value }) => infoKey({ kind: "option", group, value }))),
        ...SECURITY_CONTROLS.map((c) => infoKey({ kind: "control", controlId: c.id })),
        ...STACK_PRESETS.map((p) => infoKey({ kind: "stackPreset", presetId: p.id })),
      ];
      expect(new Set(keys).size).toBe(keys.length);
      expect(keys).toEqual(expect.arrayContaining(["option:colorMode:dark", "control:access.rbac", "stackPreset:static-web"]));
    });
  });

  it("keys tell items apart", () => {
    expect(infoKey({ kind: "feature", category: "blog", featureId: "common.darkMode" })).toBe("feature:common.darkMode");
    expect(infoKey({ kind: "type", code: "blog", name: "x" })).toBe("type:blog");
    expect(infoKey({ kind: "palette", themeId: "glass", paletteId: "glass-ocean" })).toBe("palette:glass-ocean");
    expect(infoKey({ kind: "layout", layoutId: "auto", category: null })).toBe("layout:auto");
    expect(infoKey({ kind: "github" })).toBe("github");
  });
});
