/**
 * Content of the wizard's info panel, assembled from the catalogues; only the texts in
 * wizard-help.<lang>.json are written by hand.
 */
import type { DesignPrefs } from "./design-prefs";
import { fmt } from "./format";
import type { Dictionary, WizardHelp } from "./i18n";
import { patternKey, patternText, recommendedLayout, type LayoutId } from "./layout-styles";
import { FIXED_ROLES, PAGE_ROLES, PAGE_ROLE_ORDER, hasFlexiblePages, type PageRole } from "./page-roles";
import { CONTROL_BY_ID, type ProjectSecurity, type SecurityProfile } from "./security-controls";
import { SITE_CATEGORIES, categoryForTemplate, type CategoryId } from "./site-categories";
import { COMMON_CHECKS, COMMON_FEATURES, LLM_CHECKS, SITE_FEATURES, featuresFor, type FeatureDef } from "./site-features";
import { TEMPLATE_PAGE_IDS, pageName } from "./site-templates";
import { SITE_THEMES, recommendedThemes, type PaletteDef, type SiteTheme, type ThemeId } from "./site-themes";
import { stackPresetById } from "./stack-presets";
import type { UxPrefs } from "./ux-prefs";
import { optionCopy, optionsFor, ownEntry, suggestionReason, type OptionContext, type OptionGroup } from "./wizard-options";

export type InfoItem =
  | { kind: "type"; code: string; name: string }
  | { kind: "theme"; themeId: ThemeId }
  | { kind: "palette"; themeId: ThemeId; paletteId: string }
  | { kind: "layout"; layoutId: LayoutId; category: CategoryId | null }
  | { kind: "github" }
  | { kind: "language" }
  | { kind: "feature"; category: CategoryId; featureId: string }
  | { kind: "option"; group: OptionGroup; value: string }
  | { kind: "control"; controlId: string }
  | { kind: "stackPreset"; presetId: string };

/** The current choices an option's explanation and preview are drawn from; build it with previewContext(). */
export interface InfoPreviewContext extends OptionContext {
  design: DesignPrefs;
  ux: UxPrefs;
  security: ProjectSecurity;
  profile: SecurityProfile;
  themeDetail: { theme: SiteTheme; palette: PaletteDef };
}
export interface OptionPreviewSpec {
  group: OptionGroup | "controls" | "stackPreset" | "layouts" | "features";
  value: string;
  context: InfoPreviewContext;
}

export type InfoEntry = { text: string; meta?: string; swatch?: string };
export type InfoSection = { title: string; text?: string; items?: InfoEntry[]; link?: { href: string; label: string } };
export type InfoContent = { title: string; lead?: string; sections: InfoSection[]; preview?: OptionPreviewSpec };

export function infoKey(item: InfoItem): string {
  switch (item.kind) {
    case "type":
      return `type:${item.code}`;
    case "theme":
      return `theme:${item.themeId}`;
    case "palette":
      return `palette:${item.paletteId}`;
    case "layout":
      return `layout:${item.layoutId}`;
    case "feature":
      return `feature:${item.featureId}`;
    case "option":
      return `option:${item.group}:${item.value}`;
    case "control":
      return `control:${item.controlId}`;
    case "stackPreset":
      return `stackPreset:${item.presetId}`;
    default:
      return item.kind;
  }
}

export type VisualTraits = {
  radius: "none" | "small" | "medium" | "large";
  shadow: "none" | "subtle" | "soft" | "hard" | "glow" | "embossed" | "puffy";
  border: "faint" | "clear" | "line" | "thick" | "dashed" | "accent";
  font: "sans" | "serif" | "mono" | "rounded" | "heavy";
  surface?: "frosted";
  /** The page texture when it shapes the look; "frosted" is told by `surface`. */
  background?: Exclude<SiteTheme["tokens"]["texture"], "none" | "frosted">;
};

