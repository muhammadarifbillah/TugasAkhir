/**
 * The New project wizard in one pure function: the user's sparse choices in, every effective value out, with where it
 * came from, what was changed to fit, what is still missing and the body of POST /api/projects.
 * The overrides are never changed, so a choice that stops fitting comes back when it fits again.
 */
import { designUxWarnings, draftDictionary, requirementsDraft } from "./brief-view";
import {
  normalizeNavigation,
  parseDesignPrefs,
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
import { isLayoutId, submittedLayout, type LayoutId } from "./layout-styles";
import { DEFAULT_TARGETS, normalizeTargets, type Target } from "./platform";
import { IDEA_FIELDS, parseIdea, type ProjectIdea } from "./project-idea";
import { MAX_CUSTOM_ROLES, ROLE_IDS, needsWarnings, parseNeeds, type IntegrationId, type ProjectNeeds, type RoleId } from "./project-needs";
import { safeParse } from "./safe-parse";
import {
  parseSecurity,
  securityProfile,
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
import { featureIdsFor, featuresFor } from "./site-features";
import { SITE_THEMES, findTheme, themeById, themeForType, type ThemeId } from "./site-themes";
import { parseUxPrefs, type Connection, type DevicePriority, type Flow, type Help, type PrimaryGoal, type Tone, type UxPrefs } from "./ux-prefs";
import { controlName, fieldLabel, templateText } from "./wizard-detail";
import type { InfoPreviewContext } from "./wizard-info";
import { optionExists, optionsFor, recommendedValue, suggestionReason, type OptionContext, type OptionGroup, type ReasonCode } from "./wizard-options";

export { adjustmentText, wizardDetail } from "./wizard-detail";

export type OptionSource = "user" | "auto" | "adjusted";
export type WizardStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type KeyChoiceId =
  | "template" | "targets" | "theme" | "colorMode" | "navigation" | "primaryGoal" | "devicePriority" | "roles" | "stackMode" | "level" | "auth" | "name";
export type RequiredChoice = KeyChoiceId | "contentLanguages";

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
  reason?: ReasonCode;
}
/** `from` and `to` hold ids (comma-separated for a list, "" for none); adjustmentText() words them. */
export interface WizardAdjustment {
  path: string;
  from: string;
  to: string;
  reason: ReasonCode;
}
export type WizardWarningCode =
  | "motionVsA11y" | "largeTextCompact" | "heavyImagesSlow" | "translationEffort" | "emptyStack" | "bigScopeShortRelease"
  | "requiredOff" | "sensitiveNoLogin" | "suggestMfa" | "paymentMismatch";
/** `detail` is the translated text for the copy's placeholder. */
export interface WizardWarning {
  code: WizardWarningCode;
  step: WizardStep;
  detail?: string;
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
  keyChoices: Record<KeyChoiceId, boolean>;
  missing: RequiredChoice[];
  missingByStep: Record<WizardStep, RequiredChoice[]>;
  /** By path, the same as in the overrides: "design.colorMode", "needs.stack.mode". */
  meta: Record<string, FieldMeta>;
  adjustments: WizardAdjustment[];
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
  /** A saved project's own values: still used when chosen, even if the type or features no longer call for them. */
  keep?: {
    roles?: readonly string[];
    integrations?: readonly IntegrationId[];
    primaryGoal?: PrimaryGoal;
    /** Controls it has off: only these may be required and off without an accepted risk, as older rules allowed. */
    controlsOff?: readonly string[];
    /** Active controls that today's rules no longer list. */
    controlsOn?: readonly string[];
    // Choices older rules allowed. The caller drops them once the platforms or features behind them change.
    navigation?: Navigation;
    devicePriority?: DevicePriority;
    flows?: readonly Flow[];
    laterFeatures?: readonly string[];
    auth?: readonly AuthId[];
    /** Accepted risks on controls that are not required any more. */
    waived?: readonly string[];
  };
}

export const REQUIRED_CHOICES: readonly { id: RequiredChoice; step: WizardStep; path: string }[] = [
  { id: "template", step: 1, path: "template" },
  { id: "targets", step: 1, path: "targets" },
  { id: "theme", step: 2, path: "theme" },
  { id: "colorMode", step: 3, path: "design.colorMode" },
  { id: "navigation", step: 3, path: "design.navigation" },
  { id: "primaryGoal", step: 4, path: "ux.primaryGoal" },
  { id: "devicePriority", step: 4, path: "ux.devicePriority" },
  { id: "contentLanguages", step: 4, path: "ux.contentLanguages" },
  { id: "roles", step: 5, path: "needs.roles" },
  { id: "stackMode", step: 5, path: "needs.stack.mode" },
  { id: "level", step: 6, path: "security.level" },
  { id: "auth", step: 6, path: "security.auth" },
  { id: "name", step: 7, path: "name" },
];

type Keep = NonNullable<WizardDefaults["keep"]>;

/** Why a choice of the group can stop fitting; every other group always offers all its options. */
const UNFIT_REASONS: Partial<Record<OptionGroup, ReasonCode>> = {
  navigation: "targets",
  devicePriority: "targets",
  primaryGoal: "siteType",
  roles: "siteType",
  integrations: "features",
  flows: "features",
  laterFeatures: "features",
};

const unfitReason = (group: OptionGroup, ctx: OptionContext, dropped: readonly string[]): ReasonCode =>
  (dropped.every((value) => optionExists(group, value, ctx)) && UNFIT_REASONS[group]) || "unavailable";

/** Records where each value came from while the steps are resolved. */
class Trail {
  readonly meta: Record<string, FieldMeta> = {};
  readonly adjustments: WizardAdjustment[] = [];

  auto<T>(path: string, value: T, reason?: ReasonCode): T {
    this.meta[path] = { source: "auto", ...(reason ? { reason } : {}) };
    return value;
  }

  user<T>(path: string, value: T): T {
    this.meta[path] = { source: "user" };
    return value;
  }

  adjusted<T>(path: string, from: unknown, to: T, reason: ReasonCode): T {
    this.meta[path] = { source: "adjusted", reason };
    this.adjustments.push({ path, from: String(from), to: String(to), reason });
    return to;
  }
}

/** A radio group: the user's option while it is offered, else the suggestion (or `instead`). */
function pickOne<T extends string>(
  trail: Trail,
  ctx: OptionContext,
  path: string,
  group: OptionGroup,
  chosen: T | undefined,
  { keep, instead }: { keep?: T; instead?: T } = {},
): T {
  const suggested = recommendedValue(group, ctx) as T;
  if (chosen === undefined) return trail.auto(path, suggested, suggestionReason(group, ctx));
  if (chosen === keep || optionsFor(group, ctx).some((o) => o.value === chosen && !o.disabled)) return trail.user(path, chosen);
  return trail.adjusted(path, chosen, instead ?? suggested, unfitReason(group, ctx, [chosen]));
}

/** A checkbox group: the user's options that are offered, in their order; never refilled with the suggestion. */
function pickMany<T extends string>(
  trail: Trail,
  ctx: OptionContext,
  path: string,
  group: OptionGroup,
  chosen: readonly T[] | undefined,
  keep: readonly string[] = [],
): T[] {
  const options = optionsFor(group, ctx);
  if (!chosen) return trail.auto(path, options.filter((o) => o.recommended).map((o) => o.value as T), suggestionReason(group, ctx));
  const given = [...new Set(chosen)];
  const fitting = given.filter((v) => keep.includes(v) || options.some((o) => o.value === v));
  if (fitting.length === given.length) return trail.user(path, fitting);
  return trail.adjusted(path, given, fitting, unfitReason(group, ctx, given.filter((v) => !fitting.includes(v))));
}

/** Free text as typed, cut only where the API would refuse or cut it. */
function text(trail: Trail, path: string, typed: string | undefined, max: number, fallback = "", reason?: ReasonCode): string {
  if (typed === undefined) return trail.auto(path, fallback, reason);
  return typed.length > max ? trail.adjusted(path, typed, cutText(typed, max), "unavailable") : trail.user(path, typed);
}

function resolveTemplate(trail: Trail, chosen: string | null | undefined): string | null {
  if (!chosen) return trail.auto("template", null);
  if (chosen === "custom" || categoryForTemplate(chosen)) return trail.user("template", chosen);
  trail.adjusted("template", chosen, "", "unavailable");
  return null;
}

function coreFeatures(category: CategoryId | null): string[] {
  return category ? featuresFor(category).filter((f) => f.core).map((f) => f.id) : [];
}

function resolveFeatures(trail: Trail, category: CategoryId | null, chosen: readonly string[] | null | undefined): string[] {
  if (!chosen) return trail.auto("features", coreFeatures(category), category ? "siteType" : "safeDefault");
  const known = category ? featureIdsFor(category) : new Set<string>();
  const given = [...new Set(chosen)];
  const kept = given.filter((id) => known.has(id));
  return kept.length === given.length ? trail.user("features", kept) : trail.adjusted("features", given, kept, "unavailable");
}

function resolveTargets(trail: Trail, chosen: readonly Target[] | undefined): Target[] {
  if (!chosen) return trail.auto("targets", [...DEFAULT_TARGETS], "safeDefault");
  const given = [...new Set(chosen)];
  const known = normalizeTargets(given);
  return known.length === given.length ? trail.user("targets", known) : trail.adjusted("targets", given, known, "unavailable");
}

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
    if (palette.id !== chosen.paletteId) trail.adjusted("theme.palette", chosen.paletteId, palette.id, "unavailable");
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
  return usable === chosen ? trail.user("layoutId", chosen) : trail.adjusted("layoutId", chosen, usable, "siteType");
}

