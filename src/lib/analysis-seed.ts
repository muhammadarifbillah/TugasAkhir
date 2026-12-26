import type { Dictionary } from "@/lib/i18n";
import type { StageResult } from "@/lib/ai/result";
import { categoryForTemplate } from "./site-categories";
import { COMMON_CHECKS, SITE_FEATURES, COMMON_FEATURES, type FeatureDef } from "./site-features";
import { featureName } from "./wizard-info";
import { parseDesignPrefs } from "./design-prefs";
import { ownStack } from "./language-plan";
import { normalizeTargets } from "./platform";
import type { ProjectNeeds } from "./project-needs";
import { safeParse } from "./safe-parse";
import { CONTROL_BY_ID, type ProjectSecurity } from "./security-controls";
import type { ProjectIdea } from "./project-idea";
import type { UxPrefs } from "./ux-prefs";
import { assignRequirementIds, extraRequirementKey, normalRequirement, type RequirementItem, type RequirementRows } from "./requirement-id";
import { briefIsUsed } from "./stage-one";

export interface SeedProject {
  name: string;
  description: string | null;
  template: string | null;
  features: unknown;
  targets?: unknown;
  needs?: unknown;
  designPrefs?: unknown;
  security?: unknown;
  idea?: unknown;
  uxPrefs?: unknown;
  outputLanguage?: string;
}

export interface SeedOutput {
  result: StageResult;
  briefItems: string[];
  /** What each entry of `result.securityRequirements` stands for, in the same order. */
  requirementKeys: string[];
  /** First line of seeded security requirements count (kept for tests). */
  requirementCount: number;
}

const DATA_LABELS: Record<string, string> = {
  account: "account data (personal data / PII)",
  contact: "contact details (personal data / PII)",
  payment: "payment data (sensitive financial data)",
  health: "health data (sensitive personal data)",
  identity: "identity documents (sensitive personal data)",
  files: "uploaded files (may contain personal data)",
  location: "location data (personal data)",
  content: "published content (public unless marked private)",
  usage: "usage history (behavioural data)",
};

const NO_PERSONAL_DATA = "none: no personal data is handled (public)";

const summaryOpening = (name: string) => `${name} — `;

/** A seeded summary under the project's new name; null when it does not open the way seedAnalysis writes it. */
export function renamedSummary(summary: unknown, from: string, to: string): string | null {
  const opening = summaryOpening(from);
  return typeof summary === "string" && summary.startsWith(opening) ? summaryOpening(to) + summary.slice(opening.length) : null;
}

/** Whether a stored summary says what the seeded `current` one does, whatever project name it opens with. */
export function sameSummary(stored: unknown, current: unknown, name: string): boolean {
  if (typeof stored !== "string" || typeof current !== "string") return false;
  const opening = summaryOpening(name);
  if (stored === current || !current.startsWith(opening)) return stored === current;
  const body = summaryOpening("") + current.slice(opening.length);
  // A "name" that already holds the site type sentence is a name plus text the brief no longer has.
  const start = body.slice(0, body.indexOf(".") + 1);
  return stored.endsWith(body) && !stored.slice(0, -body.length).includes(start);
}

