import Link from "next/link";
import type { Ref } from "react";
import { PixelIcon } from "@/components/pixel/pixel-icon";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { navDirection } from "@/lib/nav-direction";
import type { StudioStageLink, StudioStageLinkInput } from "@/lib/studio-layout";
import { cn } from "@/lib/utils";

/** Level stepper: "LV n · short name" on screen, the full stage name in title, sub-step progress as sr-only text. */
export function StageStepper({
  dict,
  links,
  currentOrderIndex,
  navRef,
}: {
  dict: Dictionary;
  links: StudioStageLink<StudioStageLinkInput>[];
  currentOrderIndex: number;
  navRef?: Ref<HTMLElement>;
}) {
  return (
    <nav ref={navRef} aria-label={dict.workspace.stepperLabel} className="relative max-w-full overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-1 scrollbar-none">
      <ol className="flex w-max items-center gap-1">
        {links.map((s) => {
          const stageDict = dict.stages[s.code as keyof Dictionary["stages"]];
          const level = fmt(dict.game.levelShort, { n: s.orderIndex + 1 });
          const label = `${level} · ${stageDict?.short ?? s.code}`;
          const progress = s.progress ? ` · ${s.progress.met}/${s.progress.total} · ${s.progress.percent}%` : "";
          // Progress lives in the sr-only text only, so screen readers do not hear it again from the title.
          const fullLabel = `${level} · ${stageDict?.name ?? s.code}`;
          const linkClass = cn(
            "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors motion-reduce:transition-none 2xl:px-3",
            s.active
              ? "bg-card font-semibold text-foreground shadow-[var(--fuse-sheen,none)] ring-1 ring-inset ring-[var(--border-subtle)]"
              : s.completed
                ? "text-success hover:bg-secondary/70"
                : s.locked
                  ? "cursor-not-allowed text-muted-foreground"
                  : "text-foreground/85 hover:bg-secondary/70 hover:text-foreground",
          );
          return (
            <li key={s.code}>
              {s.locked ? (
                <span className={linkClass} title={`${dict.studio.lockHint}: ${fullLabel}`} aria-disabled="true">
                  <PixelIcon name="lock" className="shrink-0" />
                  <span className="sr-only">{dict.studio.lockHint}: </span>
                  {label}
                  {progress && <span className="sr-only">{progress}</span>}
                </span>
              ) : (
                <Link
                  href={s.href}
                  transitionTypes={[navDirection(currentOrderIndex, s.orderIndex)]}
                  className={linkClass}
                  title={fullLabel}
                  aria-current={s.active ? "step" : undefined}
                  aria-keyshortcuts={`Alt+${s.orderIndex + 1}`}
                >
                  {s.completed && !s.active && <PixelIcon name="check" className="shrink-0" />}
                  {label}
                  {progress && <span className="sr-only">{progress}</span>}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