function resolveReferences(trail: Trail, path: string, chosen: string[] | undefined): string[] {
  if (!chosen) return trail.auto(path, []);
  // Split the way parseReferenceLines does, so every reference it drops is counted.
  const given = [...new Set(chosen.flatMap((line) => line.split(/\s+/)).filter(Boolean))];
  const valid = parseReferenceLines(given.join("\n"));
  return valid.length === given.length ? trail.user(path, valid) : trail.adjusted(path, given, valid, "unavailable");
}

function resolveContent(trail: Trail, ctx: OptionContext, o: Partial<DesignContent> = {}): DesignContent {
  const source = pickOne(trail, ctx, "design.content.source", "contentSource", o.source);
  const content: DesignContent = { source, references: resolveReferences(trail, "design.content.references", o.references) };
  if (o.initialItems !== undefined && Number.isFinite(o.initialItems)) {
    const path = "design.content.initialItems";
    const allowed = Math.min(500, Math.max(0, Math.round(o.initialItems)));
    content.initialItems = allowed === o.initialItems ? trail.user(path, allowed) : trail.adjusted(path, o.initialItems, allowed, "unavailable");
  }
  return content;
}

function resolveDesign(trail: Trail, ctx: OptionContext, o: DesignOverrides = {}, keep: Keep = {}): DesignPrefs {
  return {
    colorMode: pickOne(trail, ctx, "design.colorMode", "colorMode", o.colorMode),
    navigation: pickOne(trail, ctx, "design.navigation", "navigation", o.navigation, {
      keep: keep.navigation,
      instead: o.navigation === "bottomNav" ? normalizeNavigation(o.navigation, ctx.targets) : undefined,
    }),
    imagery: pickOne(trail, ctx, "design.imagery", "imagery", o.imagery),
    iconStyle: pickOne(trail, ctx, "design.iconStyle", "iconStyle", o.iconStyle),
    density: pickOne(trail, ctx, "design.density", "density", o.density),
    textScale: pickOne(trail, ctx, "design.textScale", "textScale", o.textScale),
    motionLevel: pickOne(trail, ctx, "design.motionLevel", "motionLevel", o.motionLevel),
    brand: {
      name: text(trail, "design.brand.name", o.brand?.name, 60),
      tagline: text(trail, "design.brand.tagline", o.brand?.tagline, 120),
      logo: pickOne(trail, ctx, "design.brand.logo", "logo", o.brand?.logo),
    },
    content: resolveContent(trail, ctx, o.content),
  };
}

