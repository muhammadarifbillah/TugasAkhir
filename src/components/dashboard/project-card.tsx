import "./dashboard.css";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ProjectCardData } from "@/components/project-list";
import { Hallmark } from "@/components/landing/hallmark";
import { Corak } from "@/components/landing/corak";
import { FuseLockup } from "@/components/brand/fuse-lockup";
import { CategoryIcon } from "@/components/site-art/category-icon";
import { PixelIcon } from "@/components/pixel/pixel-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n";
import { GATE_CODES, gateRail } from "@/lib/dashboard-view";
import { fmt } from "@/lib/format";
import { findingIconClass, findingsLabel } from "@/lib/gamification";
import { categoryForTemplate } from "@/lib/site-categories";
import { GateRail } from "./gate-rail";
import { ProjectCardArt } from "./project-card-art";
import { ScoreBlock } from "./score-block";

function statusBadge(status: string, d: Dictionary["dashboard"]) {
  if (status === "completed") return { variant: "success" as const, text: d.statusCompleted };
  if (status === "draft") return { variant: "muted" as const, text: d.statusDraft };
  return { variant: "default" as const, text: d.statusInProgress };
}

// The title morph wrapper lives in ProjectList (vitest's react lacks it), passed in via renderTitle.
export function ProjectCard({
  project: p,
  dict,
  lang,
  renderTitle = (t) => t,
}: {
  project: ProjectCardData;
  dict: Dictionary;
  lang: string;
  renderTitle?: (title: React.ReactElement) => React.ReactNode;
}) {
  const category = categoryForTemplate(p.template);
  const status = statusBadge(p.status, dict.dashboard);
  const { activeIndex } = gateRail(p.activeStage, p.stageProgress);
  const stageNames = GATE_CODES.map((code) => dict.stages[code].name);
  const titleId = `project-${p.id}-title`;

  return (
    <article className="project-card flex h-full flex-col gap-3" aria-labelledby={titleId}>
      <div data-card-part="bezel" className="project-card-bezel mb-5">
        <div data-card-part="screen" data-category={category?.id ?? "custom"} className="project-card-screen relative">
          {p.design && p.design.length > 0 ? (
            <ProjectCardArt projectId={p.id} design={p.design} />
          ) : (
            // The project has no design of its own yet: a blank FUSE sheet in Starlight Cobalt, never a borrowed template.
            <span
              aria-hidden="true"
              className="relative flex aspect-[16/10] w-full flex-col items-center justify-center overflow-hidden text-[#F4F7FC] bg-[#091122]"
              style={
                {
                  "--corak-ink": "#091122",
                  "--corak-deep": "#111C33",
                  "--corak-steel": "#5A76A3",
                  "--corak-steel-deep": "#1A2947",
                  "--corak-mist": "#9FB3D4",
                  "--corak-accent": "#6AA8FF",
                  "--corak-foil": "#93C0FF",
                  "--corak-bronze": "#6AA8FF",
                } as React.CSSProperties
              }
            >
              <Corak variant="serpih" className="absolute inset-0" />
              <FuseLockup label={dict.app.name} surface="dark" className="relative h-8 w-auto" />
            </span>
          )}
        </div>
        <div data-card-part="lip" aria-hidden="true" className="project-card-lip">
          {Array.from({ length: 24 }, (_, i) => (
            <span key={i} data-lip-dot="" />
          ))}
        </div>
        {/* Straddles the bezel's top edge (half outside the frame) so it never covers the screen. */}
        <span data-card-part="status" data-chip-edge="top" className="absolute left-4 top-0 z-10 -translate-y-1/2 rounded-md p-0.5 ring-1 shadow-[0_3px_8px_-2px_rgb(9_17_34/0.45)] bg-[#091122] ring-[#9FB3D4]/35">
          <Badge variant={status.variant}>{status.text}</Badge>
        </span>
        <span
          data-card-part="category"
          aria-hidden="true"
          className="absolute bottom-0 right-5 z-10 flex size-[3.25rem] translate-y-[40%] items-center justify-center rounded-full border shadow-[0_10px_18px_-8px_rgb(9_17_34/0.75)] ring-4 border-[#9FB3D4]/35 bg-[#091122] text-[#6AA8FF] ring-[#111C33]"
        >
          <CategoryIcon id={category?.id ?? null} className="size-6" />
          <span data-card-part="category-foot" className="absolute left-1/2 top-full h-2 w-5 -translate-x-1/2 rounded-b-md bg-[#5A76A3]" />
        </span>
      </div>

      <hr className="border-dotted border-border" aria-hidden="true" />

      <div className="flex flex-col gap-2 px-1">
        {renderTitle(
          <h3 id={titleId} className="line-clamp-2 min-h-[3.75rem] break-words text-2xl font-semibold leading-tight">
            <Link
              href={`/${lang}/studio/${p.id}`}
              className="transition-colors hover:text-primary focus-visible:outline-none focus-visible:underline"
            >
              {p.name}
            </Link>
          </h3>,
        )}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-sub)] px-2 py-0.5 font-medium text-foreground/85">
            {fmt(dict.dashboard.cardTemplate, { category: category ? dict.categories.items[category.id].name : dict.dashboard.templateCustom })}
          </span>
          {p.stack && p.stack !== "TBD" && <Badge variant="secondary">#{p.stack}</Badge>}
          <Badge variant="outline">
            {dict.dashboard.version}: {p.version}
          </Badge>
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {fmt(dict.dashboard.updatedLabel, { date: p.updatedAt.slice(0, 10) })}
          </span>
        </div>
      </div>

      <hr className="border-dotted border-border" aria-hidden="true" />

      <div className="flex flex-1 flex-col gap-3 px-1">
        <div
          data-card-part="gate"
          className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3 py-2 text-sm shadow-[var(--fuse-sheen,none)]"
        >
          <span className="flex size-11 rounded-full shrink-0 items-center justify-center border border-[var(--accent-ring)] bg-card shadow-[var(--fuse-sheen,none)]">
            <Hallmark stage={activeIndex === null ? 5 : ((activeIndex + 1) as 1 | 2 | 3 | 4 | 5)} className="size-4" />
          </span>
          <span>
            {activeIndex === null ? (
              dict.dashboard.gatesAllDone
            ) : (
              <>
                {fmt(dict.dashboard.gateActive, { n: activeIndex + 1 })} · <strong>{stageNames[activeIndex]}</strong>
                {p.activeStagePercent !== undefined && (
                  <> · <span className="tabular-nums">{fmt(dict.dashboard.stagePercent, { percent: p.activeStagePercent })}</span></>
                )}
              </>
            )}
          </span>
        </div>
        <div
          data-card-part="game"
          className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5 py-1.5 text-[11px] font-medium text-foreground"
        >
          <span className="text-[var(--accent-ink)]">{fmt(dict.game.level, { n: activeIndex === null ? 5 : activeIndex + 1 })}</span>
          <span
            role="img"
            aria-label={p.monsters ? findingsLabel(dict.game, p.monsters) : dict.game.notScanned}
            className="ms-auto flex items-center gap-1.5 tabular-nums"
          >
            <PixelIcon name="bug" className={findingIconClass(p.monsters ?? null)} />
            {p.monsters ? findingsLabel(dict.game, p.monsters) : dict.game.notScanned}
          </span>
        </div>
        <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">{p.description}</p>
        <div className="mt-auto grid grid-cols-[1fr_auto] items-end gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 shadow-[var(--fuse-sheen,none)]">
          <GateRail
            compact
            activeStage={p.activeStage}
            stageProgress={p.stageProgress}
            stageNames={stageNames}
            labels={{ gates: dict.dashboard.gatesLabel, gateActive: dict.dashboard.gateActive, allDone: dict.dashboard.gatesAllDone }}
          />
          <ScoreBlock
            compact
            score={p.score}
            scoreSource={p.scoreSource}
            scannedAt={p.scannedAt}
            scoreStale={p.scoreStale}
            labels={dict.dashboard}
          />
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
          <Button
            asChild
            size="sm"
            variant="ghost"
            className="h-11 me-auto px-2.5 text-xs text-muted-foreground hover:bg-secondary/80 hover:text-foreground"
          >
            <Link href={`/${lang}/studio/${p.id}`}>
              {dict.dashboard.overviewLink}
            </Link>
          </Button>
          <Button
            asChild
            size="sm"
            variant="default"
            className="h-11 shadow-[inset_0_1px_0_rgb(244_247_252/0.28)]"
          >
            <Link href={`/${lang}/studio/${p.id}/${p.activeStage}`} transitionTypes={["nav-forward"]}>
              {dict.dashboard.openStudio} <ArrowRight className="size-3" />
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