/** Plain-word traits read from a theme's tokens, so no theme needs hand-written traits. */
export function visualTraits(tokens: SiteTheme["tokens"]): VisualTraits {
  const r = parseFloat(tokens.radius) || 0;
  const radius = r === 0 ? "none" : r <= 6 ? "small" : r < 16 ? "medium" : "large";

  const s = tokens.shadow;
  // Offsets and blur of the first layer, colour functions stripped.
  const [x = 0, y = 0, blur = 0] = (s.split(/,(?![^(]*\))/)[0].replace(/[\w-]+\([^)]*\)/g, "").match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const shadow =
    s === "none" ? "none"
    : s.includes("inset") ? "puffy"
    : /(^|\s)-\d/.test(s) ? "embossed"
    : x === 0 && y === 0 ? "glow"
    : blur === 0 ? "hard"
    : blur <= 3 ? "subtle"
    : "soft";

  const b = tokens.border;
  const alpha = /rgba\([^)]*,\s*([\d.]+)\)/.exec(b);
  const border =
    b.includes("dashed") ? "dashed"
    : parseFloat(b) >= 3 ? "thick"
    : b.includes("var(--accent)") ? "accent"
    : b.includes("color-mix") ? "clear"
    : alpha ? (Number(alpha[1]) < 0.35 ? "faint" : "clear")
    : "line";

  const f = tokens.font.toLowerCase();
  const font =
    f.includes("monospace") ? "mono"
    : f.includes("rounded") ? "rounded"
    : f.includes("black") ? "heavy"
    : f.endsWith("serif") && !f.endsWith("sans-serif") ? "serif"
    : "sans";

  const traits: VisualTraits = { radius, shadow, border, font };
  if (parseFloat(tokens.blur) > 0) traits.surface = "frosted";
  if (tokens.texture !== "none" && tokens.texture !== "frosted") traits.background = tokens.texture;
  return traits;
}

