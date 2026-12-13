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
import { buildTraceabilityRows } from "@/lib/docs";
import { scoreSourceText } from "@/lib/dashboard-view";
import { activeStageCode, overviewRows } from "@/lib/project-overview";
import { getProjectStack, getScoreInfo, scoreBadgeVariant, scoreBand, scoreBgClass } from "@/lib/project-stats";
import { countHandoverDeliverables } from "@/lib/deliverables";
import { completionGaps } from "@/lib/stages";

interface ProjectOverviewPageProps {
  params: Promise<{ lang: string; projectId: string }>;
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
  const artifactCount = Object.keys(
    (globalSpec.codeArtifacts as Record<string, unknown> | null) ?? {},
  ).length;

  const statusBadge = (row: (typeof stageRows)[number]) =>
    row.complete || row.status === "completed"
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
    <div className="mx-auto max-w-5xl px-4 py-8">
      <nav className="inline-flex items-center gap-2 rounded-full border border-[#3B507D]/32 bg-card px-3.5 py-1 text-xs text-muted-foreground dark:border-[#E0C58E]/28">
        <Link href={`/${lang}/dashboard`} className="hover:text-foreground">
          {overview.back}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-foreground">{project.name}</span>
      </nav>

      <div className="fuse-framed-shell mt-4 border-[#7A5A22]/52 bg-[#E0C58E] p-[3px] shadow-[0_2px_4px_rgb(17_34_80/0.08),0_16px_32px_-18px_rgb(17_34_80/0.28)] dark:border-[#F0DCAD]/55 dark:bg-[linear-gradient(135deg,#F0DCAD_0%,#E0C58E_48%,#7A5A22_100%)] dark:p-[2px] dark:shadow-[0_20px_42px_-20px_rgb(10_21_51/0.92)]">
        <div
          className="fuse-framed-inner relative rounded-[11px] border-[#7A5A22]/40 bg-[#112250] bg-[linear-gradient(135deg,#112250_0%,#1C3163_72%,#3B507D_100%)] text-[#FCF9F5] dark:rounded-[12px] dark:border-[#0A1533]/70 dark:bg-[#112250] dark:bg-[linear-gradient(135deg,#3B507D_0%,#1C3163_46%,#0A1533_100%)]"
          style={{ "--corak-accent": "#E0C58E", "--corak-foil": "#F0DCAD", "--corak-steel": "#3B507D" } as React.CSSProperties}
        >
          <Corak variant="pita" base={false} className="pointer-events-none absolute inset-0 opacity-75" />
          <div className="relative flex flex-col gap-5 p-6 sm:p-7 md:flex-row md:items-start md:justify-between">
            <div>
              <h1 className="display-type text-2xl text-[#FCF9F5] sm:text-3xl">{project.name}</h1>
              <p className="mt-1.5 text-sm text-[#F5F0EA]">{overview.subtitle}</p>
              {project.description ? (
                <p className="mt-2 max-w-2xl text-sm text-[#B9C3D8]">{project.description}</p>
              ) : null}
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#F5F0EA]">
                <Badge variant="outline" className="border-[#E0C58E]/65 bg-[#0A1533]/65 font-mono text-[11px] tabular-nums text-[#F0DCAD]">
                  {project.currentVersion}
                </Badge>
                <Badge variant="secondary" className="border border-[#E0C58E]/40 bg-[#1C3163] font-mono text-[11px] text-[#FCF9F5]">
                  {getProjectStack(project)}
                </Badge>
                <span className="px-1 text-[#B9C3D8] tabular-nums">
                  {overview.updated} {project.updatedAt.toLocaleDateString(lang)}
                </span>
              </div>
            </div>
            <Button asChild size="lg" className="shrink-0 bg-[#E0C58E] text-[#0A1533] shadow-[0_10px_24px_-12px_rgb(10_21_51/0.75)] hover:bg-[#F0DCAD]">
              <Link href={continueHref}>{overview.continue}</Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 md:items-stretch">
        <section className="card-elevated flex flex-col overflow-hidden rounded-[14px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/75 dark:bg-[linear-gradient(165deg,#1C3163_0%,#112250_58%,#0A1533_100%)]">
          <div className="flex items-center justify-between gap-2 border-b-2 border-[#E0C58E] bg-[#3B507D] px-5 py-2.5 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em]">{dict.dashboard.scoreLabel}</h2>
            <span className="rounded-md bg-[#FCF9F5] p-0.5 dark:bg-[#0A1533]">
              <Badge variant={scoreBadgeVariant(scoreInfo.score)}>{bandLabel}</Badge>
            </span>
          </div>
          <div className="flex flex-1 flex-col justify-center gap-3 p-5">
            <div className="flex items-baseline gap-2">
              <span className="font-wide text-4xl leading-none tabular-nums text-[#112250] dark:text-[#F0DCAD]">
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