function resolveUx(trail: Trail, ctx: OptionContext, o: UxOverrides = {}, keep: Keep = {}): UxPrefs {
  return {
    primaryGoal: pickOne(trail, ctx, "ux.primaryGoal", "primaryGoal", o.primaryGoal, { keep: keep.primaryGoal }),
    devicePriority: pickOne(trail, ctx, "ux.devicePriority", "devicePriority", o.devicePriority, { keep: keep.devicePriority }),
    accessibility: {
      level: pickOne(trail, ctx, "ux.accessibility.level", "accessibilityLevel", o.accessibility?.level),
      extras: pickMany(trail, ctx, "ux.accessibility.extras", "accessibilityExtras", o.accessibility?.extras),
    },
    contentLanguages: pickMany(trail, ctx, "ux.contentLanguages", "contentLanguages", o.contentLanguages),
    tone: pickOne(trail, ctx, "ux.tone", "tone", o.tone),
    flows: pickMany(trail, ctx, "ux.flows", "flows", o.flows, keep.flows),
    help: pickMany(trail, ctx, "ux.help", "help", o.help),
    connection: pickOne(trail, ctx, "ux.connection", "connection", o.connection),
  };
}

function resolveCustomRoles(trail: Trail, chosen: readonly string[] = []): string[] {
  const given = [...new Set(chosen.map((r) => r.trim()).filter(Boolean))];
  const kept = [...new Set(given.map((r) => cutText(r, 40)))].slice(0, MAX_CUSTOM_ROLES);
  if (kept.join() !== given.join()) return trail.adjusted("needs.customRoles", given, kept, "unavailable");
  return kept.length > 0 ? trail.user("needs.customRoles", kept) : trail.auto("needs.customRoles", kept);
}

