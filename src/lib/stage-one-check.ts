import en from "@/dictionaries/en.json";
import idDict from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import type { StageResult } from "@/lib/ai/result";
import type { AnalysisCoverage, AnalysisStepId } from "./analysis-coverage";
import { designBrief, parseDesignPrefs } from "./design-prefs";
import { cutText } from "./format";
import { ownStack } from "./language-plan";
import { IDEA_FIELDS, ideaBrief, parseIdea } from "./project-idea";
import { MAX_CUSTOM_ROLES, ROLE_IDS, needsBrief, parseNeeds, relevantRoles } from "./project-needs";
import { normalRequirement } from "./requirement-id";
import { safeFreeText } from "./sanitize";
import { SECURITY_DATA_TAGS, parseSecurity, securityBrief, securityProfile, type SecurityDataTag } from "./security-controls";
import { categoryForTemplate } from "./site-categories";
import { record, strings } from "./stage-one";
import { uxBrief, parseUxPrefs } from "./ux-prefs";
import { projectBrief } from "./project-brief";
import { safeParse } from "./safe-parse";

export const PROPOSAL_STEPS = ["scope", "stack", "security", "data"] as const;
/** Where an accepted suggestion goes: a part of the brief, or the additions of Stage 1 ("requirements" and "data"). */
export const PROPOSAL_TARGETS = [
  "idea.problem", "idea.audience", "idea.value", "idea.successMetric", "idea.mvp",
  "roles", "stack", "dataTags", "requirements", "data",
] as const;
export type ProposalTarget = (typeof PROPOSAL_TARGETS)[number];

export interface ProposalItem {
  id: string;
  step: (typeof PROPOSAL_STEPS)[number];
  target: ProposalTarget;
  value: string | string[] | Record<string, unknown>;
}

export interface AnalysisProposal {
  id: string;
  createdAt: string;
  items: ProposalItem[];
}

export interface BriefProject {
  name: string;
  description: string | null;
  scopeRequirements: string | null;
  uiPreferences: string | null;
  template: string | null;
  features: unknown;
  theme: unknown;
  targets?: unknown;
  outputLanguage?: string;
  needs?: unknown;
  designPrefs?: unknown;
  uxPrefs?: unknown;
  security?: unknown;
  idea?: unknown;
}