/** Builds the deterministic Stage 1 draft from the wizard brief, without any AI call. */
export function seedAnalysis(project: SeedProject, dict: Dictionary): SeedOutput {
  const category = categoryForTemplate(project.template);
  const features = Array.isArray(project.features) ? project.features.filter((f): f is string => typeof f === "string") : [];
  const needs = (project.needs as ProjectNeeds | null | undefined) ?? null;
  const security = (project.security as ProjectSecurity | null | undefined) ?? null;
  const idea = (project.idea as ProjectIdea | null | undefined) ?? null;
  const ux = (project.uxPrefs as UxPrefs | null | undefined) ?? null;
  const briefItems: string[] = [];
  const requirementKeys: string[] = [];
  const result: StageResult = {};

  const categoryName = category
    ? (dict.categories.items as Record<string, { name?: string }>)[category.id]?.name ?? category.id
    : project.template ?? "custom";
  const defs: FeatureDef[] = category
    ? [...SITE_FEATURES[category.id], ...COMMON_FEATURES]
    : [...COMMON_FEATURES];
  const byId = new Map(defs.map((f) => [f.id, f]));
  const later = new Set(needs?.laterFeatures ?? []);
  const namesOf = (ids: string[]) =>
    ids.flatMap((id) => {
      const def = byId.get(id);
      return category && def ? [featureName(dict, category.id, def)] : [];
    });
  const mvpNames = namesOf(features.filter((f) => !later.has(f)));
  const laterNames = namesOf(features.filter((f) => later.has(f)));
  const platforms = normalizeTargets(project.targets).map((t) => dict.wizard.targets.items[t].name);
  const design = safeParse(() => parseDesignPrefs(project.designPrefs));
  const parts: string[] = [`${summaryOpening(project.name)}${categoryName}.`];
  if (project.description?.trim()) parts.push(project.description.trim());
  if (idea?.problem) parts.push(`Problem: ${idea.problem}.`);
  if (idea?.audience) parts.push(`Audience: ${idea.audience}.`);
  if (idea?.value) parts.push(`Value: ${idea.value}.`);
  if (platforms.length > 0) parts.push(`Platforms: ${platforms.join(", ")}.`);
  if (mvpNames.length > 0) parts.push(`MVP features: ${mvpNames.join(", ")}.`);
  if (laterNames.length > 0) parts.push(`Later phase: ${laterNames.join(", ")}.`);
  if (ux?.primaryGoal) parts.push(`Primary visitor goal: ${ux.primaryGoal}.`);
  if (design) {
    const { colorMode, navigation } = dict.wizard.design;
    parts.push(`Color mode: ${colorMode.items[design.colorMode].name}. Navigation: ${navigation.items[design.navigation].name}.`);
  }
  result.summary = parts.join(" ");
  briefItems.push("summary");

  const roles = needs ? [...needs.roles, ...needs.customRoles] : [];
  if (roles.length > 0) {
    result.roles = roles;
    briefItems.push("roles");
  }

  const stack = ownStack(needs);
  if (stack) {
    result.recommendedStack = stack;
    briefItems.push("stack");
  }

  if (security) {
    const w = dict.wizard as unknown as {
      security: { controls: Record<string, { name?: string; desc?: string }> };
    };
    const reqs: string[] = [];
    const coveredChecks = new Set<string>();
    for (const id of security.controls) {
      const def = CONTROL_BY_ID.get(id);
      if (!def) continue;
      const text = w.security.controls[id]?.desc ?? w.security.controls[id]?.name ?? id;
      const name = w.security.controls[id]?.name ?? id;
      reqs.push(`${name}: ${text} (${def.nist}, ${def.iso}${def.ref ? `, ${def.ref}` : ""})`);
      requirementKeys.push(`control:${id}`);
      for (const ch of def.triggers.checks ?? []) coveredChecks.add(ch);
    }
    // Catalog checks not already represented by an active control.
    const checkIds = new Set<string>();
    if (category) for (const ch of category.checks) checkIds.add(ch.id);
    const defs = category ? [...SITE_FEATURES[category.id], ...COMMON_FEATURES] : [...COMMON_FEATURES];
    for (const f of defs) if (features.includes(f.id)) for (const ch of f.checks ?? []) checkIds.add(ch);
    const allChecks = [...(category?.checks ?? []), ...COMMON_CHECKS];
    const checkDef = new Map(allChecks.map((ch) => [ch.id, ch]));
    const checkText = {
      ...(dict.wizard.commonChecks as Record<string, string>),
      ...(category ? ((dict.categories.items as unknown as Record<string, { checks?: Record<string, string> }>)[category.id]?.checks ?? {}) : {}),
    };
    for (const id of checkIds) {
      if (coveredChecks.has(id)) continue;
      const def = checkDef.get(id);
      if (!def) continue;
      reqs.push(`${checkText[id] ?? id} (${def.nist}, ${def.iso})`);
      requirementKeys.push(`check:${id}`);
    }
    if (security.waived.length > 0) {
      const waivedNames = security.waived.map((id) => w.security.controls[id]?.name ?? id).join(", ");
      result.summary += ` Accepted risk (user chose not to implement): ${waivedNames}.`;
    }
    if (reqs.length > 0) {
      result.securityRequirements = reqs;
      briefItems.push("security");
    }
  }

  if (security) {
    result.dataClassification = security.data.length > 0 ? security.data.map((tag) => `${tag}: ${DATA_LABELS[tag] ?? tag}`) : [NO_PERSONAL_DATA];
    briefItems.push("data");
  }

  return { result, briefItems, requirementKeys, requirementCount: result.securityRequirements?.length ?? 0 };
}

