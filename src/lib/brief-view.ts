import { requirementsText, withoutMarks, type DraftChoices } from "./detail-drafts";
import type { Dictionary } from "@/lib/i18n";
import type { ProjectTheme } from "./project-brief";
import { parseDesignPrefs, type DesignPrefs } from "./design-prefs";
import { parseUxPrefs, type UxPrefs } from "./ux-prefs";
import { parseNeeds, type ProjectNeeds } from "./project-needs";
import { parseSecurity, type ProjectSecurity } from "./security-controls";
import { parseIdea, type ProjectIdea, IDEA_FIELDS } from "./project-idea";
import { categoryForTemplate, type CategoryId } from "./site-categories";
import { featuresFor, type FeatureDef } from "./site-features";
import type { LayoutId } from "./layout-styles";
import { submittedLayout } from "./layout-styles";
import { hasFlexiblePages } from "./page-roles";
import { findTheme } from "./site-themes";
import { featureName } from "./wizard-info";
import { optionCopy } from "./wizard-options";
import { normalizeTargets } from "./platform";
import { safeParse } from "./safe-parse";

export interface BriefRow {
  key: string;
  label: string;
  value: string;
}

export interface BriefSection {
  id: string;
  title: string;
  rows: BriefRow[];
}

export interface BriefProjectView {
  template: string | null;
  features: unknown;
  theme: unknown;
  targets?: string[];
  needs?: unknown;
  designPrefs?: unknown;
  uxPrefs?: unknown;
  security?: unknown;
  idea?: unknown;
  description?: string | null;
  scopeRequirements?: string | null;
  uiPreferences?: string | null;
  outputLanguage?: string;
}

function names(dict: Dictionary) {
  const w = dict.wizard as unknown as {
    design: Record<string, { label?: string; items?: Record<string, { name?: string }> }>;
    ux: Record<string, { label?: string; items?: Record<string, { name?: string }> }>;
    needs: Record<string, { label?: string; hint?: string; items?: Record<string, { name?: string }> }>;
    security: Record<string, { label?: string; items?: Record<string, { name?: string }> }> & {
      controls?: Record<string, { name?: string }>;
      status?: Record<string, string>;
    };
    idea: Record<string, { label?: string }>;
    platformLabel?: string;
  };
  return w;
}

function itemName(dict: Dictionary, group: "design" | "ux" | "needs" | "security", key: string, id: string): string {
  const w = names(dict);
  return w[group]?.[key]?.items?.[id]?.name ?? id;
}

export function layoutChoiceName(dict: Dictionary, category: CategoryId | null, layoutId: LayoutId): string {
  if (category && !hasFlexiblePages(category)) return dict.wizard.layoutFixed;
  return dict.wizard.layouts[submittedLayout(category, layoutId)].name;
}

function featureNames(dict: Dictionary, category: CategoryId | null, features: unknown): string[] {
  if (!category || !Array.isArray(features)) return [];
  const known = featuresFor(category);
  const byId = new Map<string, FeatureDef>();
  for (const f of known) byId.set(f.id, f);
  return (features as unknown[])
    .filter((f): f is string => typeof f === "string")
    .map((id) => {
      const def = byId.get(id);
      return def ? featureName(dict, category, def) : id;
    });
}

function designRow(dict: Dictionary, prefs: DesignPrefs): string {
  const w = names(dict).design;
  const label = (g: string, v: string) => w?.[g]?.items?.[v]?.name ?? v;
  const parts = [
    `${w?.colorMode?.label ?? "Color mode"}: ${label("colorMode", prefs.colorMode)}`,
    `${w?.navigation?.label ?? "Navigation"}: ${label("navigation", prefs.navigation)}`,
    `${w?.imagery?.label ?? "Imagery"}: ${label("imagery", prefs.imagery)}`,
    `${w?.iconStyle?.label ?? "Icon"}: ${label("iconStyle", prefs.iconStyle)}`,
    `${w?.density?.label ?? "Density"}: ${label("density", prefs.density)} / ${label("textScale", prefs.textScale)}`,
    `${w?.motionLevel?.label ?? "Motion"}: ${label("motionLevel", prefs.motionLevel)}`,
    `${w?.brand?.label ?? "Brand"}: ${[prefs.brand.name, prefs.brand.tagline].filter(Boolean).join(" — ") || "—"} (${optionCopy(dict, "logo", prefs.brand.logo).name})`,
  ];
  if (prefs.content) {
    parts.push(
      `${dict.wizard.catalog?.contentSource ?? "Content"}: ${optionCopy(dict, "contentSource", prefs.content.source).name}${prefs.content.initialItems !== undefined ? ` (${prefs.content.initialItems})` : ""}${prefs.content.references.length ? ` · ${prefs.content.references.join(", ")}` : ""}`,
    );
  }
  return parts.join("; ");
}