function resolveStack(trail: Trail, ctx: OptionContext, o: NonNullable<NeedsOverrides["stack"]> = {}): ProjectNeeds["stack"] {
  const mode = pickOne(trail, ctx, "needs.stack.mode", "stackMode", o.mode);
  if (mode === "ai") return { mode };
  const stack: ProjectNeeds["stack"] = { mode };
  for (const field of ["language", "framework", "database"] as const) {
    if (o[field]?.trim()) stack[field] = text(trail, `needs.stack.${field}`, o[field], 60);
  }
  return stack;
}

function resolveNeeds(trail: Trail, ctx: OptionContext, o: NeedsOverrides = {}, keep: Keep = {}): ProjectNeeds {
  const customRoles = resolveCustomRoles(trail, o.customRoles);
  // Typing only a role of one's own answers the question: the suggested roles were never ticked.
  const chosenRoles = o.roles ?? (customRoles.length > 0 ? [] : undefined);
  const keepRoles = keep.roles?.filter((r) => (ROLE_IDS as readonly string[]).includes(r));
  return {
    roles: pickMany(trail, ctx, "needs.roles", "roles", chosenRoles as RoleId[] | undefined, keepRoles),
    customRoles,
    integrations: pickMany(trail, ctx, "needs.integrations", "integrations", o.integrations, keep.integrations),
    stack: resolveStack(trail, ctx, o.stack),
    laterFeatures: pickMany(trail, ctx, "needs.laterFeatures", "laterFeatures", o.laterFeatures, keep.laterFeatures),
    scale: {
      users: pickOne(trail, ctx, "needs.scale.users", "scaleUsers", o.scale?.users),
      release: pickOne(trail, ctx, "needs.scale.release", "scaleRelease", o.scale?.release),
    },
  };
}

