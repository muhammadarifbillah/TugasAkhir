import en from "@/dictionaries/en.json";
import idDict from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import type { StageResult } from "@/lib/ai/result";
import type { AnalysisStepId } from "./analysis-coverage";
import { designBrief, parseDesignPrefs } from "./design-prefs";
import { cutText } from "./format";
import { ownStack } from "./language-plan";
import { IDEA_FIELDS, ideaBrief, parseIdea } from "./project-idea";
import { MAX_CUSTOM_ROLES, ROLE_IDS, needsBrief, parseNeeds, relevantRoles } from "./project-needs";
import { normalRequirement, storedRequirementItems } from "./requirement-id";
import { safeFreeText, sanitizePrompt } from "./sanitize";
import { SECURITY_CONTROLS, SECURITY_DATA_TAGS, parseSecurity, securityBrief, securityProfile, type SecurityDataTag } from "./security-controls";
import { categoryForTemplate } from "./site-categories";
import { EARLIER_WORDS, seedWords } from "./seed-words";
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
  /** How often a later reply offered it again while it was open. */
  repeats?: number;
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

/** The security choices of a brief and the controls they call for. */
function securityOf(project: Pick<BriefProject, "template" | "features" | "needs" | "security">) {
  const features = Array.isArray(project.features) ? (project.features as string[]) : [];
  const needs = safeParse(() => parseNeeds(project.needs ?? null));
  const security = safeParse(() => parseSecurity(project.security ?? null));
  const profile = securityProfile({
    template: project.template,
    features,
    ...(needs ? { roles: needs.roles, integrations: needs.integrations } : {}),
    ...(security ? { security: { level: security.level, auth: security.auth, data: security.data, regulations: security.regulations } } : {}),
  });
  return { features, needs, security, profile };
}

