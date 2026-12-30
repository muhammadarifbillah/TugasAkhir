/**
 * The New project wizard in one pure function: the user's sparse choices in, every effective value out, with where it
 * came from, what was changed to fit, what is still missing and the body of POST /api/projects.
 * The overrides are never changed, so a choice that stops fitting comes back when it fits again.
 */
import { designUxWarnings } from "./brief-view";
import { descriptionDraft, ideaDraft, requirementsText, type DraftChoices } from "./detail-drafts";
import {
  normalizeNavigation,
  parseReferenceLines,
  type ColorMode,
  type Density,
  type DesignContent,
  type DesignPrefs,
  type IconStyle,
  type Imagery,
  type MotionLevel,
  type Navigation,
  type TextScale,
} from "./design-prefs";
import { cutText } from "./format";
import type { Dictionary } from "./i18n";
import { submittedLayout, type LayoutId } from "./layout-styles";
import { normalizeTargets, type Target } from "./platform";
import { IDEA_FIELDS, type ProjectIdea } from "./project-idea";
import { SITE_TYPE_LOCK, hasLogin, type LockCode, type OptionLock } from "./option-fit";
import { MAX_CUSTOM_ROLES, needsWarnings, type IntegrationId, type ProjectNeeds, type RoleId } from "./project-needs";
import {
  SECURITY_LEVELS,
  securityWarnings,
  type AuthId,
  type OpsId,
  type ProjectSecurity,
  type RegulationId,
  type RetentionId,
  type SecurityDataTag,
  type SecurityLevel,
  type SecurityProfile,
} from "./security-controls";
import { categoryForTemplate, type CategoryId } from "./site-categories";
import { featureIdsFor } from "./site-features";
import { SITE_THEMES, findTheme, themeById, themeForType, type ThemeId } from "./site-themes";
import type { Connection, DevicePriority, Flow, Help, PrimaryGoal, Tone, UxPrefs } from "./ux-prefs";
import { controlName, fieldLabel, templateText } from "./wizard-detail";
import type { InfoPreviewContext } from "./wizard-info";
import { optionCopy, recommendedValue, suggestedValues, type OptionContext, type OptionGroup, type ReasonCode } from "./wizard-options";
import { Trail, coreFeatures, pickMany, pickOne, text, type Keep } from "./wizard-resolve";
import { resolveSecurity } from "./wizard-security";

export { adjustmentText, wizardDetail } from "./wizard-detail";
export { overridesFromSaved } from "./wizard-saved";

export type OptionSource = "user" | "auto" | "adjusted";
export type WizardStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type RequiredChoice =
  | "template" | "features" | "targets" | "theme" | "colorMode" | "navigation" | "primaryGoal" | "contentLanguages" | "roles" | "stackMode" | "level" | "data" | "auth"
  | "name";

export interface DesignOverrides {
  colorMode?: ColorMode;
  navigation?: Navigation;
  imagery?: Imagery;
  iconStyle?: IconStyle;
  density?: Density;
  textScale?: TextScale;
  motionLevel?: MotionLevel;
  brand?: Partial<DesignPrefs["brand"]>;
  content?: Partial<DesignContent>;
}
export interface UxOverrides {
  primaryGoal?: PrimaryGoal;
  devicePriority?: DevicePriority;
  accessibility?: Partial<UxPrefs["accessibility"]>;
  contentLanguages?: string[];
  tone?: Tone;
  flows?: Flow[];
  help?: Help[];
  connection?: Connection;
}
export interface NeedsOverrides {
  roles?: string[];
  customRoles?: string[];
  integrations?: IntegrationId[];
  stack?: { mode?: "ai" | "custom"; language?: string; framework?: string; database?: string };
  laterFeatures?: string[];
  scale?: Partial<ProjectNeeds["scale"]>;
}
export interface SecurityOverrides {
  level?: SecurityLevel;
  auth?: AuthId[];
  data?: SecurityDataTag[];
  regulations?: RegulationId[];
  ops?: OpsId[];
  retention?: RetentionId;
  controls?: Record<string, boolean | "waived">;
  aiNotes?: string[];
}

