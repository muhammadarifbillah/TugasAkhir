/** Game labels over real progress only: no points or XP, every number comes from stages, findings and the repo link. */

import { fmt } from "@/lib/format";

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

/** Folds one `securityFinding.groupBy({ by: ["projectId", "severity"] })` result into per-project counts. */
export function monstersByProject(
  rows: { projectId: string; severity: FindingSeverity; _count: { _all: number } }[],
): Map<string, { open: number; boss: number }> {
  const out = new Map<string, { open: number; boss: number }>();
  for (const r of rows) {
    const m = out.get(r.projectId) ?? { open: 0, boss: 0 };
    m.open += r._count._all;
    if (r.severity === "critical" || r.severity === "high") m.boss += r._count._all;
    out.set(r.projectId, m);
  }
  return out;
}

/** "2 open findings · 1 critical-high"; the singular form only exists where the language has one. */
export function findingsLabel(
  g: { monsters: string; monstersOne: string; boss: string },
  m: { open: number; boss: number },
): string {
  return `${fmt(m.open === 1 ? g.monstersOne : g.monsters, { n: m.open })} · ${fmt(g.boss, { n: m.boss })}`;
}

/** Semantic tokens only, so light, dark and high contrast each use their own tuned value; the label text carries the meaning too. */
export function findingIconClass(m: { open: number; boss: number } | null): string {
  if (m && m.boss > 0) return "text-destructive";
  if (m && m.open > 0) return "text-warning";
  return "text-muted-foreground";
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