        <section className="card-elevated flex flex-col overflow-hidden rounded-[14px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/75 dark:bg-[linear-gradient(165deg,#1C3163_0%,#112250_58%,#0A1533_100%)]">
          <div className="border-b-2 border-[#E0C58E] bg-[#3B507D] px-5 py-3 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em]">{overview.requirements}</h2>
          </div>
          <div className="p-5">
            <p className="font-wide text-3xl tabular-nums text-primary dark:text-[#F0DCAD]">{requirementCounts.total}</p>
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
              className="mt-3 inline-flex text-xs font-medium text-primary hover:underline"
            >
              {overview.controlMap}
            </Link>
          </div>
        </section>
      </div>

      <section className="card-elevated mt-4 overflow-hidden rounded-[14px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/75">
        <div className="border-b-2 border-[#E0C58E] bg-[#3B507D] px-5 py-3 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em]">{overview.stages}</h2>
        </div>
        <ol className="divide-y divide-[#3B507D]/18 dark:divide-[#E0C58E]/18">
          {stageRows.map((row) => {
            const badge = statusBadge(row);
            const rowContent = (
              <>
                <Hallmark stage={((row.orderIndex % 5) + 1) as 1 | 2 | 3 | 4 | 5} className="size-4 shrink-0" />
                <span className="w-7 font-mono text-xs tabular-nums text-[#3B507D] dark:text-[#E0C58E]">
                  {String(row.orderIndex + 1).padStart(2, "0")}
                </span>
                {row.locked ? (
                  <span aria-disabled="true" className="flex-1 truncate text-muted-foreground">
                    {stageName(row.code)}
                  </span>
                ) : (
                  <span className="flex-1 truncate font-medium text-[#112250] group-hover:text-primary dark:text-[#F0DCAD]">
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
                    className="size-4 shrink-0 text-[#3B507D] transition-transform group-hover:translate-x-0.5 dark:text-[#E0C58E]"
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
                    className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-[#EAE2D7]/55 dark:hover:bg-[#1C3163]/65"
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
        <div className="card-elevated overflow-hidden rounded-[14px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/75 dark:bg-[linear-gradient(165deg,#1C3163_0%,#112250_58%,#0A1533_100%)]">
          <p className="border-b-2 border-[#E0C58E] bg-[#3B507D] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
            {overview.deliverables}
          </p>
          <p className="font-wide px-5 py-4 text-3xl tabular-nums text-primary dark:text-[#F0DCAD]">{deliverableCount}</p>
        </div>
        <div className="card-elevated overflow-hidden rounded-[14px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/75 dark:bg-[linear-gradient(165deg,#1C3163_0%,#112250_58%,#0A1533_100%)]">
          <p className="border-b-2 border-[#E0C58E] bg-[#3B507D] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
            {overview.artifacts}
          </p>
          <p className="font-wide px-5 py-4 text-3xl tabular-nums text-primary dark:text-[#F0DCAD]">{artifactCount}</p>
        </div>
      </div>

      <Link
        href={`/${lang}/studio/${projectId}/activity`}
        className="mt-5 inline-flex items-center rounded-full border border-[#3B507D]/32 bg-card px-4 py-1.5 text-xs font-medium text-primary transition-colors hover:border-[#112250] dark:border-[#E0C58E]/28 dark:hover:border-[#E0C58E]"
      >
        {overview.activity}
      </Link>
    </div>
  );
}
