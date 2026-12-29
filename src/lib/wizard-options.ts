/**
 * Every choice the New project wizard offers: its values, which of them fit the current choices (see option-fit.ts),
 * which are suggested and why. The suggestions themselves live in the prefs libs, which never import this file.
 */
import {
  COLOR_MODES,
  CONTENT_SOURCES,
  DENSITIES,
  ICON_STYLES,
  IMAGERY,
  LOGO_MODES,
  MOTION_LEVELS,
  NAVIGATIONS,
  TEXT_SCALES,
  defaultDesignPrefs,
} from "./design-prefs";
import type { Dictionary } from "./i18n";
import { deservesLogin, hasLogin, lockFor, type OptionLock } from "./option-fit";
import { DEFAULT_TARGETS, TARGETS, type Target } from "./platform";
import {
  INTEGRATION_IDS,
  ROLE_IDS,
  SCALE_RELEASES,
  SCALE_USERS,
  defaultNeeds,
  relevantIntegrations,
  type IntegrationId,
} from "./project-needs";
import {
  AUTH_IDS,
  OPS_IDS,
  REGULATION_IDS,
  RETENTION_IDS,
  SECURITY_DATA_TAGS,
  SECURITY_LEVELS,
  defaultAuth,
  defaultSecurity,
  recommendedSecurityLevel,
  type AuthId,
  type SecurityLevel,
} from "./security-controls";
import type { CategoryId } from "./site-categories";
import { featuresFor } from "./site-features";
import { findTheme } from "./site-themes";
import {
  A11Y_EXTRAS,
  ACCESSIBILITY_LEVELS,
  CONNECTIONS,
  CONTENT_LANGUAGES,
  DEVICE_PRIORITIES,
  FLOWS,
  HELPS,
  PRIMARY_GOALS,
  TONES,
  defaultUxPrefs,
  hasTransactionFeature,
} from "./ux-prefs";

export const OPTION_GROUPS = [
  "targets", "colorMode", "navigation", "imagery", "iconStyle", "density", "textScale", "motionLevel",
  "logo", "contentSource", "primaryGoal", "devicePriority", "accessibilityLevel", "accessibilityExtras",
  "contentLanguages", "tone", "flows", "help", "connection", "roles", "integrations", "stackMode",
  "laterFeatures", "scaleUsers", "scaleRelease", "securityLevel", "auth", "data", "regulations", "ops", "retention",
] as const;
export type OptionGroup = (typeof OPTION_GROUPS)[number];
export type ReasonCode = "siteType" | "targets" | "theme" | "features" | "language" | "staticSite" | "sensitiveData" | "safeDefault" | "unavailable";

export interface OptionContext {
  category: CategoryId | null;
  features: readonly string[];
  targets: readonly Target[];
  theme: { themeId?: string; paletteId?: string } | null;
  outputLanguage: string;
  roles?: readonly string[];
  /** Roles in the user's own words. */
  customRoles?: readonly string[];
  integrations?: readonly IntegrationId[];
  data?: readonly string[];
}

export interface OptionSpec {
  value: string;
  recommended: boolean;
  lock?: OptionLock;
}

const MULTI_GROUPS: readonly OptionGroup[] = [
  "targets", "contentLanguages", "roles", "integrations", "laterFeatures", "auth", "data", "regulations", "ops",
  "accessibilityExtras", "flows", "help",
];

function levelFor(ctx: OptionContext): SecurityLevel {
  const level = recommendedSecurityLevel(ctx);
  return level === "basic" && deservesLogin(ctx) ? "standard" : level;
}

function authFor(ctx: OptionContext): AuthId[] {
  if (hasLogin(ctx) === false) return ["none"];
  const auth = defaultAuth(ctx);
  return auth.includes("none") && deservesLogin(ctx) ? ["emailPassword"] : auth;
}