/** The texts of `extra` that are neither in `base` nor said twice. */
function withoutRepeats(extra: unknown, base: readonly string[] = []): string[] {
  const seen = new Set(base.map(normalRequirement));
  return (Array.isArray(extra) ? extra : []).filter((text): text is string => {
    if (typeof text !== "string" || !text.trim() || seen.has(normalRequirement(text))) return false;
    seen.add(normalRequirement(text));
    return true;
  });
}

export interface SeedRefresh {
  analysis: Record<string, unknown>;
  /** New requirements when the brief owns security; null means AI owns it (do not touch rows). */
  requirements: RequirementItem[] | null;
  /** New brief stack, null to clear languagePlan, undefined when the stack is not the brief's. */
  stack: Record<string, unknown> | null | undefined;
}

/**
 * Rebuilds the brief-owned Stage 1 parts, followed by the accepted `additions`. Steps marked
 * `ai:*` (except a stack the user has chosen since) and the pending proposal are preserved;
 * legacy projects (no source) are skipped.
 * `known` and `otherTexts` are what assignRequirementIds needs before the result may be stored.
 */
export function refreshSeedAnalysis(
  analysis: Record<string, unknown>,
  seed: SeedOutput,
  known: RequirementRows = { rows: [], mentioned: [] },
  otherTexts?: ReadonlyMap<string, string[]>,
): SeedRefresh | null {
  if (typeof analysis.source !== "string") return null;
  const briefItems = new Set(
    Array.isArray(analysis.briefItems)
      ? (analysis.briefItems as unknown[]).filter((v): v is string => typeof v === "string")
      : [],
  );
  const next: Record<string, unknown> = { ...analysis };
  const seeded = seed.result;

  const apply = (itemKey: string, aiKey: string, dataKey: string, value: unknown) => {
    if (briefItems.has(`ai:${aiKey}`)) return;
    if (value !== undefined) {
      next[dataKey] = value;
      briefItems.add(itemKey);
    } else {
      delete next[dataKey];
      briefItems.delete(itemKey);
    }
  };
  apply("summary", "scope", "summary", seeded.summary);
  apply("roles", "scope", "roles", seeded.roles);
  const additions = (analysis.additions as { requirements?: unknown; data?: unknown } | null | undefined) ?? {};
  const extraData = withoutRepeats(additions.data, seeded.dataClassification);
  const briefData = extraData.length > 0 ? seeded.dataClassification?.filter((d) => d !== NO_PERSONAL_DATA) : seeded.dataClassification;
  apply("data", "data", "dataClassification", extraData.length > 0 ? [...(briefData ?? []), ...extraData] : briefData);

  let stack = seeded.recommendedStack as Record<string, unknown> | null | undefined;
  if (stack) {
    next.recommendedStack = stack;
    briefItems.delete("ai:stack");
    briefItems.add("stack");
  } else if (!briefItems.has("ai:stack") && (briefItems.has("stack") || !briefIsUsed(analysis))) {
    stack = null;
    delete next.recommendedStack;
    briefItems.delete("stack");
  } else {
    // Without a stack in the brief, now or before, a stored one is not the brief's to clear.
    stack = undefined;
  }

  let requirements: RequirementItem[] | null = null;
  if (!briefItems.has("ai:security")) {
    const wanted = [
      ...(seeded.securityRequirements ?? []).map((text, i) => ({ text, key: seed.requirementKeys[i] })),
      ...withoutRepeats(additions.requirements, seeded.securityRequirements).map((text) => ({ text, key: extraRequirementKey(text) })),
    ];
    const assigned = assignRequirementIds(wanted, analysis, known, otherTexts);
    requirements = assigned.requirementItems;
    if (assigned.lastRequirement > 0) next.lastRequirement = assigned.lastRequirement;
    if (requirements.length > 0) {
      next.securityRequirements = requirements.map((it) => it.text);
      next.requirementItems = requirements;
      briefItems.add("security");
    } else {
      delete next.securityRequirements;
      delete next.requirementItems;
      briefItems.delete("security");
    }
  }

  next.briefItems = [...briefItems];
  next.reviewed = false;
  return { analysis: next, requirements, stack };
}