export function briefContext(
  project: BriefProject,
  dictEn: Dictionary = en as unknown as Dictionary,
): string {
  const { features, needs, security, profile } = securityOf(project);
  const design = safeParse(() => parseDesignPrefs(project.designPrefs ?? null));
  const ux = safeParse(() => parseUxPrefs(project.uxPrefs ?? null));
  const idea = safeParse(() => parseIdea(project.idea ?? null));
  const theme = project.theme as { themeId?: string; paletteId?: string } | null;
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

/** The brief a check judges, as its system prompt gives it. The check holds until this changes; the project's name says nothing about it. */
export const checkedBrief = (project: BriefProject): string =>
  JSON.stringify([project.description || "", project.scopeRequirements || "", project.uiPreferences || "", briefContext(project)]);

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

const controlNames = (dict: unknown) => (dict as Dictionary).wizard.security.controls as Record<string, { name: string; desc: string }>;
/** Codes behind a requirement: "(PW.5.1, A.8.5)", "[A.8.5]" or a control's id. */
const TRAILING_CODES = /(?:\s*[([](?:[a-z]{1,2}\.\d|(?:security\.control\.)?[a-z]+\.[a-z]{3})[^()[\]]*[)\]])+\.?\s*$/i;
/** Equal for the ways to write one control: list and emphasis marks, codes at the end and a last full stop do not count. */
const controlKey = (text: string): string =>
  normalRequirement(text.replace(/[*`]|__/g, "").replace(/^\s*(?:[-•–]|\d+[.)])\s+/, "").replace(TRAILING_CODES, ""))
    .replace(/^security\.control\./, "")
    .replace(/\.$/, "");
/** The controls of the wizard by id, by name, and by name and description. */
const CONTROL_KEYS = new Set(
  LANGUAGES.flatMap((dict) =>
    SECURITY_CONTROLS.flatMap(({ id }) => {
      const { name, desc } = controlNames(dict)[id];
      return [id, name, `${name}: ${desc}`].map(controlKey);
    }),
  ),
);

const dataNames = (tag: SecurityDataTag) => [tag, ...LANGUAGES.map((d) => d.wizard.security.data.items[tag].name)].map(normalRequirement);
/** The known type of data whose id or name a text starts with, when what follows it matches `rest`. */
const tagBefore = (text: string, rest: RegExp) => {
  const given = normalRequirement(text);
  return SECURITY_DATA_TAGS.find((tag) => dataNames(tag).some((name) => given.startsWith(name) && rest.test(given.slice(name.length))));
};
/** The known type of data a suggestion starts with. */
const dataTag = (text: string) => tagBefore(text, /^(?![\p{L}\p{N}_])/u);
/** The known type of data a listed text stands for: its name alone, or followed by a description of it. */
export const listedTag = (text: string) => tagBefore(text, /^ ?(?:[:(]|$)/);

const SEED_WORDS = [EARLIER_WORDS, ...LANGUAGES.map((dict) => seedWords(dict as unknown as Dictionary))];
/** Texts that stand for a known type of data, or for none, and say nothing more: ids, names and the brief's own lines in every wording. */
const DATA_LINES = new Map<string, SecurityDataTag | "none">([
  ...SECURITY_DATA_TAGS.flatMap((tag) => [...dataNames(tag), ...SEED_WORDS.map((words) => words.dataLine(tag))].map((text) => [normalRequirement(text), tag] as const)),
  ...SEED_WORDS.map((words) => [normalRequirement(words.noData), "none"] as const),
]);
export const dataLineTag = (text: string) => DATA_LINES.get(normalRequirement(text));
const saysNoData = (text: string) => /^none\b/i.test(text) || dataLineTag(text) === "none";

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

/** Whether Stage 1 holds a stack that did not come from the brief: it stays, so there is nothing to choose. */
const keepsStack = (analysis: Record<string, unknown>) =>
  Object.keys(record(analysis.recommendedStack)).length > 0 && !strings(analysis.briefItems).includes("stack");

/** Roles only Stage 1 of a project from before the brief has: the AI wrote them, and they stay beside the brief's. */
const ownAiRoles = (analysis: Record<string, unknown>) =>
  strings(analysis.briefItems).includes("ai:scope") ? strings(analysis.aiRoles ?? analysis.roles) : [];

/** The choices a recommendation can name as its `basis`: a chosen value by its id, a text or single choice by its field. */
export function basisValues(project: Pick<BriefProject, "template" | "description" | "scopeRequirements" | "features" | "targets" | "needs" | "uxPrefs" | "security" | "idea">): string[] {
  const [needs, ux, security, idea] = [project.needs, project.uxPrefs, project.security, project.idea].map(record);
  const each = (prefix: string, values: unknown) => strings(values).map((value) => `${prefix}.${value}`);
  const filled = (prefix: string, from: Record<string, unknown>, fields: readonly string[]) =>
    fields.filter((field) => strings(from[field]).length > 0).map((field) => `${prefix}.${field}`);
  // Also the ones left off: a finding can be about what is missing.
  const chosen = securityOf(project);
  const controls = new Set([...strings(security.controls), ...strings(security.waived), ...(chosen.security ? chosen.profile.controls.map((c) => c.id) : [])]);
  return [
    "stack",
    ...(project.description ? ["description"] : []),
    ...(project.scopeRequirements ? ["requirements"] : []),
    ...each("targets", project.targets),
    ...each("feature", project.features),
    ...each("needs.roles", needs.roles),
    ...filled("needs", needs, ["customRoles"]),
    ...each("needs.integrations", needs.integrations),
    ...filled("needs.scale", record(needs.scale), ["users", "release"]),
    ...filled("ux", ux, ["primaryGoal"]),
    ...each("ux.flows", ux.flows),
    ...filled("security", security, ["level", "retention"]),
    ...each("security.auth", security.auth),
    ...each("security.data", security.data),
    ...each("security.regulations", security.regulations),
    ...each("security.ops", security.ops),
    ...each("security.control", [...controls]),
    ...filled("idea", idea, IDEA_FIELDS),
  ];
}

/** What a check can ask for, by the keys of the stage result. */
export const CHECK_KEYS = ["idea", "roles", "recommendedStack", "extraRequirements", "dataClassification", "recommendations"] as const;

/** What the user left off, and what Stage 1 holds besides the brief's own controls, checks, types of data and roles. */
export function stageOneExtras(project: BriefProject, analysis: Record<string, unknown>, dict: Dictionary) {
  const { security, profile } = securityOf(project);
  const additions = record(analysis.additions);
  const fromBrief = new Set(storedRequirementItems(analysis).filter((it) => /^(control|check):/.test(it.key ?? "")).map((it) => it.text));
  // Only a list an earlier version left to the AI says more than the brief and the additions do.
  const aiData = strings(analysis.briefItems).includes("ai:data") ? strings(analysis.dataClassification) : [];
  const inBrief = (text: string) => saysNoData(text) || SECURITY_DATA_TAGS.some((tag) => tag === listedTag(text) && security?.data.includes(tag));
  const once = (...lists: unknown[]) => [...new Set(lists.flatMap(strings))];
  return {
    leftOff: security ? profile.controls.filter(({ id }) => !security.controls.includes(id)).map(({ id }) => ({ id, name: controlNames(dict)[id].name })) : [],
    requirements: once(strings(analysis.securityRequirements).filter((text) => !fromBrief.has(text)), additions.requirements),
    data: once(aiData.filter((text) => !inBrief(text)), additions.data),
    roles: once(ownAiRoles(analysis)),
  };
}

/** What the brief leaves to the AI. */
export function openParts(project: BriefProject, analysis: Record<string, unknown>) {
  const { take } = briefPlaces(project);
  return { emptyIdea: IDEA_FIELDS.filter((field) => take(`idea.${field}`)), stackIsOpen: !keepsStack(analysis) && take("stack") };
}

/** The keys a reply to this check must have to count as a full answer; of a whole check, the findings. */
export function checkNeeds(project: BriefProject, analysis: Record<string, unknown>, step?: AnalysisStepId): (typeof CHECK_KEYS)[number][] {
  const { emptyIdea, stackIsOpen } = openParts(project, analysis);
  switch (step) {
    case "scope":
      return emptyIdea.length > 0 ? ["idea", "roles"] : ["roles"];
    case "stack":
      return stackIsOpen ? ["recommendedStack"] : ["recommendations"];
    case "security":
      return ["extraRequirements"];
    case "data":
      return ["dataClassification"];
    default:
      return ["recommendations"];
  }
}

export const MAX_FINDINGS = 30;
export const MAX_TITLE = 120;
const shortTitle = (title: string) => cutText(title.replace(/\s+/g, " ").trim(), MAX_TITLE);

/** The English name of a project's language, for a prompt: a code like "id" can be read as a word. */
export const languageName = (code: string | undefined): string =>
  safeParse(() => new Intl.DisplayNames(["en"], { type: "language" }).of(code || "en") ?? null) ?? "English";

/**
 * Prompt for the check the user asks for, of the whole brief or of one part. The AI judges the choices together and
 * suggests only what the brief leaves open, in the form classifyProposal reads. The brief itself is in the system prompt;
 * `findings` are the titles of those that stay whatever the check finds.
 */
export function checkPrompt(
  project: BriefProject,
  analysis: Record<string, unknown>,
  step?: AnalysisStepId,
  findings: readonly string[] = [],
  dictEn: Dictionary = en as unknown as Dictionary,
): string {
  const { emptyIdea, stackIsOpen } = openParts(project, analysis);
  const { leftOff, requirements, data, roles } = stageOneExtras(project, analysis, dictEn);
  const listed = (title: string, texts: readonly string[]) => {
    const once = [...new Set(strings(texts))];
    return once.length > 0 ? [`${title}:`, ...once.map((text) => `- ${text}`)] : [];
  };
  const there = [
    ...(leftOff.length > 0 ? [`Controls the user left off: ${leftOff.map(({ name }) => name).join(", ")}.`] : []),
    ...listed("Other requirements", requirements),
    ...listed("Other types of data", data),
    ...listed("Other user roles", roles),
    ...listed("Findings", findings.slice(0, MAX_FINDINGS).map(shortTitle)),
  ];
  const language = languageName(project.outputLanguage);

  const recommendations = [
    '- "recommendations": findings about combinations of choices, conflicts between them and the threats that follow. Always include this key, as [] when there is nothing to report.',
    "Do not comment on a choice only because another option is more common. Raise it only when it conflicts with another choice or creates a security risk, and name both choices.",
    `In "basis" name the choices a finding is about, copied exactly from this list: ${basisValues(project).join(", ")}.`,
    'Add at most one idea titled "[innovation] …", only when it clearly fits this project.',
  ];
  const asked: Record<AnalysisStepId, string[]> = {
    scope: [
      emptyIdea.length > 0
        ? `- "idea": an object with only the fields that are empty in the brief: ${emptyIdea.join(", ")}. At most ${MAX_IDEA} characters each. Leave out a field the brief says too little about.`
        : 'No idea field is open. Never return "idea".',
      `- "roles": only user roles the project needs and the brief does not have, at most ${MAX_ROLE} characters each.`,
    ],
    stack: stackIsOpen
      ? [`- "recommendedStack": { "languages": string[], "framework", "database" }, at most ${MAX_STACK} characters each, because the brief leaves the stack to you.`]
      : recommendations,
    security: [`- "extraRequirements": only additional security requirements, one per entry, at most ${MAX_TEXT} characters each, none that is already there.`],
    data: [
      `- "dataClassification": only types of data the project handles and the brief does not list, at most ${MAX_TEXT} characters each. Start an entry with one of these ids and a colon when it is that type: ${SECURITY_DATA_TAGS.join(", ")}.`,
    ],
    recommendations,
  };

  return sanitizePrompt(
    [
      `Check the Stage 1 (Analysis & Requirements) brief of "${project.name}"${step ? `, only this part: ${step}` : ""}.`,
      "You are reviewing decisions the user already made. Judge them together; do not repeat or re-recommend any single choice.",
      "The project description, the requirements and the wizard brief in your instructions are those decisions: do not change or repeat them.",
      ...(keepsStack(analysis) ? [`Stack in use: ${Object.values(record(analysis.recommendedStack)).flatMap(strings).join(", ")}.`] : []),
      "",
      "ALREADY THERE — never return one of these again, also not in other words:",
      "Every security control and security check of the brief is known, whether it is active, switched off or accepted as a risk. Never return one as a requirement, also not in other words. A finding may still discuss a risky combination with one.",
      ...there,
      "",
      "RETURN ONLY:",
      ...(step ? asked[step] : [...new Set(Object.values(asked).flat())]),
      ...(stackIsOpen ? [] : ["The stack is decided. Never return recommendedStack."]),
      "An empty list is a valid answer. Do not invent findings.",
      `Write every text in ${language}; keys and ids stay as they are.`,
      'End with the structured "stage_result" JSON block: one object with exactly the keys asked for here at its top level, not inside another key, each [] when there is nothing for it.',
    ].join("\n"),
  );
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

/**
 * The open suggestions with those of another reply under them, each once; when there are too many the oldest stay.
 * `replaced` are the ones a check started from: they go, unless this or another reply has offered them again since.
 */
export function mergeSuggestions(
  open: readonly ProposalItem[],
  fresh: readonly ProposalItem[],
  replaced: readonly Pick<ProposalItem, "id" | "repeats">[] = [],
): ProposalItem[] {
  const offered = new Set(fresh.map(suggestionId));
  const known = new Set(open.map(suggestionId));
  const kept = open
    .map((item) => (offered.has(suggestionId(item)) ? { ...item, repeats: (item.repeats ?? 0) + 1 } : item))
    .filter((item) => !replaced.some((r) => r.id === item.id && r.repeats === item.repeats));
  return [...kept, ...fresh.filter((item) => !known.has(suggestionId(item)))].slice(0, MAX_OPEN);
}

/** What a Stage 1 AI result adds to the brief, as separate suggestions. Nothing is changed until the user accepts one. */
export function classifyProposal(project: BriefProject, analysis: Record<string, unknown>, result: StageResult): ProposalItem[] {
  const { security, offered, take } = briefPlaces(project);
  const additions = record(analysis.additions);
  const stageOneRoles = new Set(ownAiRoles(analysis).map(roleKey));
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
    if (text && !stageOneRoles.has(roleKey(text))) add("scope", "roles", offered.includes(roleKey(text)) ? roleKey(text) : text);
  }

  const stack = keepsStack(analysis) ? null : modelStack(result.recommendedStack);
  if (stack) add("stack", "stack", stack);

  const requirements = [...(result.extraRequirements ?? []), ...(result.securityRequirements ?? [])].filter((text) => !CONTROL_KEYS.has(controlKey(storableText(text))));
  for (const text of newTexts("requirements", requirements, [...strings(analysis.securityRequirements), ...strings(additions.requirements)])) {
    add("security", "requirements", text);
  }
  const knownData = [...strings(analysis.dataClassification), ...strings(additions.data)];
  const listed = new Set(knownData.map(listedTag));
  for (const text of newTexts("data", result.dataClassification ?? [], knownData)) {
    const tag = dataTag(text);
    if (saysNoData(text)) continue;
    if (tag && security !== null) add("data", "dataTags", tag);
    // Without security choices only the list itself tells whether a type is there already.
    else if (!tag || !listed.has(tag)) {
      add("data", "data", text);
      listed.add(listedTag(text));
    }
  }
  return items;
}