/** Only what the user chose; an absent field follows the suggestion, an empty array stays empty. */
export interface WizardOverrides {
  template?: string | null;
  features?: string[];
  targets?: Target[];
  theme?: { themeId: ThemeId; paletteId: string } | null;
  layoutId?: LayoutId;
  design?: DesignOverrides;
  ux?: UxOverrides;
  needs?: NeedsOverrides;
  security?: SecurityOverrides;
  idea?: ProjectIdea;
  name?: string;
  description?: string;
  outputLanguage?: string;
  requirements?: string;
  uiPreferences?: string;
}

export interface FieldMeta {
  source: OptionSource;
  reason?: ReasonCode | LockCode;
}
/** A value that no longer fits, with the lock on it; without one there is no such option any more. */
export interface DroppedChoice {
  value: string;
  lock?: OptionLock;
}
/** `from` and `to` hold ids (comma-separated for a list, "" for none); adjustmentText() words them. */
export interface WizardAdjustment {
  path: string;
  from: string;
  to: string;
  reason: ReasonCode | LockCode;
  /** Only when a lock is behind it: each value that left. */
  dropped?: DroppedChoice[];
}
/** Choices of the user that stay, although the other choices do not call for them (a soft lock). */
export interface UnusualChoice {
  path: string;
  values: string[];
}
export type WizardWarningCode =
  | "motionVsA11y" | "largeTextCompact" | "heavyImagesSlow" | "translationEffort" | "emptyStack" | "bigScopeShortRelease"
  | "requiredOff" | "sensitiveNoLogin" | "suggestMfa" | "mfaAlone" | "paymentMismatch" | "noDataMismatch" | "levelBelow";
/** `detail` is the translated text for the copy's placeholder. */
export interface WizardWarning {
  code: WizardWarningCode;
  step: WizardStep;
  detail?: string;
  /** With noDataMismatch: every required control is on, so it can be said that the data are protected. */
  isProtected?: boolean;
}
/** `key` is the path of the value, as in ResolvedWizard.meta. */
export interface DetailRow {
  key: string;
  label: string;
  value: string;
  source: OptionSource;
  reason?: string;
}
export interface DetailSection {
  id: string;
  title: string;
  rows: DetailRow[];
}

export interface ResolvedWizard {
  template: string | null;
  category: CategoryId | null;
  features: string[];
  targets: Target[];
  theme: { themeId: ThemeId; paletteId: string } | null;
  layoutId: LayoutId;
  design: DesignPrefs;
  ux: UxPrefs;
  needs: ProjectNeeds;
  security: ProjectSecurity;
  idea: ProjectIdea;
  name: string;
  description: string;
  outputLanguage: string;
  requirements: string;
  requirementsSource: "auto" | "user";
  uiPreferences: string;
  /** Whether the user answered each required question. */
  keyChoices: Record<RequiredChoice, boolean>;
  missing: RequiredChoice[];
  missingByStep: Record<WizardStep, RequiredChoice[]>;
  /** By path, the same as in the overrides: "design.colorMode", "needs.stack.mode". */
  meta: Record<string, FieldMeta>;
  adjustments: WizardAdjustment[];
  unusual: UnusualChoice[];
  warnings: WizardWarning[];
  profile: SecurityProfile;
  payload: CreateProjectPayload | null;
}
export interface CreateProjectPayload {
  name: string;
  description: string;
  template: string;
  scopeRequirements: string;
  uiPreferences: string;
  outputLanguage: string;
  features: string[] | null;
  theme: { themeId: ThemeId; paletteId: string; layoutId: LayoutId };
  targets: Target[];
  designPrefs: DesignPrefs;
  uxPrefs: UxPrefs;
  needs: ProjectNeeds;
  security: ProjectSecurity;
  idea: ProjectIdea;
}
export interface SavedProjectChoices {
  template?: string | null;
  features?: unknown;
  targets?: unknown;
  theme?: unknown;
  designPrefs?: unknown;
  uxPrefs?: unknown;
  needs?: unknown;
  security?: unknown;
  idea?: unknown;
  name?: string | null;
  description?: string | null;
  scopeRequirements?: string | null;
  uiPreferences?: string | null;
  outputLanguage?: string | null;
}

