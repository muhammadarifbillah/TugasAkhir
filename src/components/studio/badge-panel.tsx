import { PixelFrame } from "@/components/pixel/pixel-frame";
import { PixelIcon, type PixelIconName } from "@/components/pixel/pixel-icon";
import { fmt } from "@/lib/format";
import { BADGE_IDS, type BadgeId, type Level } from "@/lib/gamification";
import type { Dictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const BADGE_ICON: Record<BadgeId, PixelIconName> = {
  firstStage: "star",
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
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b-2 border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-foreground">
        <span className="text-muted-foreground">{g.nowPlaying}</span>
        <span className="text-[var(--accent-ink)]">{fmt(g.level, { n: level })}</span>
        <span className="ms-auto flex items-center gap-1.5">
          <PixelIcon name="bug" className={monsters && monsters.boss > 0 ? "text-danger" : "text-muted-foreground"} />
          {monsters ? (
            <span className="tabular-nums">
              {fmt(g.monsters, { n: monsters.open })} · {fmt(g.boss, { n: monsters.boss })}
            </span>
          ) : (
            <span>{g.notScanned}</span>
          )}
        </span>
      </div>
      <p className="px-2.5 pt-2 text-[11px] text-muted-foreground">{g.badgesHint}</p>
      <ul className="grid grid-cols-2 gap-2 p-2.5">
        {BADGE_IDS.map((id) => {
          const earned = badges.includes(id);
          return (
            <li
              key={id}
              data-earned={earned}
              className={cn(
                "flex flex-col gap-1 border-2 p-2",
                earned
                  ? "border-[var(--accent-mid)] bg-[var(--accent-soft)] text-foreground"
                  : "border-dashed border-[var(--border-strong)] bg-[var(--surface-inset)] text-muted-foreground",
              )}
            >
              <span className="flex items-center gap-1.5">
                <PixelIcon name={BADGE_ICON[id]} size={24} className={earned ? "text-[var(--accent-mid)]" : "opacity-60"} />
                <span className="font-mono text-[11px] font-bold uppercase leading-tight tracking-[0.04em]">{g.badges[id].name}</span>
              </span>
              <span className="text-[11px] leading-snug">{g.badges[id].hint}</span>
              <span className="font-mono text-[11px] uppercase tracking-[0.06em]">{earned ? g.earned : g.locked}</span>
            </li>
          );
        })}
      </ul>
    </PixelFrame>
  );
}
