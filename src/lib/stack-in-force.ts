import en from "@/dictionaries/en.json";
import idDict from "@/dictionaries/id.json";
import { refreshedRequirements } from "./brief-view";
import { cutText } from "./format";
import type { Dictionary } from "./i18n";
import { ownStack, stackInForce } from "./language-plan";
import { parseNeeds, type ProjectNeeds } from "./project-needs";
import { safeParse } from "./safe-parse";
import { isBriefFirst, record, strings } from "./stage-one";

interface StackedProject {
  globalSpec: unknown;
  languagePlan: unknown;
  scopeRequirements: string | null;
  template: string | null;
  features: unknown;
  targets?: unknown;
  needs?: unknown;
  designPrefs?: unknown;
  uxPrefs?: unknown;
  security?: unknown;
}

const DICTS = [en, idDict] as unknown as Dictionary[];
/** The limit of a brief's own field. */
const MAX_FIELD = 60;

/** A stack in the fields of the brief; one the AI chose can have a list of languages. Without any when it fits none of them. */
function briefStack(stack: Record<string, unknown>): ProjectNeeds["stack"] {
  const fields = { language: [...strings(stack.language), ...strings(stack.languages)], framework: strings(stack.framework), database: strings(stack.database), hosting: strings(stack.hosting) };
  return { mode: "custom", ...Object.fromEntries(Object.entries(fields).flatMap(([field, names]) => (names.length > 0 ? [[field, cutText(names.join(", "), MAX_FIELD)]] : []))) };
}

/**
 * The project as everything after Stage 1 may see it: its Stage 1, its needs and its automatic requirements text name the
 * stack in force. Nothing is stored. The user's own words stay, and so does a project from before the brief.
 */
export function withStackInForce<T extends StackedProject>(project: T): T {
  const { analysis } = record(project.globalSpec);
  const stack = isBriefFirst(analysis) ? stackInForce(project) : null;
  if (!stack || Object.keys(stack).length === 0) return project;
  const followed = { ...project, globalSpec: { ...record(project.globalSpec), analysis: { ...record(analysis), recommendedStack: stack } } };
  const needs = safeParse(() => parseNeeds(project.needs ?? null));
  if (!needs) return followed;
  const wanted = briefStack(stack);
  const own = ownStack(needs);
  if (own && JSON.stringify(ownStack({ stack: wanted })) === JSON.stringify(own)) return followed;
  // A text the brief could not hold must not cost the other needs: the stack is then named by Stage 1 alone.
  const readable = safeParse(() => parseNeeds({ ...needs, stack: wanted })) !== null;
  followed.needs = { ...needs, stack: readable ? wanted : { mode: "custom" } };
  // A brief that left the stack open says nothing about one in its requirements.
  if (own) followed.scopeRequirements = refreshedRequirements(project.scopeRequirements ?? "", project, followed, DICTS, true) || project.scopeRequirements;
  return followed;
}