function uxRow(dict: Dictionary, prefs: UxPrefs): string {
  const w = names(dict).ux;
  const label = (g: string, v: string) => w?.[g]?.items?.[v]?.name ?? v;
  return [
    `${w?.primaryGoal?.label ?? "Goal"}: ${label("primaryGoal", prefs.primaryGoal)}`,
    `${w?.devicePriority?.label ?? "Device"}: ${label("devicePriority", prefs.devicePriority)}`,
    `WCAG ${prefs.accessibility.level}${prefs.accessibility.extras.length ? ` + ${prefs.accessibility.extras.map((e) => label("accessibilityExtras", e)).join(", ")}` : ""}`,
    `${w?.contentLanguages?.label ?? "Languages"}: ${prefs.contentLanguages.map((l) => label("contentLanguages", l)).join(", ")}`,
    `${w?.tone?.label ?? "Tone"}: ${label("tone", prefs.tone)}`,
    `${w?.flows?.label ?? "Flows"}: ${prefs.flows.map((f) => label("flows", f)).join(", ") || "—"}`,
    `${w?.help?.label ?? "Help"}: ${prefs.help.map((h) => label("help", h)).join(", ") || "—"}`,
    `${w?.connection?.label ?? "Connection"}: ${label("connection", prefs.connection)}`,
  ].join("; ");
}

function securityRow(dict: Dictionary, security: ProjectSecurity): string {
  const w = names(dict).security;
  const control = (id: string) => w.controls?.[id]?.name ?? id;
  const parts = [`${w.level?.label ?? "Level"}: ${w.level?.items?.[security.level]?.name ?? security.level}`];
  parts.push(
    `${dict.wizard.brief?.controls ?? "Controls"}: ${security.controls.map(control).join(", ") || "—"}`,
  );
  if (security.waived.length > 0) {
    parts.push(`${dict.wizard.brief?.waived ?? "Accepted risk"}: ${security.waived.map(control).join(", ")}`);
  }
  return parts.join("; ");
}

function stackText(needs: ProjectNeeds): string {
  if (needs.stack.mode !== "custom") return "";
  const parts = [needs.stack.language, needs.stack.framework, needs.stack.database, needs.stack.hosting].filter(Boolean);
  return parts.join(", ");
}