export interface WizardDefaults {
  outputLanguage?: string;
  /** The idea canvas starts with what the choices say; a saved project has its own. */
  fillsIdea?: boolean;
  /**
   * A saved project's own values by group: still used when chosen, whatever locks them now. The caller leaves out the ones
   * that only an edit has locked.
   */
  keep?: Partial<Record<OptionGroup, readonly string[]>> & {
    /** Controls it has off: only these may be required and off without an accepted risk, as older rules allowed. */
    controlsOff?: readonly string[];
    /** Active controls that today's rules no longer list. */
    controlsOn?: readonly string[];
    /** Accepted risks on controls that are not required any more. */
    waived?: readonly string[];
  };
  /** The security of an older saved project of which nothing was edited that decides its controls: its data are read as stored. */
  asStored?: Pick<ProjectSecurity, "controls" | "waived">;
}

export const REQUIRED_CHOICES: readonly { id: RequiredChoice; step: WizardStep; path: string }[] = [
  { id: "template", step: 1, path: "template" },
  // Only of a type that has them: not of a custom site.
  { id: "features", step: 1, path: "features" },
  { id: "targets", step: 1, path: "targets" },
  { id: "theme", step: 2, path: "theme" },
  { id: "colorMode", step: 3, path: "design.colorMode" },
  { id: "navigation", step: 3, path: "design.navigation" },
  { id: "primaryGoal", step: 4, path: "ux.primaryGoal" },
  { id: "contentLanguages", step: 4, path: "ux.contentLanguages" },
  { id: "roles", step: 5, path: "needs.roles" },
  { id: "stackMode", step: 5, path: "needs.stack.mode" },
  { id: "level", step: 6, path: "security.level" },
  { id: "data", step: 6, path: "security.data" },
  { id: "auth", step: 6, path: "security.auth" },
  { id: "name", step: 7, path: "name" },
];

function resolveTemplate(trail: Trail, chosen: string | null | undefined): string | null {
  if (!chosen) return trail.auto("template", null);
  if (chosen === "custom" || categoryForTemplate(chosen)) return trail.user("template", chosen);
  trail.adjusted("template", chosen, "", "unavailable");
  return null;
}

function resolveFeatures(trail: Trail, category: CategoryId | null, chosen: readonly string[] | null | undefined): string[] {
  if (!chosen) return trail.auto("features", coreFeatures(category), category ? "siteType" : "safeDefault");
  const known = category ? featureIdsFor(category) : new Set<string>();
  const given = [...new Set(chosen)];
  const kept = given.filter((id) => known.has(id));
  return kept.length === given.length ? trail.user("features", kept) : trail.adjusted("features", given, kept, "unavailable");
}

/** In the order of the catalogue. */
const resolveTargets = (trail: Trail, ctx: OptionContext, chosen: Target[] | undefined, keep?: Keep): Target[] =>
  normalizeTargets(pickMany(trail, ctx, "targets", "targets", chosen, keep));

function resolveOutputLanguage(trail: Trail, dict: Dictionary, chosen: string | undefined, wanted: string | undefined): string {
  const known = (code: string | undefined): code is string => code !== undefined && Object.hasOwn(dict.dashboard.languages, code);
  const fallback = known(wanted) ? wanted : "en";
  if (chosen === undefined) return trail.auto("outputLanguage", fallback, "safeDefault");
  return known(chosen) ? trail.user("outputLanguage", chosen) : trail.adjusted("outputLanguage", chosen, fallback, "unavailable");
}

function resolveTheme(trail: Trail, category: CategoryId | null, chosen: WizardOverrides["theme"]): { themeId: ThemeId; paletteId: string } {
  const theme = chosen && themeById(chosen.themeId);
  if (theme) {
    const palette = theme.palettes.find((p) => p.id === chosen.paletteId) ?? theme.palettes[0];
    // A theme is chosen without a palette, which then is its first one.
    if (!chosen.paletteId) trail.auto("theme.palette", palette.id, "safeDefault");
    else if (palette.id !== chosen.paletteId) trail.adjusted("theme.palette", chosen.paletteId, palette.id, "unavailable");
    return trail.user("theme", { themeId: theme.id, paletteId: palette.id });
  }
  const suggested = themeForType(category);
  if (!chosen) return trail.auto("theme", suggested, category ? "siteType" : "safeDefault");
  trail.adjusted("theme", chosen.themeId, suggested.themeId, "unavailable");
  return suggested;
}

