/** Title text used to recognise the same recommendation across turns. */
export function normalizeRecommendationTitle(title: string): string {
  return title.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Fields that identify a recommendation; stored rows and incoming AI items both have them. */
export interface RecommendationKeySource {
  title?: string | null;
  filePath?: string | null;
  content?: string | null;
}

/**
 * Identity of a recommendation within a stage: normalized title plus file ("" when none). An untitled
 * one (empty, or stored with the "Recommendation" placeholder) is keyed by the start of its content.
 * Shared by the planner, the distinct count and the exports.
 */
export function recommendationKey(rec: RecommendationKeySource): string {
  const title = normalizeRecommendationTitle(rec.title ?? "");
  const head =
    title && title !== "recommendation" ? title : `content:${normalizeRecommendationTitle(rec.content ?? "").slice(0, 80)}`;
  return `${head}\u0000${(rec.filePath ?? "").trim()}`;
}

/** Status of a link rebuilt for an updated row: one that was already implemented stays implemented. */
export function rebuiltLinkStatus(
  isApplied: boolean,
  implementedBefore: ReadonlySet<string> | undefined,
  requirementId: string,
): "implemented" | "recommended" {
  return isApplied || implementedBefore?.has(requirementId) ? "implemented" : "recommended";
}

export type RecommendationStep<R> =
  | { action: "keep"; id: string; rec: R }
  | { action: "update"; id: string; rec: R }
  | { action: "create"; id?: undefined; rec: R };

/**
 * How a turn's recommendations land in a stage, one row per key: an applied row with the same key
 * stays as it is (with its links), an open one takes the new content, a new key is created. Rows
 * with other keys are not touched. Duplicate keys in one reply count once.
 */
export function planRecommendations<R extends RecommendationKeySource>(
  existing: readonly (RecommendationKeySource & { id: string; isApplied: boolean })[],
  incoming: readonly R[],
): RecommendationStep<R>[] {
  const seen = new Set<string>();
  const steps: RecommendationStep<R>[] = [];
  for (const rec of incoming) {
    const key = recommendationKey(rec);
    if (seen.has(key)) continue;
    seen.add(key);
    const same = existing.filter((row) => recommendationKey(row) === key);
    const applied = same.find((row) => row.isApplied);
    if (applied) steps.push({ action: "keep", id: applied.id, rec });
    else if (same[0]) steps.push({ action: "update", id: same[0].id, rec });
    else steps.push({ action: "create", rec });
  }
  return steps;
}