function resolveAuth(trail: Trail, ctx: OptionContext, chosen: AuthId[] | undefined, keep?: readonly AuthId[]): AuthId[] {
  const auth = pickMany(trail, ctx, "security.auth", "auth", chosen);
  if (auth.length < 2 || !auth.includes("none") || auth.join() === keep?.join()) return auth;
  return trail.adjusted("security.auth", auth, auth.filter((a) => a !== "none"), "sensitiveData");
}

/** Without an override a control is on when required or recommended; a required one goes off only by accepting its risk. */
function resolveControls(
  trail: Trail,
  profile: SecurityProfile,
  chosen: Record<string, boolean | "waived"> = {},
  reason: ReasonCode,
  { controlsOff: keepOff = [], controlsOn: keepOn = [], waived: keepWaived = [] }: Keep = {},
): Pick<ProjectSecurity, "controls" | "waived"> {
  const controls: string[] = [];
  const waived: string[] = [];
  let overridden = false;
  for (const { id, status } of profile.controls) {
    const choice = chosen[id];
    if (choice !== undefined) overridden = true;
    if (choice === "waived" && (status === "required" || keepWaived.includes(id))) waived.push(id);
    else if (choice === false ? status === "required" && !keepOff.includes(id) : choice === true || status !== "optional") controls.push(id);
  }
  controls.push(...keepOn.filter((id) => chosen[id] === true && !controls.includes(id)));
  waived.push(...keepWaived.filter((id) => chosen[id] === "waived" && !waived.includes(id)));
  // A control that was off and left the profile is still off, so it loses nothing.
  const dropped = Object.entries(chosen).filter(([id, choice]) =>
    choice === "waived" ? !waived.includes(id) : choice !== controls.includes(id),
  );
  for (const [id, choice] of dropped) {
    const from = choice === "waived" ? "waived" : choice ? "active" : "inactive";
    trail.adjusted(`security.controls.${id}`, from, controls.includes(id) ? "active" : "inactive", reason);
  }
  trail.meta["security.controls"] = dropped.length > 0 ? { source: "adjusted", reason } : overridden ? { source: "user" } : { source: "auto", reason };
  trail.meta["security.waived"] = waived.length > 0 ? { source: "user" } : { source: "auto" };
  return { controls, waived };
}

function resolveSecurity(
  trail: Trail,
  ctx: OptionContext,
  o: SecurityOverrides = {},
  keep: Keep = {},
): { security: ProjectSecurity; profile: SecurityProfile } {
  const base = {
    level: pickOne(trail, ctx, "security.level", "securityLevel", o.level),
    auth: resolveAuth(trail, ctx, o.auth, keep.auth),
    data: pickMany(trail, ctx, "security.data", "data", o.data),
    regulations: pickMany(trail, ctx, "security.regulations", "regulations", o.regulations),
    ops: pickMany(trail, ctx, "security.ops", "ops", o.ops),
    retention: pickOne(trail, ctx, "security.retention", "retention", o.retention),
  };
  const profile = securityProfile({ ...ctx, security: base });
  const controls = resolveControls(trail, profile, o.controls, ctx.category ? "features" : "safeDefault", keep);
  return { security: { ...base, ...controls, aiNotes: [...(o.aiNotes ?? [])] }, profile };
}

function resolveIdea(trail: Trail, o: ProjectIdea = {}): ProjectIdea {
  const idea: ProjectIdea = {};
  for (const field of IDEA_FIELDS) {
    const typed = o[field]?.trim();
    if (typed) idea[field] = text(trail, `idea.${field}`, typed, 500);
  }
  return idea;
}