function resolveLayout(trail: Trail, category: CategoryId | null, chosen: LayoutId | undefined): LayoutId {
  if (chosen === undefined) return trail.auto("layoutId", "auto", "safeDefault");
  const usable = submittedLayout(category, chosen);
  return usable === chosen ? trail.user("layoutId", chosen) : trail.dropped("layoutId", chosen, usable, [[chosen, SITE_TYPE_LOCK]]);
}

function resolveReferences(trail: Trail, path: string, chosen: string[] | undefined): string[] {
  if (!chosen) return trail.auto(path, []);
  // Split the way parseReferenceLines does, so every reference it drops is counted.
  const given = [...new Set(chosen.flatMap((line) => line.split(/\s+/)).filter(Boolean))];
  const valid = parseReferenceLines(given.join("\n"));
  return valid.length === given.length ? trail.user(path, valid) : trail.adjusted(path, given, valid, "unavailable");
}

function resolveContent(trail: Trail, ctx: OptionContext, o: Partial<DesignContent> = {}, keep?: Keep): DesignContent {
  const source = pickOne(trail, ctx, "design.content.source", "contentSource", o.source, keep);
  const content: DesignContent = { source, references: resolveReferences(trail, "design.content.references", o.references) };
  if (o.initialItems !== undefined && Number.isFinite(o.initialItems)) {
    const path = "design.content.initialItems";
    const allowed = Math.min(500, Math.max(0, Math.round(o.initialItems)));
    content.initialItems = allowed === o.initialItems ? trail.user(path, allowed) : trail.adjusted(path, o.initialItems, allowed, "unavailable");
  }
  return content;
}

function resolveDesign(trail: Trail, ctx: OptionContext, o: DesignOverrides = {}, keep?: Keep): DesignPrefs {
  const instead = o.navigation === "bottomNav" ? normalizeNavigation(o.navigation, ctx.targets) : undefined;
  return {
    colorMode: pickOne(trail, ctx, "design.colorMode", "colorMode", o.colorMode, keep),
    navigation: pickOne(trail, ctx, "design.navigation", "navigation", o.navigation, keep, instead),
    imagery: pickOne(trail, ctx, "design.imagery", "imagery", o.imagery, keep),
    iconStyle: pickOne(trail, ctx, "design.iconStyle", "iconStyle", o.iconStyle, keep),
    density: pickOne(trail, ctx, "design.density", "density", o.density, keep),
    textScale: pickOne(trail, ctx, "design.textScale", "textScale", o.textScale, keep),
    motionLevel: pickOne(trail, ctx, "design.motionLevel", "motionLevel", o.motionLevel, keep),
    brand: {
      name: text(trail, "design.brand.name", o.brand?.name, 60),
      tagline: text(trail, "design.brand.tagline", o.brand?.tagline, 120),
      logo: pickOne(trail, ctx, "design.brand.logo", "logo", o.brand?.logo, keep),
    },
    content: resolveContent(trail, ctx, o.content, keep),
  };
}

function resolveUx(trail: Trail, ctx: OptionContext, o: UxOverrides = {}, keep?: Keep): UxPrefs {
  return {
    primaryGoal: pickOne(trail, ctx, "ux.primaryGoal", "primaryGoal", o.primaryGoal, keep),
    devicePriority: pickOne(trail, ctx, "ux.devicePriority", "devicePriority", o.devicePriority, keep),
    accessibility: {
      level: pickOne(trail, ctx, "ux.accessibility.level", "accessibilityLevel", o.accessibility?.level, keep),
      extras: pickMany(trail, ctx, "ux.accessibility.extras", "accessibilityExtras", o.accessibility?.extras, keep),
    },
    contentLanguages: pickMany(trail, ctx, "ux.contentLanguages", "contentLanguages", o.contentLanguages, keep),
    tone: pickOne(trail, ctx, "ux.tone", "tone", o.tone, keep),
    flows: pickMany(trail, ctx, "ux.flows", "flows", o.flows, keep),
    help: pickMany(trail, ctx, "ux.help", "help", o.help, keep),
    connection: pickOne(trail, ctx, "ux.connection", "connection", o.connection, keep),
  };
}