export function briefContext(
  project: BriefProject,
  dictEn: Dictionary = en as unknown as Dictionary,
): string {
  const features = Array.isArray(project.features) ? (project.features as string[]) : [];
  const needs = safeParse(() => parseNeeds(project.needs ?? null));
  const design = safeParse(() => parseDesignPrefs(project.designPrefs ?? null));
  const ux = safeParse(() => parseUxPrefs(project.uxPrefs ?? null));
  const security = safeParse(() => parseSecurity(project.security ?? null));
  const idea = safeParse(() => parseIdea(project.idea ?? null));
  const theme = project.theme as { themeId?: string; paletteId?: string } | null;
  const profile = securityProfile({
    template: project.template,
    features,
    ...(needs ? { roles: needs.roles, integrations: needs.integrations } : {}),
    ...(security ? { security: { level: security.level, auth: security.auth, data: security.data, regulations: security.regulations } } : {}),
  });
  return [
    projectBrief({ template: project.template, features: project.features, theme: project.theme, targets: project.targets }, dictEn),
    needsBrief(needs, dictEn),
    designBrief(design, dictEn, theme),
    uxBrief(ux, dictEn),
    securityBrief(security, profile, dictEn, { template: project.template, features }),
    ideaBrief(idea, dictEn),
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Prompt for the user-triggered "fill the gaps with AI" call. Never overwrites the brief. */
export function gapPrompt(
  project: BriefProject,
  coverage: AnalysisCoverage,
  step?: AnalysisStepId,
  dictEn: Dictionary = en as unknown as Dictionary,
): string {
  const features = Array.isArray(project.features) ? (project.features as string[]) : [];
  const needs = safeParse(() => parseNeeds(project.needs ?? null));
  const security = safeParse(() => parseSecurity(project.security ?? null));
  const profile = securityProfile({
    template: project.template,
    features,
    ...(needs ? { roles: needs.roles, integrations: needs.integrations } : {}),
    ...(security ? { security: { level: security.level, auth: security.auth, data: security.data, regulations: security.regulations } } : {}),
  });
  const brief = briefContext(project, dictEn);
  const targetSteps: AnalysisStepId[] = step ? [step] : coverage.missing.length > 0 ? coverage.missing : [];
  const decisions = [
    project.description ? `Description: ${project.description}` : "",
    project.scopeRequirements ? `Scope requirements: ${project.scopeRequirements}` : "",
    brief,
  ]
    .filter(Boolean)
    .join("\n");

  const priorities = profile.controls
    .filter(
      (c) =>
        security &&
        (c.status === "required" || c.status === "recommended") &&
        !security.controls.includes(c.id),
    )
    .map((c) => `${c.id} (${c.status}${security?.waived.includes(c.id) ? ", risk accepted" : ""})`);

  const lines = [
    `Complete the missing Stage 1 (Analysis & Requirements) parts for "${project.name}".`,
    "",
    "ALREADY DECIDED BY THE USER — do not change, do not repeat:",
    decisions,
    "",
    `COMPLETE ONLY THESE: ${targetSteps.length > 0 ? targetSteps.join(", ") : "recommendations"}.`,
    "Return each new part separately so the user can accept or ignore it.",
  ];
  if (targetSteps.includes("security") || targetSteps.length === 0) {
    lines.push(
      "For security needs, return only ADDITIONAL requirements in \"extraRequirements\" (not the full list again).",
    );
    if (priorities.length > 0) {
      lines.push(
        `Priorities: inactive or risk-accepted controls that should be discussed (explain the risk, map nistTask to the control): ${priorities.join(", ")}. Also cover feature-specific threats not covered by any active control. Do not repeat active controls.`,
      );
    }
  }
  if (targetSteps.includes("recommendations") || targetSteps.length === 0) {
    lines.push(
      "Provide AT LEAST 3 specific recommendations for this user's idea, including AT LEAST 1 innovation idea whose title starts with \"[innovation] \". Do not repeat active security controls; focus on inactive/waived controls above and feature-specific threats.",
    );
  }
  lines.push(
    "End with the structured \"stage_result\" JSON block (summary, recommendedStack, securityRequirements, extraRequirements, dataClassification, roles, recommendations).",
  );
  return lines.join("\n");
}

const MAX_IDEA = 500;
const MAX_ROLE = 40;
const MAX_STACK = 60;
/** Per list, for the requirements and the types of data. */
const MAX_TEXTS = 20;
const MAX_TEXT = 300;

/** Every interface language: the model writes in the project's language, which can have changed. */
const LANGUAGES = [en, idDict];

const roleNames = (id: (typeof ROLE_IDS)[number]) => [id, ...LANGUAGES.map((d) => d.wizard.needs.roles.items[id].name)];
/** Equal for two ways to write one role: the id of a built-in role by id or name, else the normalised text. */
export const roleKey = (text: string): string =>
  ROLE_IDS.find((id) => roleNames(id).some((name) => normalRequirement(name) === normalRequirement(text))) ?? normalRequirement(text);

const dataNames = (tag: SecurityDataTag) => [tag, ...LANGUAGES.map((d) => d.wizard.security.data.items[tag].name)].map(normalRequirement);
/** The known type of data whose id or name a text starts with, when what follows it matches `rest`. */
const tagBefore = (text: string, rest: RegExp) => {
  const given = normalRequirement(text);
  return SECURITY_DATA_TAGS.find((tag) => dataNames(tag).some((name) => given.startsWith(name) && rest.test(given.slice(name.length))));
};
/** The known type of data a suggestion starts with. */
const dataTag = (text: string) => tagBefore(text, /^(?![\p{L}\p{N}_])/u);
/** The known type of data a listed text stands for: its name alone, or followed by a description of it. */
const listedTag = (text: string) => tagBefore(text, /^ ?(?:[:(]|$)/);
/** The known type of data a text is the id or name of, and nothing more: a description can say more than the type does. */
export const namedDataTag = (text: string) => SECURITY_DATA_TAGS.find((tag) => dataNames(tag).includes(normalRequirement(text)));

/** A stored column; undefined when it holds something that cannot be read. */
function readColumn<T>(raw: unknown, parse: (raw: unknown) => T | null): T | null | undefined {
  const read = safeParse(() => ({ value: parse(raw) }));
  return read ? read.value : undefined;
}

/**
 * The parts of the brief a suggestion can change, and `take`: whether a suggestion has a place there. One that has uses it up,
 * so the next must fit beside it. A column that cannot be read has no place, because writing it would replace what is stored.
 */
export function briefPlaces(project: Pick<BriefProject, "template" | "idea" | "needs" | "security">) {
  const idea = readColumn(project.idea, parseIdea);
  const needs = readColumn(project.needs, parseNeeds);
  const security = readColumn(project.security, (raw) => parseSecurity(raw));
  const offered: readonly string[] = relevantRoles(categoryForTemplate(project.template)?.id ?? null);

  const ideas = new Set<string>(IDEA_FIELDS.filter((field) => idea?.[field]).map((field) => `idea.${field}`));
  const roles = new Set([...(needs?.roles ?? []), ...(needs?.customRoles ?? [])].map(roleKey));
  let customRoles = needs?.customRoles.length ?? 0;
  let hasStack = ownStack(needs) !== null;
  const data = new Set<string>(security?.data);

  const take = (target: ProposalTarget, text = ""): boolean => {
    switch (target) {
      case "requirements":
        return true;
      case "data":
        // The known types belong to the security choices, unless there are none to add one to.
        return !dataTag(text) || security === null;
      case "dataTags":
        if (!security || data.has(text)) return false;
        data.add(text);
        return true;
      case "stack":
        if (needs === undefined || hasStack) return false;
        hasStack = true;
        return true;
      case "roles": {
        const custom = !offered.includes(text);
        if (needs === undefined || roles.has(roleKey(text)) || (custom && customRoles >= MAX_CUSTOM_ROLES)) return false;
        roles.add(roleKey(text));
        if (custom) customRoles++;
        return true;
      }
      default:
        if (idea === undefined || ideas.has(target)) return false;
        ideas.add(target);
        return true;
    }
  };
  return { idea, needs, security, offered, take };
}

/** Control characters, of which Postgres refuses NUL, and halves of surrogate pairs, which it refuses as well. */
const UNSTORABLE = /\p{Cs}|[^\P{Cc}\s]/gu;
export const storableText = (text: string): string => text.replace(UNSTORABLE, "");
const VISIBLE = /[^\p{Cc}\p{Cf}\p{Z}\p{DI}\u2800]/u;

/**
 * Text from the model as the brief may hold it: on one line, not too long and "" when nothing in it can be seen.
 * Null when a user could not have saved it either.
 */
function modelText(target: ProposalTarget, raw: string, max: number): string | null {
  try {
    // Checked again once cut: that can leave words that mean something else.
    const text = safeFreeText(cutText(safeFreeText(storableText(raw)).replace(/\s+/g, " "), max));
    return VISIBLE.test(text) ? text : "";
  } catch {
    console.warn(`[stage-one-check] dropped a suggestion for ${target}: rejected by the prompt check`);
    return null;
  }
}

const STACK_SOURCES = { language: ["languages", "language"], framework: ["framework", "frameworks"], database: ["database", "databases"] };

/** The model's stack in the fields of the brief; null when nothing fits them or one of them is refused. */
function modelStack(raw: unknown): Record<string, string> | null {
  const given = record(raw);
  const stack: Record<string, string> = {};
  for (const [field, sources] of Object.entries(STACK_SOURCES)) {
    const named = sources.map((source) => strings(given[source]).map((v) => v.trim()).filter(Boolean).join(", ")).find(Boolean);
    const text = named && modelText("stack", named, MAX_STACK);
    if (text === null) return null;
    if (text) stack[field] = text;
  }
  return Object.keys(stack).length > 0 ? stack : null;
}

/** The texts that are not known yet, each once. */
function newTexts(target: ProposalTarget, given: readonly string[], known: readonly string[]): string[] {
  const seen = new Set(known.map(normalRequirement));
  const out: string[] = [];
  for (const raw of given) {
    if (out.length === MAX_TEXTS) break;
    const text = modelText(target, raw, MAX_TEXT);
    if (!text || seen.has(normalRequirement(text))) continue;
    seen.add(normalRequirement(text));
    out.push(text);
  }
  return out;
}

/** Names a suggestion by what it says, so an id on an open screen can never come to mean another one. */
function suggestionId({ target, value }: Pick<ProposalItem, "target" | "value">): string {
  // Postgres does not keep the order of the stack's fields.
  const text = typeof value === "object" && !Array.isArray(value)
    ? Object.entries(value).map(([field, v]) => `${field}=${v}`).sort().join("|")
    : [value].flat().join("|");
  return `${target}:${normalRequirement(text)}`;
}

const MAX_OPEN = 40;

/** The open suggestions with those of another reply under them, each once; when there are too many the oldest stay. */
export function mergeSuggestions(open: readonly ProposalItem[], fresh: readonly ProposalItem[]): ProposalItem[] {
  const known = new Set(open.map(suggestionId));
  return [...open, ...fresh.filter((item) => !known.has(suggestionId(item)))].slice(0, MAX_OPEN);
}

/** What a Stage 1 AI result adds to the brief, as separate suggestions. Nothing is changed until the user accepts one. */
export function classifyProposal(project: BriefProject, analysis: Record<string, unknown>, result: StageResult): ProposalItem[] {
  const { security, offered, take } = briefPlaces(project);
  const additions = record(analysis.additions);
  const items: ProposalItem[] = [];
  const add = (step: ProposalItem["step"], target: ProposalTarget, value: string | Record<string, string>) => {
    if (take(target, typeof value === "string" ? value : undefined)) items.push({ id: suggestionId({ target, value }), step, target, value });
  };

  for (const field of IDEA_FIELDS) {
    const text = modelText(`idea.${field}`, result.idea?.[field] ?? "", MAX_IDEA);
    if (text) add("scope", `idea.${field}`, text);
  }
  for (const raw of result.roles ?? []) {
    const text = modelText("roles", raw, MAX_ROLE);
    // A built-in role the site type does not offer becomes a role of the user's own, as in the wizard.
    if (text) add("scope", "roles", offered.includes(roleKey(text)) ? roleKey(text) : text);
  }

  // One that did not come from the brief stays, so there is nothing to choose.
  const stackStays = Object.keys(record(analysis.recommendedStack)).length > 0 && !strings(analysis.briefItems).includes("stack");
  const stack = stackStays ? null : modelStack(result.recommendedStack);
  if (stack) add("stack", "stack", stack);

  const requirements = [...(result.extraRequirements ?? []), ...(result.securityRequirements ?? [])];
  for (const text of newTexts("requirements", requirements, [...strings(analysis.securityRequirements), ...strings(additions.requirements)])) {
    add("security", "requirements", text);
  }
  const knownData = [...strings(analysis.dataClassification), ...strings(additions.data)];
  const listed = new Set(knownData.map(listedTag));
  for (const text of newTexts("data", result.dataClassification ?? [], knownData)) {
    const tag = dataTag(text);
    if (/^none\b/i.test(text)) continue;
    if (tag && security !== null) add("data", "dataTags", tag);
    // Without security choices only the list itself tells whether a type is there already.
    else if (!tag || !listed.has(tag)) {
      add("data", "data", text);
      listed.add(listedTag(text));
    }
  }
  return items;
}
