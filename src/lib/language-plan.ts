import type { ProjectNeeds } from "./project-needs";

/** Project.languagePlan: the stack to build with, and whether the user or the AI chose it. */
export interface LanguagePlan {
  recommendedStack: Record<string, unknown>;
  securityRequirements: string[];
  decidedByUser: boolean;
}

const STACK_FIELDS = ["language", "framework", "database", "hosting"] as const;

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []);

/** The stack fields that are filled in; null when none is. */
function filled(stack: Record<string, unknown>): Record<string, unknown> | null {
  const fields = STACK_FIELDS.filter((field) => typeof stack[field] === "string" && stack[field]);
  return fields.length > 0 ? Object.fromEntries(fields.map((field) => [field, stack[field]])) : null;
}

/** What the user filled in for a stack of their own; null when the AI chooses or nothing was filled in. */
export function ownStack(needs: Pick<ProjectNeeds, "stack"> | null | undefined): Record<string, unknown> | null {
  return needs?.stack.mode === "custom" ? filled(needs.stack) : null;
}

/** The plan to store for a stack the user chose; its requirements are those of the analysis. */
export function userPlan(stack: Record<string, unknown>): LanguagePlan {
  return { recommendedStack: stack, securityRequirements: [], decidedByUser: true };
}

/** The stored plan; null when there is none or it names no stack. */
export function readLanguagePlan(raw: unknown): LanguagePlan | null {
  const plan = record(raw);
  if (!plan) return null;
  const securityRequirements = strings(plan.securityRequirements);
  if (!("recommendedStack" in plan)) {
    // Editing the brief used to store the user's stack without the plan around it.
    const stack = filled(plan);
    return stack && { ...userPlan(stack), securityRequirements };
  }
  const recommendedStack = record(plan.recommendedStack);
  if (!recommendedStack || Object.keys(recommendedStack).length === 0) return null;
  return { recommendedStack, securityRequirements, decidedByUser: plan.decidedByUser === true };
}

/**
 * The stack in force: that of the plan, else the one in Stage 1, as it is stored. For a project made from a brief nothing may
 * name another one; withStackInForce makes the rest of the project follow it.
 */
export function stackInForce({ globalSpec, languagePlan }: { globalSpec: unknown; languagePlan: unknown }): Record<string, unknown> | null {
  const stage = record(record(globalSpec)?.analysis);
  return readLanguagePlan(languagePlan)?.recommendedStack ?? (stage?.recommendedStack as Record<string, unknown> | null | undefined) ?? null;
}

/** The security requirements in force. Only projects from before the brief (no `source`) keep them in the plan. */
export function securityRequirementsOf(analysis: unknown, languagePlan: unknown): string[] {
  const stage = record(analysis);
  const current = strings(stage?.securityRequirements);
  if (typeof stage?.source === "string") return current;
  const planned = strings(record(languagePlan)?.securityRequirements);
  return planned.length > 0 ? planned : current;
}
