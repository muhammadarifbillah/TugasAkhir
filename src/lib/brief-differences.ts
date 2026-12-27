import { storedRequirementItems } from "./requirement-id";
import { record, strings, type BriefChange } from "./stage-one";
import { ROLE_IDS } from "./project-needs";
import { dataLineTag, roleKey } from "./stage-one-check";

/** What only one of two lists has; null when both have the same. */
function compared(from: readonly string[], to: readonly string[]): Pick<BriefChange, "added" | "removed"> | null {
  const added = to.filter((v) => !from.includes(v));
  const removed = from.filter((v) => !to.includes(v));
  return added.length + removed.length > 0 ? { added, removed } : null;
}

/** The same for two records of lists, by field. */
function byPart(step: BriefChange["step"], from: Record<string, unknown>, to: Record<string, unknown>, path = ""): BriefChange[] {
  return [...new Set([...Object.keys(from), ...Object.keys(to)])].flatMap((part) => {
    const change = compared(strings(from[part]), strings(to[part]));
    return change ? [{ step, part: path + part, ...change }] : [];
  });
}

/**
 * What applying a waiting brief changes in Stage 1, by the choices behind its texts: the same choice in other words or in
 * another language is no difference.
 */
export function briefDifferences(stored: Record<string, unknown>, refreshed: Record<string, unknown>): BriefChange[] {
  const [before, after] = [stored, refreshed].map((analysis) => ({
    summary: strings(analysis.summary),
    scope: analysis.scopeValues ? record(analysis.scopeValues) : null,
    roles: strings(analysis.roles).map((text) => ROLE_IDS.find((id) => id === roleKey(text)) ?? text),
    stack: record(analysis.recommendedStack),
    requirements: strings(analysis.securityRequirements),
    items: storedRequirementItems(analysis),
    data: strings(analysis.dataClassification).map((text) => dataLineTag(text) ?? text),
  }));
  // Content from before the choices were kept beside the summary can only be shown as a whole.
  const scope =
    before.scope && after.scope ? byPart("scope", before.scope, after.scope) : byPart("scope", { summary: before.summary }, { summary: after.summary });

  const numbered = [before, after].every(({ items, requirements }) => items.length === requirements.length);
  const textOf = new Map([...after.items, ...before.items].map(({ id, text }) => [id, text]));
  const ids = numbered && compared(before.items.map(({ id }) => id), after.items.map(({ id }) => id));
  const security = numbered
    ? ids && { added: ids.added.map((id) => textOf.get(id)!), removed: ids.removed.map((id) => textOf.get(id)!) }
    : compared(before.requirements, after.requirements);
  const data = compared(before.data, after.data);

  return [
    ...scope,
    ...byPart("scope", { "needs.roles": before.roles }, { "needs.roles": after.roles }),
    ...byPart("stack", before.stack, after.stack, "needs.stack."),
    ...(security ? [{ step: "security" as const, ...security }] : []),
    ...(data ? [{ step: "data" as const, part: "security.data", ...data }] : []),
  ];
}
