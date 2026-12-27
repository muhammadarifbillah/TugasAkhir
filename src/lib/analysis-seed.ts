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
import { seedWords, type SeedWords } from "./seed-words";
import { briefIsUsed, record, strings } from "./stage-one";
import { dataLineTag, listedTag, roleKey } from "./stage-one-check";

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
  /** The choices and texts behind the summary, by their path in ResolvedWizard.meta. */
  scopeValues?: Record<string, string[]>;
}

const summaryOpening = (name: string) => `${name} — `;

/** A seeded summary under the project's new name; null when it does not open the way seedAnalysis writes it. */
export function renamedSummary(summary: unknown, from: string, to: string): string | null {
  const opening = summaryOpening(from);
  return typeof summary === "string" && summary.startsWith(opening) ? summaryOpening(to) + summary.slice(opening.length) : null;
}

/**
 * A stored summary under this name, whatever name it opens with; `current` is the seeded summary under it.
 * Null when the site type sentence that follows the name in a seeded summary is not there.
 */
export function summaryUnder(name: string, stored: unknown, current: unknown): string | null {
  const opening = summaryOpening(name);
  if (typeof stored !== "string" || typeof current !== "string" || !current.startsWith(opening)) return null;
  const body = summaryOpening("") + current.slice(opening.length);
  const at = stored.indexOf(body.slice(0, body.indexOf(".") + 1));
  return at < 0 ? null : name + stored.slice(at);
}

/** Builds the deterministic Stage 1 draft from the wizard brief, without any AI call. */
export function seedAnalysis(project: SeedProject, dict: Dictionary, words: SeedWords = seedWords(dict)): SeedOutput {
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
  if (idea?.problem) parts.push(`${words.problem}: ${idea.problem}.`);
  if (idea?.audience) parts.push(`${words.audience}: ${idea.audience}.`);
  if (idea?.value) parts.push(`${words.value}: ${idea.value}.`);
  if (platforms.length > 0) parts.push(`${words.platforms}: ${platforms.join(", ")}.`);
  if (mvpNames.length > 0) parts.push(`${words.features}: ${mvpNames.join(", ")}.`);
  if (laterNames.length > 0) parts.push(`${words.later}: ${laterNames.join(", ")}.`);
  if (ux?.primaryGoal) parts.push(`${words.goal}: ${words.goalName(ux.primaryGoal)}.`);
  if (design) {
    const { colorMode, navigation } = dict.wizard.design;
    parts.push(`${words.colorMode}: ${colorMode.items[design.colorMode].name}. ${words.navigation}: ${navigation.items[design.navigation].name}.`);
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
      result.summary += ` ${words.waived}: ${waivedNames}.`;
    }
    if (reqs.length > 0) {
      result.securityRequirements = reqs;
      briefItems.push("security");
    }
  }

  if (security) {
    result.dataClassification = security.data.length > 0 ? security.data.map(words.dataLine) : [words.noData];
    briefItems.push("data");
  }

  const known = (id: string) => category !== null && byId.has(id);
  // Not the name: Stage 1 follows it without asking.
  const scopeValues = {
    outputLanguage: strings(project.outputLanguage),
    description: strings(project.description?.trim()),
    "idea.problem": strings(idea?.problem),
    "idea.audience": strings(idea?.audience),
    "idea.value": strings(idea?.value),
    targets: normalizeTargets(project.targets),
    features: features.filter((f) => known(f) && !later.has(f)),
    "needs.laterFeatures": features.filter((f) => known(f) && later.has(f)),
    "ux.primaryGoal": strings(ux?.primaryGoal),
    "design.colorMode": strings(design?.colorMode),
    "design.navigation": strings(design?.navigation),
    "security.waived": strings(security?.waived),
  };
  return { result, briefItems, requirementKeys, requirementCount: result.securityRequirements?.length ?? 0, scopeValues };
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

/** The texts about data that none of the brief's own `lines` says, in whichever wording. */
function withoutSaidData(extra: unknown, lines: readonly string[] = []): string[] {
  const said = ["none", ...lines.map(listedTag)];
  return withoutRepeats(extra, lines).filter((text) => {
    const tag = dataLineTag(text);
    return !tag || !said.includes(tag);
  });
}

/** Accepted suggestions the brief itself has no field for. */
export interface BriefAdditions {
  requirements: string[];
  data: string[];
}
export const NO_ADDITIONS: BriefAdditions = { requirements: [], data: [] };

/**
 * Stage 1 with these additions and without the `removed` ones, to be refreshed from the brief. Lists an earlier version
 * left to the AI (`ai:*`) follow the brief again from here on: what none of `seeds`, the same brief in every language, says
 * stays as an addition.
 */