/** The values of the group and the suggested ones among them. */
function choicesFor(group: OptionGroup, ctx: OptionContext): [all: readonly string[], suggested: readonly string[]] {
  const { category, features, targets } = ctx;
  const design = () => defaultDesignPrefs(category, ctx.theme, targets);
  const ux = () => defaultUxPrefs(category, features, ctx.outputLanguage, targets);
  const needs = () => defaultNeeds(category, features);
  switch (group) {
    case "targets":
      return [TARGETS, DEFAULT_TARGETS];
    case "colorMode":
      return [COLOR_MODES, [design().colorMode]];
    case "navigation":
      return [NAVIGATIONS, [design().navigation]];
    case "imagery":
      return [IMAGERY, [design().imagery]];
    case "iconStyle":
      return [ICON_STYLES, [design().iconStyle]];
    case "density":
      return [DENSITIES, [design().density]];
    case "textScale":
      return [TEXT_SCALES, [design().textScale]];
    case "motionLevel":
      return [MOTION_LEVELS, [design().motionLevel]];
    case "logo":
      return [LOGO_MODES, [design().brand.logo]];
    case "contentSource":
      return [CONTENT_SOURCES, ["aiSample"]];
    case "primaryGoal":
      return [PRIMARY_GOALS, [ux().primaryGoal]];
    case "devicePriority":
      return [DEVICE_PRIORITIES, [ux().devicePriority]];
    case "accessibilityLevel":
      return [ACCESSIBILITY_LEVELS, [ux().accessibility.level]];
    case "accessibilityExtras":
      return [A11Y_EXTRAS, ux().accessibility.extras];
    case "contentLanguages":
      return [CONTENT_LANGUAGES, ux().contentLanguages];
    case "tone":
      return [TONES, [ux().tone]];
    case "flows":
      return [FLOWS, ux().flows];
    case "help":
      return [HELPS, ux().help];
    case "connection":
      return [CONNECTIONS, [ux().connection]];
    case "roles":
      return [ROLE_IDS, needs().roles];
    case "integrations":
      return [INTEGRATION_IDS, needs().integrations];
    case "stackMode":
      return [["ai", "custom"], [needs().stack.mode]];
    case "laterFeatures":
      // The options are the additional features of this project, not all those of the site type.
      return [
        category ? featuresFor(category).filter((f) => !f.core && features.includes(f.id)).map((f) => f.id) : [],
        needs().laterFeatures,
      ];
    case "scaleUsers":
      return [SCALE_USERS, [needs().scale.users]];
    case "scaleRelease":
      return [SCALE_RELEASES, [needs().scale.release]];
    case "securityLevel":
      return [SECURITY_LEVELS, [levelFor(ctx)]];
    case "auth":
      return [AUTH_IDS, authFor(ctx)];
    case "data":
      // What was ticked is no reason to suggest it.
      return [SECURITY_DATA_TAGS, defaultSecurity({ ...ctx, data: undefined }).data];
    case "regulations":
      return [REGULATION_IDS, defaultSecurity(ctx).regulations];
    case "ops":
      return [OPS_IDS, defaultSecurity(ctx).ops];
    case "retention":
      return [RETENTION_IDS, [defaultSecurity(ctx).retention]];
  }
}

/** Whether the group has the option at all, locked or not; it may have been removed since it was stored. */
export const isOption = (group: OptionGroup, value: string, ctx: OptionContext): boolean => choicesFor(group, ctx)[0].includes(value);

/** Every option of the group, with the lock of one that does not fit; that one is never suggested. */
export function optionsFor(group: OptionGroup, ctx: OptionContext): OptionSpec[] {
  const [all, suggested] = choicesFor(group, ctx);
  return all.map((value) => {
    const lock = lockFor(group, value, ctx);
    return lock ? { value, recommended: false, lock } : { value, recommended: suggested.includes(value) };
  });
}

export const suggestedValues = (group: OptionGroup, ctx: OptionContext): string[] => optionsFor(group, ctx).filter((o) => o.recommended).map((o) => o.value);

/** The first suggested option; null when the group suggests nothing. */
export function recommendedValue(group: OptionGroup, ctx: OptionContext): string | null {
  return suggestedValues(group, ctx)[0] ?? null;
}

export function suggestionReason(group: OptionGroup, ctx: OptionContext): ReasonCode {
  /** Whether a site of no particular type would get another suggestion. */
  const byType = () => choicesFor(group, ctx)[1].join() !== choicesFor(group, { ...ctx, category: null })[1].join();
  switch (group) {
    case "colorMode":
      return findTheme(ctx.theme?.themeId ?? "", ctx.theme?.paletteId ?? "") ? "theme" : "safeDefault";
    case "devicePriority":
      return "targets";
    case "navigation":
      return byType() ? "siteType" : "targets";
    case "density":
    case "tone":
      return byType() ? "siteType" : "safeDefault";
    case "roles":
    case "imagery":
    case "primaryGoal":
      return ctx.category ? "siteType" : "safeDefault";
    case "integrations":
      return relevantIntegrations(ctx.features).length > 0 ? "features" : "safeDefault";
    case "flows":
      return hasTransactionFeature(ctx.features) ? "features" : "safeDefault";
    case "contentLanguages":
      return "language";
    case "securityLevel":
    case "auth":
    case "data":
    case "regulations":
    case "ops":
      if (group === "auth" ? authFor(ctx).includes("none") : levelFor(ctx) === "basic") return group === "data" || group === "regulations" ? "features" : "staticSite";
      return !ctx.category && !defaultSecurity(ctx).data.some((tag) => tag !== "content") ? "safeDefault" : "sensitiveData";
    default:
      return "safeDefault";
  }
}