function resolveWarnings(
  { design, ux, needs, security }: Pick<ResolvedWizard, "design" | "ux" | "needs" | "security">,
  profile: SecurityProfile,
  ctx: OptionContext,
  dict: Dictionary,
): WizardWarning[] {
  const out: WizardWarning[] = [];
  for (const code of designUxWarnings(design, ux, ctx.targets)) {
    // The device priority always fits the platforms here.
    if (code !== "mobileFirstNoMobile") out.push({ code, step: code === "translationEffort" ? 4 : 3 });
  }
  for (const code of needsWarnings(needs, ctx.features)) out.push({ code, step: 5 });
  const { requiredOff, ...flags } = securityWarnings(security, profile, ctx);
  if (requiredOff.length > 0) out.push({ code: "requiredOff", step: 6, detail: requiredOff.map((id) => controlName(dict, id)).join(", ") });
  for (const code of ["sensitiveNoLogin", "suggestMfa", "paymentMismatch"] as const) if (flags[code]) out.push({ code, step: 6 });
  return out;
}

/** A key choice counts once the user made it and something of it is left; the content languages only have to be non-empty. */
function resolveMissing(
  meta: Record<string, FieldMeta>,
  filled: Partial<Record<RequiredChoice, boolean>>,
): Pick<ResolvedWizard, "keyChoices" | "missing" | "missingByStep"> {
  const keyChoices = {} as Record<KeyChoiceId, boolean>;
  const missing: RequiredChoice[] = [];
  const missingByStep: Record<WizardStep, RequiredChoice[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };
  for (const { id, step, path } of REQUIRED_CHOICES) {
    let done = filled[id] ?? true;
    if (id !== "contentLanguages") {
      done &&= meta[path].source !== "auto";
      keyChoices[id] = done;
    }
    if (done) continue;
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
  const targets = resolveTargets(trail, overrides.targets);
  const outputLanguage = resolveOutputLanguage(trail, dict, overrides.outputLanguage, defaults.outputLanguage);
  const theme = resolveTheme(trail, category, overrides.theme);
  const layoutId = resolveLayout(trail, category, overrides.layoutId);

  const ctx: OptionContext = { category, features, targets, theme, outputLanguage };
  const design = resolveDesign(trail, ctx, overrides.design, defaults.keep);
  const ux = resolveUx(trail, ctx, overrides.ux, defaults.keep);
  const needs = resolveNeeds(trail, ctx, overrides.needs, defaults.keep);
  const securityCtx: OptionContext = { ...ctx, roles: needs.roles, integrations: needs.integrations };
  const { security, profile } = resolveSecurity(trail, securityCtx, overrides.security, defaults.keep);

  const idea = resolveIdea(trail, overrides.idea);
  const name = text(trail, "name", overrides.name, 120);
  const description = text(trail, "description", overrides.description, 2000, templateText(dict, template, "Desc"), category ? "siteType" : undefined);
  const uiPreferences = text(trail, "uiPreferences", overrides.uiPreferences, 10_000);
  const draft = requirementsDraft(
    { template, features, laterFeatures: needs.laterFeatures, needs, uxPrefs: ux, designPrefs: design, targets, security },
    dict,
  ).join("\n");
  const requirements = text(
    trail,
    "requirements",
    overrides.requirements,
    10_000,
    draft || templateText(dict, template, "Req"),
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
    ...resolveMissing(trail.meta, {
      template: template !== null,
      targets: targets.length > 0,
      contentLanguages: ux.contentLanguages.length > 0,
      roles: needs.roles.length + needs.customRoles.length > 0,
      auth: security.auth.length > 0,
      name: name.trim().length > 0,
    }),
    meta: trail.meta,
    adjustments: trail.adjustments,
    warnings: resolveWarnings({ design, ux, needs, security }, profile, securityCtx, dict),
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
    integrations: needs.integrations,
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

/** Only where the stored state differs from today's rules for the stored choices; every other control keeps following them. */
function savedControls(saved: SavedProjectChoices, needs: ProjectNeeds | null, security: ProjectSecurity): Record<string, boolean | "waived"> {
  const category = categoryForTemplate(saved.template)?.id ?? null;
  const profile = securityProfile({
    category,
    features: Array.isArray(saved.features) ? saved.features : coreFeatures(category),
    ...(needs ? { roles: needs.roles, integrations: needs.integrations } : {}),
    security,
  });
  const automatic = profile.controls.filter((c) => c.status !== "optional").map((c) => c.id);
  return Object.fromEntries([
    ...automatic.filter((id) => !security.controls.includes(id)).map((id) => [id, false] as const),
    ...security.controls.filter((id) => !automatic.includes(id)).map((id) => [id, true] as const),
    ...security.waived.map((id) => [id, "waived"] as const),
  ]);
}

/** The known fields of a stored idea that parseIdea refuses as a whole. */
function readableIdea(raw: unknown): ProjectIdea | null {
  const stored = (raw ?? {}) as Record<string, unknown>;
  const known = IDEA_FIELDS.filter((field) => typeof stored[field] === "string" && stored[field]);
  return known.length > 0 ? Object.fromEntries(known.map((field) => [field, stored[field]])) : null;
}

/**
 * A stored project (or the last choices) as overrides; missing and malformed parts are left out.
 * With `dicts`, requirements that are still the automatic draft in one of those languages keep following the choices;
 * pass only the language the caller resolves in, or the draft changes language.
 */
export function overridesFromSaved(saved: SavedProjectChoices, dicts: readonly Dictionary[] = []): WizardOverrides {
  const out: WizardOverrides = {};
  if (saved.template) out.template = saved.template;
  if (Array.isArray(saved.features)) out.features = saved.features.filter((f): f is string => typeof f === "string");
  const targets = normalizeTargets(saved.targets);
  if (targets.length > 0) out.targets = targets;

  const theme = saved.theme as { themeId?: unknown; paletteId?: unknown; layoutId?: unknown } | null | undefined;
  const known = themeById(String(theme?.themeId));
  if (known) out.theme = { themeId: known.id, paletteId: typeof theme?.paletteId === "string" ? theme.paletteId : "" };
  if (isLayoutId(theme?.layoutId)) out.layoutId = theme.layoutId;

  const design = safeParse(() => parseDesignPrefs(saved.designPrefs));
  if (design) out.design = design;
  const ux = safeParse(() => parseUxPrefs(saved.uxPrefs));
  if (ux) out.ux = ux;
  const needs = safeParse(() => parseNeeds(saved.needs));
  if (needs) {
    const stack: NeedsOverrides["stack"] = { ...needs.stack };
    delete (stack as { hosting?: string }).hosting;
    out.needs = { ...needs, stack };
  }
  const security = safeParse(() => parseSecurity(saved.security));
  if (security) {
    const { level, auth, data, regulations, ops, retention, aiNotes } = security;
    out.security = { level, auth, data, regulations, ops, retention, controls: savedControls(saved, needs, security), aiNotes };
  }
  const idea = safeParse(() => parseIdea(saved.idea)) ?? readableIdea(saved.idea);
  if (idea) out.idea = idea;

  if (typeof saved.name === "string") out.name = saved.name;
  if (typeof saved.description === "string") out.description = saved.description;
  if (typeof saved.uiPreferences === "string") out.uiPreferences = saved.uiPreferences;
  if (typeof saved.outputLanguage === "string") out.outputLanguage = saved.outputLanguage;
  const { scopeRequirements: stored } = saved;
  const automatic = stored && draftDictionary(stored, { ...saved, template: saved.template ?? null, features: saved.features }, dicts);
  if (typeof stored === "string" && !automatic) out.requirements = stored;
  return out;
}