export function projectBriefView(project: BriefProjectView, dict: Dictionary): BriefSection[] {
  const notFilled = dict.wizard.notFilled;
  const category = categoryForTemplate(project.template);
  const w = names(dict);
  const buckets: Record<"product" | "preferences" | "needs" | "details", BriefRow[]> = {
    product: [],
    preferences: [],
    needs: [],
    details: [],
  };
  const add = (
    section: keyof typeof buckets,
    key: string,
    label: string,
    value: string | string[] | null | undefined,
  ) => {
    const text = Array.isArray(value) ? value.filter(Boolean).join(", ") : (value ?? "").trim();
    buckets[section].push({ key, label, value: text || notFilled });
  };

  add("product", "type", dict.wizard.summaryType, category ? dict.categories.items[category.id].name : project.template ?? "");
  add("product", "features", dict.wizard.summaryFeatures, featureNames(dict, category?.id ?? null, project.features));
  const theme = project.theme as (Partial<ProjectTheme> & { layoutId?: string }) | null;
  const found = theme?.themeId && theme?.paletteId ? findTheme(theme.themeId, theme.paletteId) : undefined;
  if (found && theme) {
    const palette = (dict.wizard.palettes as Record<string, string>)[found.palette.id] ?? found.palette.id;
    const layoutId = (theme.layoutId ?? "auto") as LayoutId;
    add(
      "product",
      "theme",
      dict.wizard.summaryTheme,
      `${dict.wizard.themes[found.theme.id].name} · ${palette} · ${layoutChoiceName(dict, category?.id ?? null, layoutId)}`,
    );
  } else {
    add("product", "theme", dict.wizard.summaryTheme, "");
  }
  add(
    "product",
    "platform",
    w.platformLabel ?? dict.wizard.summaryPlatform,
    (project.targets ?? []).map((t) => optionCopy(dict, "targets", t).name),
  );
  const design = safeParse(() => parseDesignPrefs(project.designPrefs ?? null));
  add("product", "design", dict.wizard.summaryDesign, design ? designRow(dict, design) : "");
  const ux = safeParse(() => parseUxPrefs(project.uxPrefs ?? null));
  add("product", "ux", dict.wizard.summaryUx, ux ? uxRow(dict, ux) : "");
  const security = safeParse(() => parseSecurity(project.security ?? null));
  add("preferences", "security", dict.wizard.summarySecurity, security ? securityRow(dict, security) : "");
  const needs = safeParse(() => parseNeeds(project.needs ?? null));
  if (needs) {
    add(
      "preferences",
      "roles",
      w.needs.roles?.label ?? dict.wizard.summaryNeeds,
      [...needs.roles.map((r) => itemName(dict, "needs", "roles", r)), ...needs.customRoles],
    );
    add(
      "preferences",
      "integrations",
      w.needs.integrations?.label ?? "Integrations",
      needs.integrations.map((i) => itemName(dict, "needs", "integrations", i)),
    );
    add("preferences", "stack", w.needs.stack?.label ?? "Stack", stackText(needs) || (dict.wizard.brief?.aiChoosesStack ?? ""));
    const laterNames = featureNames(dict, category?.id ?? null, needs.laterFeatures);
    if (laterNames.length > 0) {
      add("preferences", "later", dict.wizard.later ?? w.needs.later?.label ?? "Later", laterNames);
    }
  } else {
    add("preferences", "roles", w.needs.roles?.label ?? "", "");
    add("preferences", "stack", w.needs.stack?.label ?? "", "");
  }
  if (security) {
    add(
      "needs",
      "auth",
      w.security.auth?.label ?? "Login",
      security.auth.map((a) => itemName(dict, "security", "auth", a)),
    );
    add(
      "needs",
      "data",
      w.security.data?.label ?? "Data",
      security.data.map((d) => itemName(dict, "security", "data", d)),
    );
    add(
      "needs",
      "regulations",
      w.security.regulations?.label ?? "Regulations",
      security.regulations.map((r) => itemName(dict, "security", "regulations", r)),
    );
    add(
      "needs",
      "ops",
      w.security.ops?.label ?? "Operations",
      security.ops.map((o) => itemName(dict, "security", "ops", o)),
    );
    add("needs", "retention", w.security.retention?.label ?? "Retention", itemName(dict, "security", "retention", security.retention));
  }
  const idea: ProjectIdea | null = safeParse(() => parseIdea(project.idea ?? null));
  if (idea) {
    for (const field of IDEA_FIELDS) {
      if (idea[field]) add("needs", field, w.idea?.[field]?.label ?? field, idea[field]);
    }
  }
  add("details", "description", dict.dashboard.description, project.description ?? "");
  add("details", "requirements", dict.dashboard.requirements, project.scopeRequirements ?? "");
  add("details", "uiPreferences", dict.dashboard.additionalDisplayNotes ?? dict.dashboard.uiPreferences, project.uiPreferences ?? "");
  add("details", "outputLanguage", dict.dashboard.contentLanguage, (dict.dashboard.languages as Record<string, string>)[project.outputLanguage ?? "en"] ?? project.outputLanguage ?? "en");

  const sections: BriefSection[] = [
    { id: "product", title: dict.wizard.brief?.product ?? "Product", rows: buckets.product },
    { id: "preferences", title: dict.wizard.brief?.preferences ?? "Preferences", rows: buckets.preferences },
    { id: "needs", title: dict.wizard.summaryNeeds, rows: buckets.needs },
    { id: "details", title: dict.wizard.stepDetails, rows: buckets.details },
  ].filter((s) => s.rows.length > 0);
  return sections;
}