function resolveCustomRoles(trail: Trail, chosen: readonly string[] = []): string[] {
  const given = [...new Set(chosen.map((r) => r.trim()).filter(Boolean))];
  const kept = [...new Set(given.map((r) => cutText(r, 40)))].slice(0, MAX_CUSTOM_ROLES);
  if (kept.join() !== given.join()) return trail.adjusted("needs.customRoles", given, kept, "unavailable");
  return kept.length > 0 ? trail.user("needs.customRoles", kept) : trail.auto("needs.customRoles", kept);
}

function resolveStack(trail: Trail, ctx: OptionContext, o: NonNullable<NeedsOverrides["stack"]> = {}, keep?: Keep): ProjectNeeds["stack"] {
  const mode = pickOne(trail, ctx, "needs.stack.mode", "stackMode", o.mode, keep);
  if (mode === "ai") return { mode };
  const stack: ProjectNeeds["stack"] = { mode };
  for (const field of ["language", "framework", "database"] as const) {
    if (o[field]?.trim()) stack[field] = text(trail, `needs.stack.${field}`, o[field], 60);
  }
  return stack;
}

function resolveNeeds(trail: Trail, ctx: OptionContext, o: NeedsOverrides = {}, keep?: Keep): ProjectNeeds {
  const customRoles = resolveCustomRoles(trail, o.customRoles);
  // Typing only a role of one's own answers the question: the suggested roles were never ticked.
  const chosenRoles = o.roles ?? (customRoles.length > 0 ? [] : undefined);
  return {
    roles: pickMany(trail, ctx, "needs.roles", "roles", chosenRoles as RoleId[] | undefined, keep),
    customRoles,
    integrations: pickMany(trail, ctx, "needs.integrations", "integrations", o.integrations, keep),
    stack: resolveStack(trail, ctx, o.stack, keep),
    laterFeatures: pickMany(trail, ctx, "needs.laterFeatures", "laterFeatures", o.laterFeatures, keep),
    scale: {
      users: pickOne(trail, ctx, "needs.scale.users", "scaleUsers", o.scale?.users, keep),
      release: pickOne(trail, ctx, "needs.scale.release", "scaleRelease", o.scale?.release, keep),
    },
  };
}

function resolveIdea(trail: Trail, o: ProjectIdea = {}, draft: ProjectIdea = {}): ProjectIdea {
  const idea: ProjectIdea = {};
  for (const field of IDEA_FIELDS) {
    const typed = o[field]?.trim();
    if (typed) idea[field] = text(trail, `idea.${field}`, typed, 500);
    // An emptied field stays empty.
    else if (o[field] === undefined && draft[field]) idea[field] = trail.auto(`idea.${field}`, draft[field], "siteType");
  }
  return idea;
}