export function optionSelection(group: OptionGroup): "radio" | "checkbox" {
  return MULTI_GROUPS.includes(group) ? "checkbox" : "radio";
}

/** Where each group's value stands in the overrides, in ResolvedWizard and in its meta. */
export const OPTION_PATHS: Record<OptionGroup, string> = {
  targets: "targets",
  colorMode: "design.colorMode",
  navigation: "design.navigation",
  imagery: "design.imagery",
  iconStyle: "design.iconStyle",
  density: "design.density",
  textScale: "design.textScale",
  motionLevel: "design.motionLevel",
  logo: "design.brand.logo",
  contentSource: "design.content.source",
  primaryGoal: "ux.primaryGoal",
  devicePriority: "ux.devicePriority",
  accessibilityLevel: "ux.accessibility.level",
  accessibilityExtras: "ux.accessibility.extras",
  contentLanguages: "ux.contentLanguages",
  tone: "ux.tone",
  flows: "ux.flows",
  help: "ux.help",
  connection: "ux.connection",
  roles: "needs.roles",
  integrations: "needs.integrations",
  stackMode: "needs.stack.mode",
  laterFeatures: "needs.laterFeatures",
  scaleUsers: "needs.scale.users",
  scaleRelease: "needs.scale.release",
  securityLevel: "security.level",
  auth: "security.auth",
  data: "security.data",
  regulations: "security.regulations",
  ops: "security.ops",
  retention: "security.retention",
};

/** Where each group's items live under `wizard` in the dictionary. */
const COPY_PATHS: Record<Exclude<OptionGroup, "laterFeatures">, string> = {
  targets: "targets.items",
  colorMode: "design.colorMode.items",
  navigation: "design.navigation.items",
  imagery: "design.imagery.items",
  iconStyle: "design.iconStyle.items",
  density: "design.density.items",
  textScale: "design.textScale.items",
  motionLevel: "design.motionLevel.items",
  logo: "design.brand.logo.items",
  contentSource: "content.items",
  primaryGoal: "ux.primaryGoal.items",
  devicePriority: "ux.devicePriority.items",
  accessibilityLevel: "ux.accessibility.level.items",
  accessibilityExtras: "ux.accessibilityExtras.items",
  contentLanguages: "ux.contentLanguages.items",
  tone: "ux.tone.items",
  flows: "ux.flows.items",
  help: "ux.help.items",
  connection: "ux.connection.items",
  roles: "needs.roles.items",
  integrations: "needs.integrations.items",
  stackMode: "needs.stack.modes",
  scaleUsers: "needs.scale.users.items",
  scaleRelease: "needs.scale.release.items",
  securityLevel: "security.level.items",
  auth: "security.auth.items",
  data: "security.data.items",
  regulations: "security.regulations.items",
  ops: "security.ops.items",
  retention: "security.retention.items",
};

/** A dictionary entry by id; an inherited key such as "constructor" is not one. */
export function ownEntry(node: unknown, key: string): unknown {
  return typeof node === "object" && node !== null && Object.hasOwn(node, key) ? (node as Record<string, unknown>)[key] : undefined;
}

/** Name and description of an option; a missing name falls back to the value, a missing description to "". */
export function optionCopy(
  dict: Dictionary,
  group: OptionGroup,
  value: string,
  category: CategoryId | null = null,
): { name: string; desc: string } {
  const common = value.startsWith("common.");
  const path = group === "laterFeatures" ? `features.${common ? "common" : category}` : COPY_PATHS[group];
  const key = group === "laterFeatures" && common ? value.slice("common.".length) : value;
  const item = [...path.split("."), key].reduce<unknown>(ownEntry, dict.wizard) as
    | { name?: string; desc?: string }
    | undefined;
  return { name: item?.name ?? value, desc: item?.desc ?? "" };
}
