import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { Hallmark } from "@/components/landing/hallmark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScoreBlock } from "@/components/dashboard/score-block";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { buildTraceabilityRows } from "@/lib/docs";
import { activeStageCode, overviewRows } from "@/lib/project-overview";
import { getProjectStack, getScoreInfo } from "@/lib/project-stats";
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

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <nav className="inline-flex items-center gap-2 rounded-full border border-border/25 bg-card px-3.5 py-1 text-xs text-muted-foreground">
        <Link href={`/${lang}/dashboard`} className="hover:text-foreground">
          {overview.back}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-foreground">{project.name}</span>
      </nav>

      <div className="fuse-atelier-deck relative mt-4 overflow-hidden rounded-[1.5rem] border p-6 sm:p-7">
        <div className="fuse-prism-beam absolute inset-0 opacity-40 dark:opacity-85" aria-hidden="true" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
          <div>
            <h1 className="display-type text-2xl text-foreground sm:text-3xl">{project.name}</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">{overview.subtitle}</p>
            {project.description ? (
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{project.description}</p>
            ) : null}
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="outline" className="font-mono text-[11px] tabular-nums">
                {project.currentVersion}
              </Badge>
              <Badge variant="secondary" className="font-mono text-[11px]">
                {getProjectStack(project)}
              </Badge>
              <span className="px-1 tabular-nums">
                {overview.updated} {project.updatedAt.toLocaleDateString(lang)}
              </span>
            </div>
          </div>
          <Button asChild size="lg" className="shrink-0">
            <Link href={continueHref}>{overview.continue}</Link>
          </Button>
        </div>
        <div className="stage-ramp absolute inset-x-0 bottom-0 h-[2px]" aria-hidden="true" />
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 md:items-start">
        <section className="card-elevated rounded-2xl border border-border/25 p-5">
          <ScoreBlock
            compact
            score={scoreInfo.score}
            scoreSource={scoreInfo.source}
            scannedAt={scoreInfo.scannedAt}
            scoreStale={scoreInfo.stale}
            labels={dict.dashboard}
          />
        </section>

        <section className="card-elevated rounded-2xl border border-border/25 p-5">
          <h2 className="text-sm font-medium text-muted-foreground">{overview.requirements}</h2>
          <p className="font-wide mt-2 text-3xl tabular-nums text-primary">{requirementCounts.total}</p>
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
        </section>
      </div>

      <section className="card-elevated mt-4 rounded-2xl border border-border/25 p-5">
        <h2 className="text-sm font-medium text-muted-foreground">{overview.stages}</h2>
        <ol className="mt-3 divide-y divide-border/25">
          {stageRows.map((row) => {
            const badge = statusBadge(row);
            return (
              <li key={row.code} className="flex items-center gap-3 py-2.5">
                <Hallmark stage={((row.orderIndex % 5) + 1) as 1 | 2 | 3 | 4 | 5} className="size-4 shrink-0" />
                <span className="w-7 font-mono text-xs tabular-nums text-primary">
                  {String(row.orderIndex + 1).padStart(2, "0")}
                </span>
                {row.locked ? (
                  <span aria-disabled="true" className="flex-1 truncate text-muted-foreground">
                    {stageName(row.code)}
                  </span>
                ) : (
                  <Link
                    href={`/${lang}/studio/${projectId}/${row.code}`}
                    className="flex-1 truncate font-medium hover:text-primary"
                  >
                    {stageName(row.code)}
                  </Link>
                )}
                <Badge variant={badge.variant}>{badge.text}</Badge>
                {row.gapCount > 0 ? (
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {overview.gaps} {row.gapCount}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
      </section>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="card-elevated rounded-2xl border border-border/25 p-5">
          <p className="text-xs text-muted-foreground">{overview.deliverables}</p>
          <p className="font-wide mt-1 text-2xl tabular-nums text-primary">{deliverableCount}</p>
        </div>
        <div className="card-elevated rounded-2xl border border-border/25 p-5">
          <p className="text-xs text-muted-foreground">{overview.artifacts}</p>
          <p className="font-wide mt-1 text-2xl tabular-nums text-primary">{artifactCount}</p>
        </div>
      </div>

      <Link
        href={`/${lang}/studio/${projectId}/activity`}
        className="mt-5 inline-flex items-center rounded-full border border-border/25 bg-card px-4 py-1.5 text-xs font-medium text-primary transition-colors hover:border-primary/40"
      >
        {overview.activity}
      </Link>
    </div>
  );
}
