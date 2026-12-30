/** The texts of the last wizard step, written from the choices: description, requirements and idea canvas. */
import { fmt } from "./format";
import type { Dictionary } from "./i18n";
import { parseDesignPrefs } from "./design-prefs";
import { normalizeTargets } from "./platform";
import type { ProjectIdea } from "./project-idea";
import { parseNeeds } from "./project-needs";
import { safeParse } from "./safe-parse";
import { parseSecurity } from "./security-controls";
import { categoryForTemplate } from "./site-categories";
import { featuresFor } from "./site-features";
import { parseUxPrefs } from "./ux-prefs";
import { optionCopy, ownEntry, type OptionGroup } from "./wizard-options";

export interface DraftChoices {
  template: string | null;
  features: unknown;
  laterFeatures?: unknown;
  needs?: unknown;
  uxPrefs?: unknown;
  designPrefs?: unknown;
  targets?: unknown;
  security?: unknown;
  theme?: unknown;
}

const MAX_NAMED = 6;

/** The choices as the reader knows them, each part missing where nothing readable is stored. */
function read(choices: DraftChoices, dict: Dictionary) {
  const category = categoryForTemplate(choices.template)?.id ?? null;
  const name = (group: OptionGroup, value: string) => optionCopy(dict, group, value, category).name;
  const names = (group: OptionGroup, values: readonly string[]) => values.map((value) => name(group, value)).join(", ");
  const needs = safeParse(() => parseNeeds(choices.needs ?? null));
  const chosen = Array.isArray(choices.features) ? choices.features.filter((f): f is string => typeof f === "string") : [];
  const later = new Set(needs?.laterFeatures ?? (Array.isArray(choices.laterFeatures) ? (choices.laterFeatures as string[]) : []));
  const known = category ? featuresFor(category).map((f) => f.id).filter((id) => chosen.includes(id)) : [];
  const first = known.filter((id) => !later.has(id)).map((id) => name("laterFeatures", id));
  const postponed = known.filter((id) => later.has(id)).map((id) => name("laterFeatures", id));
  const roles = needs ? [...needs.roles.map((role) => name("roles", role)), ...needs.customRoles] : [];
  const theme = (choices.theme ?? null) as { themeId?: string; paletteId?: string } | null;
  return {
    category, name, names, needs, first, postponed, roles,
    site: category ? dict.categories.items[category].name : null,
    platforms: names("targets", normalizeTargets(choices.targets)),
    design: safeParse(() => parseDesignPrefs(choices.designPrefs ?? null)),
    ux: safeParse(() => parseUxPrefs(choices.uxPrefs ?? null)),
    security: safeParse(() => parseSecurity(choices.security ?? null)),
    theme: theme && (ownEntry(dict.wizard.themes, String(theme.themeId)) as { name: string } | undefined)?.name,
    palette: theme && (ownEntry(dict.wizard.palettes, String(theme.paletteId)) as string | undefined),
  };
}

const hasLogin = (auth: readonly string[]) => auth.length > 0 && !auth.includes("none");

/** What the site is, for whom and with what, in a few sentences. `base` is the site type's own sentence. */
export function descriptionDraft(choices: DraftChoices, base: string, dict: Dictionary): string {
  const t = dict.wizard.drafts.description;
  const { category, name, first, roles, platforms, ux, security } = read(choices, dict);
  if (!category) return "";
  const shown = first.slice(0, MAX_NAMED).join(", ");
  const rest = first.length - MAX_NAMED;
  return [
    base,
    ux && fmt(t.goal, { goal: name("primaryGoal", ux.primaryGoal).toLowerCase() }),
    first.length > 0 && fmt(t.features, { features: rest > 0 ? fmt(t.more, { features: shown, n: rest }) : shown }),
    platforms && security && (hasLogin(security.auth) ? fmt(t.login, { platforms, roles: roles.join(", ") }) : security.auth.length > 0 ? fmt(t.open, { platforms }) : ""),
  ].filter(Boolean).join(" ");
}