function resolveWarnings(
  { design, ux, needs, security }: Pick<ResolvedWizard, "design" | "ux" | "needs" | "security">,
  profile: SecurityProfile,
  ctx: OptionContext,
  dict: Dictionary,
  asStored: boolean,
): WizardWarning[] {
  const out: WizardWarning[] = [];
  for (const code of designUxWarnings(design, ux, ctx.targets)) {
    // The device priority always fits the platforms here.
    if (code !== "mobileFirstNoMobile") out.push({ code, step: code === "translationEffort" ? 4 : 3 });
  }
  for (const code of needsWarnings(needs, ctx.features)) out.push({ code, step: 5 });
  const { requiredOff, ...flags } = securityWarnings(security, profile, ctx);
  if (requiredOff.length > 0) out.push({ code: "requiredOff", step: 6, detail: requiredOff.map((id) => controlName(dict, id)).join(", ") });
  // Where nobody logs in there is no admin or staff account to protect.
  if (hasLogin(ctx) === false && security.auth.every((method) => method === "none")) flags.suggestMfa = false;
  if (!asStored) {
    const unticked = suggestedValues("data", ctx).filter((tag) => tag !== "content" && !ctx.data?.includes(tag));
    if (unticked.length > 0) {
      const isProtected = requiredOff.length + security.waived.length === 0;
      out.push({ code: "noDataMismatch", step: 6, detail: unticked.map((tag) => optionCopy(dict, "data", tag).name).join(", "), isProtected });
    }
    // The same said with less.
    if (unticked.includes("payment")) flags.paymentMismatch = false;
  }
  const levelFor = (data: OptionContext["data"]) => recommendedValue("securityLevel", { ...ctx, data }) as SecurityLevel;
  const [level, before] = [levelFor(security.data), levelFor(undefined)];
  const isHigher = (a: SecurityLevel, b: SecurityLevel) => SECURITY_LEVELS.indexOf(a) > SECURITY_LEVELS.indexOf(b);
  // Only where the data that were ticked raised it: another level is the user's to take.
  if (!asStored && isHigher(level, before) && isHigher(level, security.level)) out.push({ code: "levelBelow", step: 6, detail: optionCopy(dict, "securityLevel", level).name });
  for (const code of ["sensitiveNoLogin", "suggestMfa", "mfaAlone", "paymentMismatch"] as const) if (flags[code]) out.push({ code, step: 6 });
  return out;
}

/** A required choice counts once the user made it and something of it is left. */
function resolveMissing(
  meta: Record<string, FieldMeta>,
  hasFeatures: boolean,
  filled: Partial<Record<RequiredChoice, boolean>>,
): Pick<ResolvedWizard, "keyChoices" | "missing" | "missingByStep"> {
  const keyChoices = {} as Record<RequiredChoice, boolean>;
  const missing: RequiredChoice[] = [];
  const missingByStep: Record<WizardStep, RequiredChoice[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };
  for (const { id, step, path } of REQUIRED_CHOICES) {
    keyChoices[id] = (filled[id] ?? true) && meta[path].source !== "auto";
    if (keyChoices[id] || (id === "features" && !hasFeatures)) continue;
    missing.push(id);
    missingByStep[step].push(id);
  }
  return { keyChoices, missing, missingByStep };
}

export function resolveWizard(overrides: WizardOverrides, dict: Dictionary, defaults: WizardDefaults = {}): ResolvedWizard {
  const trail = new Trail();
  const template = resolveTemplate(trail, overrides.template);
  const category = categoryForTemplate(template)?.id ?? null;
  const features = resolveFeatures(trail, category, overrides.features);
  const outputLanguage = resolveOutputLanguage(trail, dict, overrides.outputLanguage, defaults.outputLanguage);
  const targets = resolveTargets(trail, { category, features, targets: [], theme: null, outputLanguage }, overrides.targets, defaults.keep);
  const theme = resolveTheme(trail, category, overrides.theme);
  const layoutId = resolveLayout(trail, category, overrides.layoutId);

  const ctx: OptionContext = { category, features, targets, theme, outputLanguage };
  const design = resolveDesign(trail, ctx, overrides.design, defaults.keep);
  const ux = resolveUx(trail, ctx, overrides.ux, defaults.keep);
  const needs = resolveNeeds(trail, ctx, overrides.needs, defaults.keep);
  const securityCtx: OptionContext = { ...ctx, roles: needs.roles, customRoles: needs.customRoles, integrations: needs.integrations };
  const { security, profile } = resolveSecurity(trail, securityCtx, overrides.security, defaults.keep, defaults.asStored);

  const choices: DraftChoices = { template, features, needs, uxPrefs: ux, designPrefs: design, targets, security, theme };
  const idea = resolveIdea(trail, overrides.idea, defaults.fillsIdea ? ideaDraft(choices, dict) : {});
  const name = text(trail, "name", overrides.name, 120);
  const description = text(trail, "description", overrides.description, 2000, descriptionDraft(choices, templateText(dict, template, "Desc"), dict), category ? "siteType" : undefined);
  const uiPreferences = text(trail, "uiPreferences", overrides.uiPreferences, 10_000);
  const suggested = new Set(Object.entries(trail.meta).filter(([, { source }]) => source === "auto").map(([path]) => path));
  const requirements = text(
    trail,
    "requirements",
    overrides.requirements,
    10_000,
    requirementsText(choices, dict, suggested),
    category ? "features" : "safeDefault",
  );

  const resolved: ResolvedWizard = {
    template,
    category,
    features,
    targets,
    theme,
    layoutId,
    design,
    ux,
    needs,
    security,
    idea,
    name,
    description,
    outputLanguage,
    requirements,
    requirementsSource: overrides.requirements === undefined ? "auto" : "user",
    uiPreferences,
    ...resolveMissing(trail.meta, category !== null, {
      template: template !== null,
      features: features.length > 0,
      targets: targets.length > 0,
      contentLanguages: ux.contentLanguages.length > 0,
      roles: needs.roles.length + needs.customRoles.length > 0,
      // An empty list says that there are none, unless what was in it is gone.
      data: security.data.length > 0 || trail.meta["security.data"].source === "user",
      auth: security.auth.length > 0,
      name: name.trim().length > 0,
    }),
    meta: trail.meta,
    adjustments: trail.adjustments,
    unusual: trail.unusual,
    warnings: resolveWarnings({ design, ux, needs, security }, profile, { ...securityCtx, data: security.data }, dict, defaults.asStored !== undefined),
    profile,
    payload: null,
  };
  return { ...resolved, payload: buildCreatePayload(resolved) };
}