/** The automatic requirements as they were written before: only to recognise them in older projects. */
export function legacyRequirementsDraft(choices: DraftChoices, dict: Dictionary): string[] {
  const category = categoryForTemplate(choices.template)?.id ?? null;
  const points: string[] = [];
  const w = names(dict);
  const targets = normalizeTargets(choices.targets);
  if (targets.length > 0) {
    points.push(`${w.platformLabel ?? dict.wizard.summaryPlatform}: ${targets.map((t) => optionCopy(dict, "targets", t).name).join(", ")}`);
  }
  const features = Array.isArray(choices.features) ? (choices.features as string[]) : [];
  const later = new Set(Array.isArray(choices.laterFeatures) ? (choices.laterFeatures as string[]) : []);
  const needNames = featureNames(dict, category, features.filter((f) => !later.has(f)));
  if (needNames.length > 0) points.push(`${dict.wizard.requirementDraft?.mvp ?? "MVP features"}: ${needNames.join(", ")}`);
  if (later.size > 0) {
    const laterNames = featureNames(dict, category, features.filter((f) => later.has(f)));
    if (laterNames.length > 0) points.push(`${dict.wizard.later ?? "Later"}: ${laterNames.join(", ")}`);
  }
  const needs = safeParse(() => parseNeeds(choices.needs ?? null));
  if (needs) {
    const roles = [...needs.roles.map((r) => itemName(dict, "needs", "roles", r)), ...needs.customRoles];
    if (roles.length > 0) points.push(`${w.needs.roles?.label ?? "Roles"}: ${roles.join(", ")}`);
    if (needs.integrations.length > 0) {
      points.push(`${w.needs.integrations?.label ?? "Integrations"}: ${needs.integrations.map((i) => itemName(dict, "needs", "integrations", i)).join(", ")}`);
    }
    const stack = stackText(needs);
    if (stack) points.push(`${w.needs.stack?.label ?? "Stack"}: ${stack}`);
  }
  const security = safeParse(() => parseSecurity(choices.security ?? null));
  if (security) {
    if (security.auth.length > 0) {
      points.push(`${w.security.auth?.label ?? "Login"}: ${security.auth.map((a) => itemName(dict, "security", "auth", a)).join(", ")}`);
    }
  }
  const ux = safeParse(() => parseUxPrefs(choices.uxPrefs ?? null));
  if (ux) {
    points.push(`${w.ux.primaryGoal?.label ?? "Goal"}: ${itemName(dict, "ux", "primaryGoal", ux.primaryGoal)}`);
    if (ux.contentLanguages.length > 0) {
      points.push(`${w.ux.contentLanguages?.label ?? "Languages"}: ${ux.contentLanguages.map((l) => itemName(dict, "ux", "contentLanguages", l)).join(", ")}`);
    }
  }
  const design = safeParse(() => parseDesignPrefs(choices.designPrefs ?? null));
  if (design) {
    points.push(
      `${w.design.colorMode?.label ?? "Color mode"}: ${itemName(dict, "design", "colorMode", design.colorMode)}; ${w.design.navigation?.label ?? "Navigation"}: ${itemName(dict, "design", "navigation", design.navigation)}`,
    );
  }
  return points;
}

/** Equal apart from line endings and surrounding whitespace, which a form may change. */
export function sameText(a: string, b: string): boolean {
  const plain = (s: string) => s.replace(/\r\n?/g, "\n").trim();
  return plain(a) === plain(b);
}

type StoredChoices = Omit<DraftChoices, "laterFeatures">;

const legacyDraft = (project: StoredChoices, dict: Dictionary): string =>
  legacyRequirementsDraft({ ...project, laterFeatures: safeParse(() => parseNeeds(project.needs ?? null))?.laterFeatures }, dict).join("\n");

/** The automatic requirements text of a project with these choices. */
export const storedDraft = (project: StoredChoices, dict: Dictionary): string => requirementsText(project, dict);

const isDraft = (stored: string, project: StoredChoices, dict: Dictionary) => sameText(withoutMarks(stored, dict), storedDraft(project, dict));

/** The dictionary whose automatic draft of these choices the stored text still is; undefined for the user's own or empty text. */
export function draftDictionary(stored: string, project: StoredChoices, dicts: readonly Dictionary[]): Dictionary | undefined {
  return stored.trim() ? dicts.find((d) => isDraft(stored, project, d) || sameText(stored, legacyDraft(project, d))) : undefined;
}

/**
 * Stored requirements for other choices: an untouched automatic draft follows them, in its own language; the user's text stays.
 * An older draft gets its present form, unless `keepForm` says that nothing was edited.
 */
export function refreshedRequirements(
  stored: string,
  before: StoredChoices,
  after: StoredChoices,
  dicts: readonly Dictionary[],
  keepForm = false,
): string {
  const dict = draftDictionary(stored, before, dicts);
  if (!dict) return stored;
  return keepForm && !isDraft(stored, before, dict) ? legacyDraft(after, dict) : storedDraft(after, dict);
}

export type DesignUxWarning =
  | "motionVsA11y"
  | "largeTextCompact"
  | "mobileFirstNoMobile"
  | "translationEffort"
  | "heavyImagesSlow";