/** Every choice as a requirement, under the heading it belongs to; what is only suggested so far is marked. */
export function requirementsText(choices: DraftChoices, dict: Dictionary, suggested: ReadonlySet<string> = new Set()): string {
  const { heads, lines: l, suggestion, custom } = dict.wizard.drafts.requirements;
  const { site, name, names, needs, first, postponed, roles, platforms, design, ux, security, theme, palette } = read(choices, dict);
  const line = (text: string, ...paths: string[]) => `- ${text}${paths.length > 0 && paths.every((path) => suggested.has(path)) ? ` ${suggestion}` : ""}`;
  const list = (label: string, group: OptionGroup, values: readonly string[] | undefined, path: string) => (values && values.length > 0 ? line(`${label}: ${names(group, values)}.`, path) : "");
  const sections: [string, (string | false | null | undefined)[]][] = [
    [heads.scope, [
      platforms && line(fmt(l.site, { site: site ?? custom, platforms }), "targets"),
      first.length > 0 && line(fmt(l.first, { features: first.join(", ") })),
      postponed.length > 0 && line(fmt(l.later, { features: postponed.join(", ") })),
    ]],
    [heads.users, [
      roles.length > 0 && line(fmt(l.roles, { roles: roles.join(", ") }), "needs.roles"),
      security && security.auth.length > 0 && line(hasLogin(security.auth) ? fmt(l.login, { methods: names("auth", security.auth) }) : l.noLogin, "security.auth"),
      list(l.integrations, "integrations", needs?.integrations, "needs.integrations"),
      needs?.stack.mode === "custom" && [needs.stack.language, needs.stack.framework, needs.stack.database, needs.stack.hosting].some(Boolean) &&
        line(`${l.stack}: ${[needs.stack.language, needs.stack.framework, needs.stack.database, needs.stack.hosting].filter(Boolean).join(", ")}.`),
    ]],
    [heads.look, [
      theme && line(fmt(palette ? l.theme : l.themeOnly, { theme, palette: palette ?? "" }), "theme"),
      design && line(fmt(l.mode, { mode: name("colorMode", design.colorMode) }), "design.colorMode"),
      design && line(fmt(l.navigation, { navigation: name("navigation", design.navigation) }), "design.navigation"),
      design && line(fmt(l.style, { imagery: name("imagery", design.imagery), icons: name("iconStyle", design.iconStyle) }), "design.imagery", "design.iconStyle"),
      design && line(fmt(l.density, { density: name("density", design.density), text: name("textScale", design.textScale), motion: name("motionLevel", design.motionLevel) }), "design.density", "design.textScale", "design.motionLevel"),
    ]],
    [heads.ux, [
      ux && line(fmt(l.goal, { goal: name("primaryGoal", ux.primaryGoal) }), "ux.primaryGoal"),
      ux && line(fmt(l.device, { device: name("devicePriority", ux.devicePriority) }), "ux.devicePriority"),
      ux && ux.contentLanguages.length > 0 && line(fmt(l.languages, { languages: names("contentLanguages", ux.contentLanguages) }), "ux.contentLanguages"),
      ux && line(fmt(l.tone, { tone: name("tone", ux.tone) }), "ux.tone"),
      ux && line(fmt(l.accessibility, { level: ux.accessibility.level }), "ux.accessibility.level"),
      list(l.extras, "accessibilityExtras", ux?.accessibility.extras, "ux.accessibility.extras"),
      list(l.flows, "flows", ux?.flows, "ux.flows"),
      list(l.help, "help", ux?.help, "ux.help"),
      ux && line(fmt(l.connection, { connection: name("connection", ux.connection) }), "ux.connection"),
    ]],
    [heads.security, [
      security && line(fmt(l.level, { level: name("securityLevel", security.level) }), "security.level"),
      security && (security.data.length > 0 ? list(l.data, "data", security.data, "security.data") : line(l.noData, "security.data")),
      list(l.regulations, "regulations", security?.regulations, "security.regulations"),
      list(l.ops, "ops", security?.ops, "security.ops"),
      security && line(fmt(l.retention, { retention: name("retention", security.retention) }), "security.retention"),
    ]],
    [heads.scale, [
      needs && line(fmt(l.users, { users: name("scaleUsers", needs.scale.users) }), "needs.scale.users"),
      needs && line(fmt(l.release, { release: name("scaleRelease", needs.scale.release) }), "needs.scale.release"),
    ]],
  ];
  return sections
    .map(([head, all]) => [head, all.filter((text): text is string => Boolean(text))] as const)
    .filter(([, all]) => all.length > 0)
    .map(([head, all]) => [head, ...all].join("\n"))
    .join("\n\n");
}

/** The same text without the marks on what was only suggested, which are gone once the project is stored and edited. */
export const withoutMarks = (text: string, dict: Dictionary): string => text.replaceAll(` ${dict.wizard.drafts.requirements.suggestion}`, "");

/** What the choices say about the idea. Its advantage is left out: only the user knows it. */
export function ideaDraft(choices: DraftChoices, dict: Dictionary): ProjectIdea {
  const { problem, audience, audienceGuest, success } = dict.wizard.drafts.idea;
  const { category, first, needs, ux, site } = read(choices, dict);
  if (!category) return {};
  const people = needs
    ? [...needs.roles.filter((role) => role !== "admin" && role !== "staff").map((role) => (role === "guest" ? audienceGuest : optionCopy(dict, "roles", role).name.toLowerCase())), ...needs.customRoles]
    : [];
  const who = people.length > 0 ? fmt(audience, { roles: people.join(", "), site: site! }) : "";
  return {
    problem: problem[category],
    ...(who ? { audience: who.charAt(0).toUpperCase() + who.slice(1) } : {}),
    ...(ux ? { successMetric: success[ux.primaryGoal] } : {}),
    ...(first.length > 0 ? { mvp: `${first.join(", ")}.`.slice(0, 500) } : {}),
  };
}
