/** Game labels over real progress only: no points or XP, every number comes from stages, findings and the repo link. */

export type Level = 1 | 2 | 3 | 4 | 5;
export type FindingSeverity = "critical" | "high" | "medium" | "low";
export type BadgeId = "firstStage" | "noBoss" | "shipped" | "repoLinked";
export const BADGE_IDS: BadgeId[] = ["firstStage", "noBoss", "shipped", "repoLinked"];

/** Same values as the "retro-pixel" site theme, so the studio's `.px-*` styles and that theme read as one system. */
export const RETRO_PIXEL_TOKENS = { radius: "0", borderWidth: "2px", motion: "160ms steps(4)" } as const;

/** Stages in order; the level is the first stage not completed, 5 once all are. */
export function levelOf(stages: { status: string }[]): { level: Level; completed: number } {
  const completed = stages.filter((s) => s.status === "completed").length;
  const first = stages.findIndex((s) => s.status !== "completed");
  const level = first === -1 ? 5 : Math.min(5, first + 1);
  return { level: level as Level, completed };
}

/** null = never scanned. Boss = critical + high. */
export function monstersOf(findings: { severity: FindingSeverity }[] | null): { open: number; boss: number } | null {
  if (!findings) return null;
  return {
    open: findings.length,
    boss: findings.filter((f) => f.severity === "critical" || f.severity === "high").length,
  };
}

export function deriveBadges(i: {
  completedStages: number;
  scanned: boolean;
  boss: number;
  projectCompleted: boolean;
  repoLinked: boolean;
}): BadgeId[] {
  const earned: Record<BadgeId, boolean> = {
    firstStage: i.completedStages >= 1,
    noBoss: i.scanned && i.boss === 0,
    shipped: i.projectCompleted,
    repoLinked: i.repoLinked,
  };
  return BADGE_IDS.filter((b) => earned[b]);
}