/** The required choices of a step that are still open, in order. */
export function missingFields(resolved: ResolvedWizard, step: WizardStep, dict: Dictionary): { path: string; label: string }[] {
  return REQUIRED_CHOICES.filter(({ id }) => resolved.missingByStep[step].includes(id)).map(({ path }) => ({ path, label: fieldLabel(dict, path) }));
}

/** The overrides with one value set, by its path in ResolvedWizard.meta; undefined hands the field back to the suggestion. */
export function withOverride(overrides: WizardOverrides, path: string, value: unknown): WizardOverrides {
  const set = (node: object | undefined, [key, ...rest]: string[]): object | undefined => {
    const { [key]: current, ...others } = (node ?? {}) as Record<string, unknown>;
    const next = rest.length > 0 ? set(current as object | undefined, rest) : value;
    return next === undefined ? others : { ...others, [key]: next };
  };
  return set(overrides, path.split(".")) as WizardOverrides;
}

/** What the option cards and their explanations are drawn from; also fits optionsFor(). */
export function previewContext(resolved: ResolvedWizard): InfoPreviewContext {
  const { category, features, targets, theme, outputLanguage, design, ux, needs, security, profile } = resolved;
  return {
    category,
    features,
    targets,
    theme,
    outputLanguage,
    roles: needs.roles,
    customRoles: needs.customRoles,
    integrations: needs.integrations,
    data: security.data,
    design,
    ux,
    security,
    profile,
    themeDetail: (theme && findTheme(theme.themeId, theme.paletteId)) ?? { theme: SITE_THEMES[0], palette: SITE_THEMES[0].palettes[0] },
  };
}

/** The body of POST /api/projects; null while a required choice is missing. */
export function buildCreatePayload(resolved: ResolvedWizard): CreateProjectPayload | null {
  const { template, theme } = resolved;
  if (resolved.missing.length > 0 || !template || !theme) return null;
  return {
    name: resolved.name.trim(),
    description: resolved.description.trim(),
    template,
    scopeRequirements: resolved.requirements.trim(),
    uiPreferences: resolved.uiPreferences.trim(),
    outputLanguage: resolved.outputLanguage,
    features: resolved.category ? resolved.features : null,
    theme: { ...theme, layoutId: resolved.layoutId },
    targets: resolved.targets,
    designPrefs: resolved.design,
    uxPrefs: resolved.ux,
    needs: resolved.needs,
    security: resolved.security,
    idea: resolved.idea,
  };
}
