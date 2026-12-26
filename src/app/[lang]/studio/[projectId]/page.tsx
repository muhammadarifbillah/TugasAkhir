import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { ArrowRight } from "lucide-react";
import { Corak } from "@/components/landing/corak";
import { Hallmark } from "@/components/landing/hallmark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";
import { ownedProjectName } from "@/lib/project-title";
import { buildTraceabilityRows } from "@/lib/docs";
import { scoreSourceText } from "@/lib/dashboard-view";
import { activeStageCode, overviewRows } from "@/lib/project-overview";
import { getProjectStack, getScoreInfo, scoreBadgeVariant, scoreBand, scoreBgClass } from "@/lib/project-stats";
import { countHandoverDeliverables } from "@/lib/deliverables";
import { completionGaps } from "@/lib/stages";

interface ProjectOverviewPageProps {
  params: Promise<{ lang: string; projectId: string }>;
}

export async function generateMetadata({ params }: ProjectOverviewPageProps): Promise<Metadata> {
  const { lang, projectId } = await params;
  const dict = await getDictionary(lang as Locale);
  return { title: pageTitle(dict.app.name, await ownedProjectName(projectId), dict.studio.overview.title) };
}

export default async function ProjectOverviewPage(props: ProjectOverviewPageProps) {
  const { lang, projectId } = await props.params;
  const dict = await getDictionary(lang as Locale);
  const session = await auth();
  if (!session?.user?.id) redirect(`/${lang}/login`);

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      projectStages: {
        include: { stage: true, _count: { select: { recommendations: true } } },
        orderBy: { stage: { orderIndex: "asc" } },
      },
      requirements: {
        orderBy: { reqId: "asc" },
        include: {
          nistControl: true,
          links: { include: { recommendation: { include: { nistControl: true } } } },
        },
      },
    },
  });
  if (!project || project.userId !== session.user.id) notFound();

  const deliverableCount = await prisma.deliverable.count({ where: { projectId } });
  const handoverDeliverableCount = await countHandoverDeliverables(projectId);

  const stageInput = project.projectStages.map((ps) => ({
    code: ps.stage.code,
    orderIndex: ps.stage.orderIndex,
    status: ps.status,
    gaps: completionGaps(ps.stage.code, project.globalSpec as Record<string, unknown> | null, {
      recommendationCount: ps._count.recommendations,
      deliverableCount: handoverDeliverableCount,
    }),
  }));
  const stageRows = overviewRows(stageInput);
  const active = activeStageCode(stageInput);
  const continueHref = `/${lang}/studio/${projectId}/${active ?? "analysis"}`;

  const trace = buildTraceabilityRows(project.requirements);
  const requirementCounts = {
    total: trace.length,
    implemented: trace.filter((r) => r.status === "Implemented").length,
    partial: trace.filter((r) => r.status === "Partial").length,
    gap: trace.filter((r) => r.status === "Gap").length,
  };

  const scoreInfo = getScoreInfo(project.globalSpec);

  const overview = dict.studio.overview;
  const stageName = (code: string) =>
    (dict.stages as Record<string, { name: string }>)[code]?.name ?? code;
  const globalSpec = (project.globalSpec as Record<string, unknown> | null) ?? {};
  const projectStack = getProjectStack(project);
  const artifactCount = Object.keys(
    (globalSpec.codeArtifacts as Record<string, unknown> | null) ?? {},
  ).length;

  const statusBadge = (row: (typeof stageRows)[number]) =>
    row.complete
      ? { variant: "success" as const, text: overview.done }
      : row.code === active
        ? { variant: "default" as const, text: overview.active }
        : row.locked
          ? { variant: "muted" as const, text: overview.locked }
          : { variant: "secondary" as const, text: overview.ready };

  const band = scoreBand(scoreInfo.score);
  const bandLabel =
    band === "good"
      ? dict.dashboard.scoreGood
      : band === "fair"
        ? dict.dashboard.scoreFair
        : band === "poor"
          ? dict.dashboard.scorePoor
          : dict.studio.notScored;
  const sourceLine = scoreSourceText(
    { scoreSource: scoreInfo.source, scannedAt: scoreInfo.scannedAt, scoreStale: scoreInfo.stale },
    {
      scanner: dict.dashboard.scoreScanner,
      scannerNoDate: dict.dashboard.scoreScannerNoDate,
      ai: dict.dashboard.scoreAi,
      none: dict.dashboard.scoreNone,
      stale: dict.dashboard.scoreStale,
    },
  );

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <nav className="inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-1 text-xs text-muted-foreground border-[var(--border-strong)]">
        <Link href={`/${lang}/dashboard`} className="-my-1 inline-flex min-h-6 items-center hover:text-foreground">
          {overview.back}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-foreground">{project.name}</span>
      </nav>

      <div
        className="fuse-hero-banner mt-4"
        style={{ "--corak-accent": "#6AA8FF", "--corak-foil": "#93C0FF", "--corak-steel": "#5A76A3" } as React.CSSProperties}
      >
        <Corak variant="pita" base={false} className="pointer-events-none absolute inset-0 opacity-65" />
        <div className="relative flex flex-col gap-5 p-6 sm:p-7 md:flex-row md:items-start md:justify-between">
          <div>
            <h1 className="display-type text-2xl text-[#F4F7FC] sm:text-3xl">{project.name}</h1>
            <p className="mt-1.5 text-sm text-[#F4F7FC]">{overview.subtitle}</p>
            {project.description ? (
              <p className="mt-2 max-w-2xl text-sm text-[#9FB3D4]">{project.description}</p>
            ) : null}
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#F4F7FC]">
              <Badge variant="outline" className="border-[#6AA8FF]/50 bg-[#091122]/65 font-mono text-[11px] tabular-nums text-[#93C0FF]">
                {project.currentVersion}
              </Badge>
              {projectStack && projectStack !== "TBD" && (
                <Badge variant="secondary" className="border border-[#9FB3D4]/30 bg-[#1A2947] font-mono text-[11px] text-[#F4F7FC]">
                  {projectStack}
                </Badge>
              )}
              <span className="px-1 text-[#9FB3D4] tabular-nums">
                {overview.updated} {project.updatedAt.toLocaleDateString(lang)}
              </span>
            </div>
          </div>
          <Button asChild size="lg" className="shrink-0">
            <Link href={continueHref}>{overview.continue}</Link>
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 md:items-stretch">
        <section className="card-elevated flex flex-col overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-card bg-[image:var(--surface-card-gradient)]">
          <div className="fuse-card-header flex items-center justify-between gap-2 px-5 py-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em]">{dict.dashboard.scoreLabel}</h2>
            <span className="rounded-md p-0.5 bg-background">
              <Badge variant={scoreBadgeVariant(scoreInfo.score)}>{bandLabel}</Badge>
            </span>
          </div>
          <div className="flex flex-1 flex-col justify-center gap-3 p-5">
            <div className="flex items-baseline gap-2">
              <span className="font-wide text-4xl leading-none tabular-nums text-[var(--accent-ink)]">
                {scoreInfo.score == null ? "-" : scoreInfo.score}
              </span>
              {scoreInfo.score != null && (
                <span className="font-mono text-xs font-medium text-muted-foreground">/ 100</span>
              )}
            </div>
            <Progress
              value={scoreInfo.score ?? 0}
              indicatorClassName={scoreInfo.score == null ? "bg-muted" : scoreBgClass(scoreInfo.score)}
            />
            <p className="text-xs text-muted-foreground tabular-nums">{sourceLine}</p>
          </div>
        </section>

        <section className="card-elevated flex flex-col overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-card bg-[image:var(--surface-card-gradient)]">
          <div className="fuse-card-header px-5 py-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em]">{overview.requirements}</h2>
          </div>
          <div className="p-5">
            <p className="font-wide text-3xl tabular-nums text-[var(--accent-ink)]">{requirementCounts.total}</p>
            <p className="mt-1 text-xs text-muted-foreground">{overview.mapped}</p>
            <dl className="mt-3 flex flex-wrap gap-4 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">{overview.implemented}</dt>
                <dd className="font-medium tabular-nums">{requirementCounts.implemented}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{overview.partial}</dt>
                <dd className="font-medium tabular-nums">{requirementCounts.partial}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{overview.unmapped}</dt>
                <dd className="font-medium tabular-nums">{requirementCounts.gap}</dd>
              </div>
            </dl>
            <Link
              href={`/${lang}/studio/${projectId}/controls`}
              className="-mb-1 mt-2 inline-flex min-h-6 items-center text-xs font-medium text-primary hover:underline"
            >
              {overview.controlMap}
            </Link>
          </div>
        </section>
      </div>

      <section className="card-elevated mt-4 overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-card">
        <div className="fuse-card-header px-5 py-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em]">{overview.stages}</h2>
        </div>
        <ol className="divide-y divide-[var(--border-subtle)]">
          {stageRows.map((row) => {
            const badge = statusBadge(row);
            const rowContent = (
              <>
                <Hallmark stage={((row.orderIndex % 5) + 1) as 1 | 2 | 3 | 4 | 5} className="size-4 shrink-0" />
                <span className="w-7 font-mono text-xs tabular-nums text-[var(--accent-mid)]">
                  {String(row.orderIndex + 1).padStart(2, "0")}
                </span>
                {row.locked ? (
                  <span aria-disabled="true" className="flex-1 truncate text-muted-foreground">
                    {stageName(row.code)}
                  </span>
                ) : (
                  <span className="flex-1 truncate font-medium text-foreground group-hover:text-primary">
                    {stageName(row.code)}
                  </span>
                )}
                <Badge variant={badge.variant}>{badge.text}</Badge>
                {row.gapCount > 0 ? (
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {overview.gaps} {row.gapCount}
                  </span>
                ) : null}
                {!row.locked && (
                  <ArrowRight
                    className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5 text-[var(--accent-mid)]"
                    aria-hidden="true"
                  />
                )}
              </>
            );
            return (
              <li key={row.code}>
                {row.locked ? (
                  <div className="flex items-center gap-3 px-5 py-3.5 opacity-60">{rowContent}</div>
                ) : (
                  <Link
                    href={`/${lang}/studio/${projectId}/${row.code}`}
                    className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-secondary/65"
                  >
                    {rowContent}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="card-elevated overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-card bg-[image:var(--surface-card-gradient)]">
          <p className="fuse-card-header px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em]">
            {overview.deliverables}
          </p>
          <p className="font-wide px-5 py-4 text-3xl tabular-nums text-[var(--accent-ink)]">{deliverableCount}</p>
        </div>
        <div className="card-elevated overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-card bg-[image:var(--surface-card-gradient)]">
          <p className="fuse-card-header px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em]">
            {overview.artifacts}
          </p>
          <p className="font-wide px-5 py-4 text-3xl tabular-nums text-[var(--accent-ink)]">{artifactCount}</p>
        </div>
      </div>

      <Link
        href={`/${lang}/studio/${projectId}/activity`}
        className="mt-5 inline-flex items-center rounded-full border bg-card px-4 py-1.5 text-xs font-medium text-primary transition-colors border-[var(--border-strong)] hover:border-[var(--accent-mid)]"
      >
        {overview.activity}
      </Link>
    </div>
  );
}
