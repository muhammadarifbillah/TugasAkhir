import { ROLE_IDS } from "./project-needs";
import { normalRequirement, storedRequirementItems } from "./requirement-id";
import { briefChanges, record, strings, type BriefChange } from "./stage-one";
import { dataLineTag, roleKey } from "./stage-one-check";

type Analysis = Record<string, unknown>;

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

/** The same for two lists of texts by what each stands for, with whether one that both have is written differently. */
function byMeaning(from: ReadonlyMap<string, string>, to: ReadonlyMap<string, string>) {
  const only = (a: ReadonlyMap<string, string>, b: ReadonlyMap<string, string>) => [...a].filter(([key]) => !b.has(key));
  return { added: only(to, from), removed: only(from, to), rewritten: [...from].some(([key, text]) => to.has(key) && to.get(key) !== text) };
}

/** Whether two Stage 1 results say the same in the same words. The order of a list is no difference, also inside the summary. */
export function sameStageOne(a: Analysis, b: Analysis): boolean {
  const sameScope = Boolean(a.scopeValues && b.scopeValues) && byPart("scope", record(a.scopeValues), record(b.scopeValues)).length === 0;
  const [from, to] = [a, b].map((analysis) => (sameScope ? { ...analysis, summary: undefined } : analysis));
  return briefChanges(from, to).length === 0;
}

/**
 * What applying a waiting brief changes in Stage 1, by the choices behind its texts. Texts that only get other words, mostly
 * those of another site language, are one `rewritten` per sub-step. Empty only when no text changes.
 * `wordings` are the same brief in the other languages and words, to recognise a stored text by.
 */
export function briefDifferences(stored: Analysis, refreshed: Analysis, language: string, wordings: readonly Analysis[] = []): BriefChange[] {
  const keys = new Map([...wordings, refreshed].flatMap(storedRequirementItems).flatMap(({ key, text }) => (key ? [[normalRequirement(text), key] as const] : [])));
  const [before, after] = [stored, refreshed].map((analysis) => {
    const own = new Map(storedRequirementItems(analysis).map(({ key, text }) => [text, key]));
    return {
      summary: strings(analysis.summary),
      scope: analysis.scopeValues ? record(analysis.scopeValues) : null,
      roles: strings(analysis.roles).map((text) => ROLE_IDS.find((id) => id === roleKey(text)) ?? text),
      stack: record(analysis.recommendedStack),
      requirements: new Map(strings(analysis.securityRequirements).map((text) => [own.get(text) ?? keys.get(normalRequirement(text)) ?? text, text])),
      data: new Map(strings(analysis.dataClassification).map((text) => [dataLineTag(text) ?? text, text])),
    };
  });
  const rewritten = (step: BriefChange["step"], is: boolean): BriefChange[] => (is ? [{ step, rewritten: language, added: [], removed: [] }] : []);

  const values =
    before.scope && after.scope
      ? byPart("scope", before.scope, after.scope)
      : // Content from before the choices were kept beside the summary can only be shown as a whole.
        byPart("scope", { summary: before.summary }, { summary: after.summary });
  const security = byMeaning(before.requirements, after.requirements);
  const data = byMeaning(before.data, after.data);
  const [added, removed] = [security.added, security.removed].map((list) => list.map(([, text]) => text));
  const found = [
    ...values.filter(({ part }) => part !== "outputLanguage"),
    ...byPart("scope", { "needs.roles": before.roles }, { "needs.roles": after.roles }),
    ...rewritten("scope", values.some(({ part }) => part === "outputLanguage")),
    ...byPart("stack", before.stack, after.stack, "needs.stack."),
    ...(added.length + removed.length > 0 ? [{ step: "security" as const, added, removed }] : []),
    ...rewritten("security", security.rewritten),
    ...(data.added.length + data.removed.length > 0
      ? [{ step: "data" as const, part: "security.data", added: data.added.map(([tag]) => tag), removed: data.removed.map(([tag]) => tag) }]
      : []),
    ...rewritten("data", data.rewritten),
  ];
  // Whatever else is written differently is said as well: the user is never told that nothing changes when a text does.
  const texts = briefChanges(stored, refreshed).map(({ step }) => step);
  return (["scope", "stack", "security", "data"] as const).flatMap((step) => {
    const said = found.filter((change) => change.step === step);
    return said.length > 0 ? said : rewritten(step, texts.includes(step));
  });
}
