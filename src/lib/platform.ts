export const TARGETS = ["web", "mobile"] as const;
export type Target = (typeof TARGETS)[number];
export const DEFAULT_TARGETS: readonly Target[] = ["web"];

export function isTarget(v: unknown): v is Target {
  return (TARGETS as readonly unknown[]).includes(v);
}

/** Known targets in catalogue order; an empty result stays empty so callers can tell "none chosen". */
export function normalizeTargets(raw: unknown): Target[] {
  return Array.isArray(raw) ? TARGETS.filter((t) => raw.includes(t)) : [];
}