export function designUxWarnings(
  design: DesignPrefs | null | undefined,
  ux: UxPrefs | null | undefined,
  targets: readonly string[],
): DesignUxWarning[] {
  const out: DesignUxWarning[] = [];
  if (design && (ux?.accessibility.level === "AAA" || ux?.accessibility.extras.includes("reducedMotion")) && ["expressive", "scroll"].includes(design.motionLevel)) out.push("motionVsA11y");
  if (design && design.textScale !== "standard" && design.density === "compact") out.push("largeTextCompact");
  if (ux && ux.devicePriority === "mobileFirst" && !targets.includes("mobile")) out.push("mobileFirstNoMobile");
  if (ux && ux.contentLanguages.length > 1) out.push("translationEffort");
  if (design && ux && ["photo", "video", "threeD"].includes(design.imagery) && ux.connection !== "fast") out.push("heavyImagesSlow");
  return out;
}

export interface BriefCoverageRow {
  step: "scope" | "stack" | "security" | "data" | "recommendations";
  status: "ready" | "partial" | "needsAi";
  detail: string;
}

export function briefCoverage(
  project: BriefProjectView & {
    categoryChecks?: number;
    /** The user settled who picks the stack, so leaving it to the AI is an answer too. */
    stackChosen?: boolean;
    /** The user said which data the site handles, so none is an answer too. */
    dataChosen?: boolean;
  },
  dict: Dictionary,
): { rows: BriefCoverageRow[]; missing: string[] } {
  const notFilled = dict.wizard.notFilled;
  const category = categoryForTemplate(project.template);
  const idea = safeParse(() => parseIdea(project.idea ?? null));
  const needs = safeParse(() => parseNeeds(project.needs ?? null));
  const security = safeParse(() => parseSecurity(project.security ?? null));
  const hasDescription = (project.description?.trim().length ?? 0) > 0 || Boolean(idea?.problem && idea?.audience);
  const hasRoles = Boolean(needs && (needs.roles.length > 0 || needs.customRoles.length > 0));
  const w = names(dict);
  const rows: BriefCoverageRow[] = [];

  const scopeStatus = hasDescription && hasRoles ? "ready" : hasDescription || hasRoles ? "partial" : "needsAi";
  rows.push({
    step: "scope",
    status: scopeStatus,
    detail:
      scopeStatus === "ready"
        ? dict.wizard.coverage?.status?.brief ?? "From brief"
        : hasDescription || hasRoles
          ? dict.wizard.coverage?.status?.partial ?? "Partial"
          : dict.wizard.coverage?.status?.needsAi ?? "Needs AI",
  });
  const stackDetail =
    needs?.stack.mode === "custom" && stackText(needs)
      ? `${dict.wizard.brief?.yourChoice ?? "Your choice"}: ${stackText(needs)}`
      : dict.wizard.brief?.aiChoosesStack ?? w.needs.stack?.hint ?? "AI chooses";
  rows.push({
    step: "stack",
    status: needs?.stack.mode === "custom" ? (stackText(needs) ? "ready" : "partial") : project.stackChosen ? "ready" : "partial",
    detail: stackDetail,
  });
  const controlCount = security?.controls.length ?? 0;
  rows.push({
    step: "security",
    status: security && controlCount > 0 ? "ready" : security ? "partial" : "needsAi",
    detail: security ? `${controlCount} ${dict.wizard.brief?.controls ?? "controls"}` : (dict.wizard.coverage?.status?.needsAi ?? "Needs AI"),
  });
  const dataNames = security?.data.map((d) => itemName(dict, "security", "data", d)).join(", ") || (project.dataChosen && dict.wizard.choice.none.data.name);
  rows.push({
    step: "data",
    status: dataNames ? "ready" : "needsAi",
    detail: dataNames || (dict.wizard.coverage?.status?.needsAi ?? "Needs AI"),
  });
  const catalogCount = project.categoryChecks ?? (category ? 3 : 0);
  rows.push({
    step: "recommendations",
    status: catalogCount >= 3 ? "ready" : "needsAi",
    detail: catalogCount >= 3 ? dict.wizard.coverage?.status?.catalog ?? "From catalog" : notFilled,
  });

  const missing: string[] = [];
  if (!hasDescription) missing.push(dict.wizard.brief?.missingDescription ?? dict.dashboard.description);
  if (!hasRoles) missing.push(w.needs.roles?.label ?? "Roles");
  return { rows, missing };
}

/** English prompt builder kept in one place for the AI gap flow and tests. */
export function outputLanguageName(dict: Dictionary, code: string): string {
  return (dict.dashboard.languages as Record<string, string>)[code] ?? code;
}
