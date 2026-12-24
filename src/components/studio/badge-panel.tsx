import { PixelFrame } from "@/components/pixel/pixel-frame";
import { PixelIcon, type PixelIconName } from "@/components/pixel/pixel-icon";
import { fmt } from "@/lib/format";
import { BADGE_IDS, type BadgeId, type Level, findingIconClass, findingsLabel } from "@/lib/gamification";
import type { Dictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const BADGE_ICON: Record<BadgeId, PixelIconName> = {
  firstStage: "check",
  noBoss: "shield",
  shipped: "file",
  repoLinked: "terminal",
};

export function BadgePanel({
  dict,
  level,
  monsters,
  badges,
}: {
  dict: Dictionary;
  level: Level;
  monsters: { open: number; boss: number } | null;
  badges: BadgeId[];
}) {
  const g = dict.game;
  return (
    <PixelFrame title={g.badgesTitle}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--border-subtle)] bg-[var(--surface-inset)] px-4 py-2 text-xs font-medium text-foreground">
        <span className="text-muted-foreground">{g.nowPlaying}</span>
        <span className="text-[var(--accent-ink)]">{fmt(g.level, { n: level })}</span>
        <span className="ms-auto flex items-center gap-1.5">
          <PixelIcon name="bug" className={findingIconClass(monsters)} />
          {monsters ? (
            <span className="tabular-nums">{findingsLabel(g, monsters)}</span>
          ) : (
            <span className="text-muted-foreground">{g.notScanned}</span>
          )}
        </span>
      </div>
      <p className="px-4 pt-3 text-xs text-muted-foreground">{g.badgesHint}</p>
      <ul className="grid grid-cols-2 gap-2 p-3">
        {BADGE_IDS.map((id) => {
          const earned = badges.includes(id);
          return (
            <li
              key={id}
              data-earned={earned}
              className={cn(
                "flex flex-col gap-1 rounded-xl border p-3",
                earned
                  ? "border-[var(--accent-mid)] bg-[var(--accent-soft)] text-foreground"
                  : "border-dashed border-[var(--border-subtle)] bg-[var(--surface-inset)] text-muted-foreground",
              )}
            >
              <span className="flex items-center gap-1.5">
                <PixelIcon name={BADGE_ICON[id]} size={24} className={earned ? "text-[var(--accent-mid)]" : "opacity-60"} />
                <span className="text-xs font-semibold leading-tight">{g.badges[id].name}</span>
              </span>
              <span className="text-[11px] leading-snug">{g.badges[id].hint}</span>
              <span className={cn("text-[11px]", earned ? "font-medium text-[var(--accent-ink)]" : "text-muted-foreground")}>
                {earned ? g.earned : g.locked}
              </span>
            </li>
          );
        })}
      </ul>
    </PixelFrame>
  );
}