/** WCAG relative luminance of a #RRGGBB colour. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function featureName(dict: Dictionary, category: CategoryId, f: FeatureDef): string {
  const copy = (f.id.startsWith("common.") ? dict.wizard.features.common : dict.wizard.features[category]) as Record<string, { name: string }>;
  return copy[f.id.replace(/^common\./, "")].name;
}

export type ControlState = "active" | "inactive" | "waived";

export function controlState(security: ProjectSecurity, id: string): ControlState {
  return security.controls.includes(id) ? "active" : security.waived.includes(id) ? "waived" : "inactive";
}

export function infoContent(item: InfoItem, dict: Dictionary, help: WizardHelp, lang: string, context?: InfoPreviewContext): InfoContent {
  const u = help.ui;
  const { choice, security, needs, reasons, ux } = dict.wizard;
  const impact = (key: keyof typeof choice.impact): InfoSection => ({ title: choice.popupImpact, text: choice.impact[key] });
  const drawn = (group: OptionPreviewSpec["group"], value: string) => (context ? { preview: { group, value, context } } : {});
  const themeName = (id: ThemeId) => dict.wizard.themes[id].name;
  const paletteNames = dict.wizard.palettes as Record<string, string>;
  const moods = help.palettes as Record<string, string>;
  const list = (texts: string[]) => texts.map((text) => ({ text }));

  switch (item.kind) {
    case "type": {
      const cat = categoryForTemplate(item.code);
      const words = help.types[cat?.id ?? "custom"];
      const sections: InfoSection[] = [
        { title: u.summary, text: words.summary },
        { title: u.suitedFor, text: words.suitedFor },
      ];
      if (cat) {
        const checkNames = dict.categories.items[cat.id].checks as Record<string, string>;
        const layout = recommendedLayout(cat.id);
        sections.push(
          { title: u.pages, items: list(TEMPLATE_PAGE_IDS[cat.id].map((p) => pageName(dict, cat.id, p))) },
          { title: u.coreFeatures, items: list(SITE_FEATURES[cat.id].filter((f) => f.core).map((f) => featureName(dict, cat.id, f))) },
          { title: u.aiFeatures, text: dict.wizard.aiKeyNote, items: list(featuresFor(cat.id).filter((f) => f.ai).map((f) => featureName(dict, cat.id, f))) },
          {
            title: u.checks,
            items: cat.checks.map((c) => ({ text: checkNames[c.id], meta: fmt(u.checkCodes, { stage: dict.stages[c.stage].name, nist: c.nist, iso: c.iso }) })),
          },
          {
            title: u.suggested,
            items: list([
              fmt(u.suggestedThemes, { names: recommendedThemes(cat.id).map(themeName).join(", ") }),
              layout ? fmt(u.suggestedLayout, { name: dict.wizard.layouts[layout].name }) : dict.wizard.layoutAllFixed,
            ]),
          },
        );
      }
      return { title: item.name, sections };
    }
    case "theme": {
      const t = SITE_THEMES.find((x) => x.id === item.themeId) ?? SITE_THEMES[0];
      const tr = visualTraits(t.tokens);
      const traits = [help.traits.radius[tr.radius], help.traits.shadow[tr.shadow], help.traits.border[tr.border], help.traits.font[tr.font]];
      if (tr.surface) traits.push(help.traits.surface[tr.surface]);
      if (tr.background) traits.push((help.traits.background as Record<string, string>)[tr.background]);
      if (t.googleFont) traits.push(fmt(u.webFont, { family: t.googleFont.family, role: u.fontRoles[t.googleFont.role] }));
      return {
        title: themeName(t.id),
        lead: dict.wizard.themes[t.id].desc,
        sections: [
          { title: u.character, text: help.themes[t.id] },
          { title: u.suitedFor, text: u.suitedNote, items: list(t.recommendedFor.map((c) => dict.categories.items[c].name)) },
          { title: u.visual, items: list(traits) },
          { title: u.palettes, items: t.palettes.map((p) => ({ text: paletteNames[p.id], meta: moods[p.id] })) },
        ],
      };
    }
    case "palette": {
      const t = SITE_THEMES.find((x) => x.id === item.themeId) ?? SITE_THEMES[0];
      const p = t.palettes.find((x) => x.id === item.paletteId) ?? t.palettes[0];
      const n = u.colourNames;
      return {
        title: paletteNames[p.id],
        lead: fmt(u.ofTheme, { name: themeName(t.id) }),
        sections: [
          { title: u.mood, text: moods[p.id] },
          {
            title: u.colours,
            text: luminance(p.bg) < 0.18 ? u.darkBg : u.lightBg,
            items: ([["bg", p.bg], ["surface", p.surface], ["ink", p.ink], ["accent", p.accent]] as const).map(([k, hex]) => ({ text: `${n[k]} ${hex}`, swatch: hex })),
          },
        ],
      };
    }
    case "layout": {
      const { category, layoutId } = item;
      const roles = category ? PAGE_ROLE_ORDER.filter((r) => Object.values(PAGE_ROLES[category]).includes(r)) : PAGE_ROLE_ORDER;
      const line = (role: PageRole, meta: string): InfoEntry => {
        const label = dict.wizard.pageRoles[role];
        if (!category) return { text: label, meta };
        const pages = TEMPLATE_PAGE_IDS[category].filter((p) => PAGE_ROLES[category][p] === role).map((p) => pageName(dict, category, p));
        return { text: `${label} (${pages.join(", ")})`, meta };
      };
      const flexible = roles.filter((r) => !FIXED_ROLES.includes(r));
      const fixed = roles.filter((r) => FIXED_ROLES.includes(r));
      const sections: InfoSection[] = [
        { title: u.summary, text: help.layouts[layoutId] },
        category && !hasFlexiblePages(category)
          ? { title: u.patterns, text: dict.wizard.layoutAllFixed }
          : {
              title: u.patterns,
              items: flexible.map((r) => {
                const key = patternKey(r, layoutId);
                return line(r, key ? patternText(dict, key) : dict.wizard.layoutAiPick);
              }),
            },
      ];
      if (fixed.length) sections.push({ title: u.fixedPages, items: fixed.map((r) => line(r, patternText(dict, `fixed.${r}`))) });
      return { title: dict.wizard.layouts[layoutId].name, lead: dict.wizard.layouts[layoutId].desc, sections, ...drawn("layouts", layoutId) };
    }
    case "github":
      return {
        title: dict.dashboard.githubRepoTitle,
        sections: [
          { title: dict.dashboard.githubRepoNow, text: help.github.now },
          { title: dict.dashboard.githubRepoLater, text: help.github.later },
          { title: u.token, text: dict.dashboard.githubPatHint, link: { href: `/${lang}/guide#handover`, label: u.guideLink } },
        ],
      };
    case "language":
      return {
        title: dict.dashboard.contentLanguage,
        sections: [
          { title: u.languageAffects, text: help.language.affects, items: list(Object.values(dict.dashboard.languages)) },
          { title: u.languageNotAffects, text: help.language.notAffects },
        ],
      };
    case "feature": {
      const { category, featureId } = item;
      const f = [...SITE_FEATURES[category], ...COMMON_FEATURES].find((x) => x.id === featureId)!;
      const key = featureId.replace(/^common\./, "");
      const group = featureId.startsWith("common.") ? "common" : category;
      const copy = (group === "common" ? dict.wizard.features.common : dict.wizard.features[category]) as Record<string, { name: string; desc: string }>;
      const checkDefs = [...(SITE_CATEGORIES.find((c) => c.id === category)?.checks ?? []), ...COMMON_CHECKS];
      const checkNames = { ...dict.wizard.commonChecks, ...dict.categories.items[category].checks } as Record<string, string>;
      const entry = (id: string): InfoEntry => {
        const c = checkDefs.find((x) => x.id === id)!;
        return { text: checkNames[id], meta: fmt(u.checkCodes, { stage: dict.stages[c.stage].name, nist: c.nist, iso: c.iso }) };
      };
      // On an AI feature the LLM checks are the safeguards, listed in their own section.
      const llm = f.ai ? (f.checks ?? []).filter((c) => LLM_CHECKS.includes(c)) : [];
      const other = (f.checks ?? []).filter((c) => !llm.includes(c));
      const sections: InfoSection[] = [
        { title: u.whatItDoes, text: copy[key].desc },
        { title: u.example, text: (help.examples as Record<string, Record<string, string>>)[group][key] },
        { title: u.dataHandled, items: list(f.data.map((t) => help.dataTags[t])) },
      ];
      if (other.length) sections.push({ title: u.checks, items: other.map(entry) });
      if (f.external) sections.push({ title: u.ownAccount, text: dict.wizard.needsOwnAccount });
      if (f.ai)
        sections.push(
          { title: u.aiKey, text: dict.wizard.aiKeyNote },
          { title: u.aiRisk, items: llm.map((c) => ({ text: help.risks[c as keyof WizardHelp["risks"]] })) },
          { title: u.aiSafeguard, text: u.safeguardNote, items: llm.map(entry) },
        );
      // The list may be open for another type than the one agreed to so far.
      return { title: copy[key].name, sections, ...(context ? { preview: { group: "features", value: featureId, context: { ...context, category } } } : {}) };
    }
    case "option": {
      const { group, value } = item;
      const { name, desc } = optionCopy(dict, group, value, context?.category);
      const sections: InfoSection[] = [];
      // The preview shows the example too, but assistive tech never reads a preview.
      const example = group === "tone" && (ownEntry(ux.tone.items, value) as { example: string } | undefined)?.example;
      if (example) sections.push({ title: u.example, text: example });
      if (context && optionsFor(group, context).some((o) => o.value === value && o.recommended))
        sections.push({ title: choice.popupWhy, text: reasons[suggestionReason(group, context)] });
      const own = ownEntry(ownEntry(choice.optionImpact, group), value) as string | undefined;
      sections.push(own ? { title: choice.popupImpact, text: own } : impact(group));
      return { title: name, lead: desc, sections, ...drawn(group, value) };
    }
    case "control": {
      const { controlId } = item;
      const copy = ownEntry(security.controls, controlId) as { name: string; desc: string } | undefined;
      const def = CONTROL_BY_ID.get(controlId);
      const status = context?.profile.controls.find((c) => c.id === controlId)?.status;
      const facts: InfoEntry[] = [];
      if (context && status) facts.push({ text: security.status[status] }, { text: choice.status[controlState(context.security, controlId)] });
      if (def) facts.push({ text: security.groups[def.group], meta: `NIST ${def.nist} · ISO ${def.iso}${def.ref ? ` · ${def.ref}` : ""}` });
      return {
        title: copy?.name ?? controlId,
        lead: copy?.desc,
        sections: [...(facts.length > 0 ? [{ title: choice.popupAbout, items: facts }] : []), impact("controls")],
        ...drawn("controls", controlId),
      };
    }
    case "stackPreset": {
      const copy = ownEntry(needs.stack.presets, item.presetId) as { name: string; desc: string } | undefined;
      const preset = stackPresetById(item.presetId);
      const parts = (["language", "framework", "database"] as const).flatMap((k) =>
        preset ? [{ text: preset[k], meta: needs.stack.fields[k].label }] : [],
      );
      return {
        title: copy?.name ?? item.presetId,
        lead: copy?.desc,
        sections: [...(parts.length > 0 ? [{ title: choice.popupAbout, items: parts }] : []), impact("stackMode")],
        ...drawn("stackPreset", item.presetId),
      };
    }
  }
}
