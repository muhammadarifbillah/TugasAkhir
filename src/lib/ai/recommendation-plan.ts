/** Title key used to recognise the same recommendation across turns. */
export function normalizeRecommendationTitle(title: string): string {
  return title.trim().replace(/\s+/g, " ").toLowerCase();
}

export type RecommendationStep<R> =
  | { action: "keep"; id: string; rec: R }
  | { action: "update"; id: string; rec: R }
  | { action: "create"; id?: undefined; rec: R };

/**
 * How a turn's recommendations land in a stage, one row per title: an applied row with the
 * same title stays as it is (with its links), an open one takes the new content, a new title is
 * created. Rows with other titles are not touched. Duplicate titles in one reply count once.
 */
export function planRecommendations<R extends { title: string }>(
  existing: readonly { id: string; title: string; isApplied: boolean }[],
  incoming: readonly R[],
): RecommendationStep<R>[] {
  const seen = new Set<string>();
  const steps: RecommendationStep<R>[] = [];
  for (const rec of incoming) {
    const key = normalizeRecommendationTitle(rec.title);
    if (seen.has(key)) continue;
    seen.add(key);
    const same = existing.filter((row) => normalizeRecommendationTitle(row.title) === key);
    const applied = same.find((row) => row.isApplied);
    if (applied) steps.push({ action: "keep", id: applied.id, rec });
    else if (same[0]) steps.push({ action: "update", id: same[0].id, rec });
    else steps.push({ action: "create", rec });
  }
  return steps;
}
