/**
 * Display id of requirement number `index + 1`, e.g. 0 → "REQ-SEC-001".
 * Kept dependency-free so it can be unit-tested and reused anywhere.
 */
export function requirementIdFor(index: number): string {
  return `REQ-SEC-${String(index + 1).padStart(3, "0")}`;
}

const requirementNumber = (reqId: string): number => Number(/^REQ-SEC-(\d+)$/.exec(reqId)?.[1] ?? 0);

/**
 * Requirement ids beyond the end of a shorter list, e.g. when the model returns
 * 3 requirements after an earlier turn returned 5. Only ids in the stable
 * `REQ-SEC-NNN` shape are considered, so hand-written ids are left alone.
 */
export function surplusRequirementIds(existing: string[], count: number): string[] {
  return existing.filter((reqId) => requirementNumber(reqId) > count);
}

/** The same rule for a list whose ids are not positions: the ids that are not in it. */
export function droppedRequirementIds(existing: string[], kept: readonly string[]): string[] {
  return existing.filter((reqId) => requirementNumber(reqId) > 0 && !kept.includes(reqId));
}

export interface RequirementItem {
  id: string;
  text: string;
  /** What the requirement stands for: `control:<id>`, `check:<id>` or `extra:<text>`. Items stored earlier have none. */
  key?: string;
}

export interface RequirementRows {
  rows: { reqId: string; text: string }[];
  /** Ids named by the project's recommendations. */
  mentioned: string[];
}

export const normalRequirement = (text: string): string => text.trim().toLowerCase().replace(/\s+/g, " ");
export const extraRequirementKey = (text: string): string => `extra:${normalRequirement(text)}`;

/** The requirement items stored in a Stage 1 analysis. */
export function storedRequirementItems(analysis: Record<string, unknown>): RequirementItem[] {
  return Array.isArray(analysis.requirementItems)
    ? (analysis.requirementItems as RequirementItem[]).filter((it) => it && typeof it.id === "string" && typeof it.text === "string")
    : [];
}

/**
 * Ids for the requirements of a brief-based project. A requirement keeps the id it had, by key or else by
 * text (its own or `otherTexts`, the same requirement in the other languages), also when only its row is left.
 * A new one gets a number the project never used; `last` remembers the highest one after its row is gone.
 */
export function assignRequirementIds(
  wanted: readonly { text: string; key?: string }[],
  analysis: Record<string, unknown>,
  { rows, mentioned }: RequirementRows,
  otherTexts: ReadonlyMap<string, string[]> = new Map(),
): { requirementItems: RequirementItem[]; lastRequirement: number } {
  const stored = storedRequirementItems(analysis);
  const ids: (string | undefined)[] = wanted.map(() => undefined);
  const match = <T>(from: readonly T[], idOf: (entry: T) => string, same: (entry: T, want: { text: string; key?: string }) => boolean) =>
    wanted.forEach((want, i) => {
      const hit = ids[i] ? undefined : from.find((entry) => !ids.includes(idOf(entry)) && same(entry, want));
      if (hit) ids[i] = idOf(hit);
    });
  const sameText = (entry: { text: string }, { text, key }: { text: string; key?: string }) =>
    [text, ...(otherTexts.get(key ?? "") ?? [])].some((t) => normalRequirement(t) === normalRequirement(entry.text));
  match(stored, (it) => it.id, (it, want) => it.key !== undefined && it.key === want.key);
  match(stored, (it) => it.id, sameText);
  match(rows, (row) => row.reqId, sameText);

  let last = Math.max(
    typeof analysis.lastRequirement === "number" ? analysis.lastRequirement : 0,
    ...[...stored.map((it) => it.id), ...rows.map((row) => row.reqId), ...mentioned].map(requirementNumber),
  );
  const requirementItems = wanted.map(({ text, key }, i) => ({ id: ids[i] ?? requirementIdFor(last++), text, ...(key ? { key } : {}) }));
  return { requirementItems, lastRequirement: last };
}