export function withAdditions(
  analysis: Record<string, unknown>,
  added: BriefAdditions,
  seeds: readonly SeedOutput[],
  removed: BriefAdditions = NO_ADDITIONS,
): Record<string, unknown> {
  const briefItems = strings(analysis.briefItems);
  const stored = record(analysis.additions);
  const requirements = briefItems.includes("ai:security") ? withoutRepeats(analysis.securityRequirements, seeds.flatMap((s) => s.result.securityRequirements ?? [])) : [];
  const data = briefItems.includes("ai:data") ? withoutSaidData(analysis.dataClassification, seeds.flatMap((s) => s.result.dataClassification ?? [])) : [];
  return {
    ...analysis,
    briefItems: briefItems.filter((item) => item !== "ai:security" && item !== "ai:data"),
    additions: {
      requirements: withoutRepeats([...strings(stored.requirements), ...requirements, ...added.requirements], removed.requirements),
      data: withoutRepeats([...strings(stored.data), ...data, ...added.data], removed.data),
    },
  };
}

/**
 * Stage 1 with the AI's own roles named apart (`aiRoles`), where an earlier version kept them in one list with the brief's.
 * `project` is the brief that list was shown beside, from before any edit: a role it does not have came from the AI.
 */
export function withOwnAiRoles(analysis: Record<string, unknown>, project: Pick<SeedProject, "needs">): Record<string, unknown> {
  if (!strings(analysis.briefItems).includes("ai:scope") || Array.isArray(analysis.aiRoles)) return analysis;
  const inBrief = new Set(briefRoles(project).map(roleKey));
  return { ...analysis, aiRoles: strings(analysis.roles).filter((role) => !inBrief.has(roleKey(role))) };
}

function briefRoles(project: Pick<SeedProject, "needs">): string[] {
  const needs = record(project.needs);
  return [...strings(needs.roles), ...strings(needs.customRoles)];
}

/** The brief's roles followed by the AI's own, each once. */
function withAiRoles(roles: readonly string[], analysis: Record<string, unknown>): string[] {
  const all = [...roles, ...strings(analysis.aiRoles ?? analysis.roles)];
  return all.filter((role, i) => all.findIndex((other) => roleKey(other) === roleKey(role)) === i);
}

/**
 * An approved Stage 1 about to wait for a changed brief. Its list of roles beside an AI summary can be older than the brief
 * it was approved with, so `approvedRoles` remembers what that brief, the one in `project`, gave.
 */
export function withApprovedRoles(analysis: Record<string, unknown>, project: Pick<SeedProject, "needs">): Record<string, unknown> {
  return strings(analysis.briefItems).includes("ai:scope") ? { ...analysis, approvedRoles: withAiRoles(briefRoles(project), analysis) } : analysis;
}

/**
 * Stage 1 with the choices behind its summary, for one from before they were kept beside it: those of the brief in `seeded`
 * that gives this very summary, under whichever name. Without one it stays as it is.
 */
export function withScopeValues(analysis: Record<string, unknown>, name: string, seeded: readonly (SeedRefresh | null)[]): Record<string, unknown> {
  if (analysis.scopeValues) return analysis;
  const source = seeded.find((r) => r && summaryUnder(name, analysis.summary, r.analysis.summary) === r.analysis.summary)?.analysis.scopeValues;
  return source ? { ...analysis, scopeValues: source } : analysis;
}

/** Whether the brief gives the roles again that it gave at the approval, however they are written. */
export function rolesAsApproved(stored: Record<string, unknown>, refreshed: Record<string, unknown>): boolean {
  const keys = (roles: unknown) => [...new Set(strings(roles).map(roleKey))].sort().join("\n");
  return keys(stored.approvedRoles ?? stored.roles) === keys(refreshed.roles);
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
  delete next.scopeValues;
  if (seed.scopeValues && !briefItems.has("ai:scope")) next.scopeValues = seed.scopeValues;
  apply("roles", "scope", "roles", seeded.roles);
  if (briefItems.has("ai:scope")) {
    // Beside a summary the AI wrote stay the roles it added; the brief's own come and go with the brief.
    next.roles = withAiRoles(seeded.roles ?? [], analysis);
  }

  // An addition leaves once the brief says the same itself, in whichever language it was written.
  const stored = record(analysis.additions);
  const additions = {
    requirements: withoutRepeats(stored.requirements, [...(seeded.securityRequirements ?? []), ...[...(otherTexts?.values() ?? [])].flat()]),
    data: withoutSaidData(stored.data, seeded.dataClassification),
  };
  if (analysis.additions) next.additions = additions;
  const extraData = additions.data;
  const briefData = extraData.length > 0 ? seeded.dataClassification?.filter((d) => dataLineTag(d) !== "none") : seeded.dataClassification;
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
      ...additions.requirements.map((text) => ({ text, key: extraRequirementKey(text) })),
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
