import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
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

  const statusLabel = (row: (typeof stageRows)[number]) =>
    row.complete || row.status === "completed"
      ? overview.done
      : row.code === active
        ? overview.active
        : row.locked
          ? overview.locked
          : overview.ready;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <nav className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href={`/${lang}/dashboard`} className="hover:text-foreground">
          {overview.back}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate">{project.name}</span>
      </nav>

      <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{project.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{overview.subtitle}</p>
          {project.description ? (
            <p className="mt-2 text-sm text-muted-foreground">{project.description}</p>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-full border border-border px-2 py-0.5">
              {project.currentVersion}
            </span>
            <span className="rounded-full border border-border px-2 py-0.5">
              {getProjectStack(project)}
            </span>
            <span>
              {overview.updated} {project.updatedAt.toLocaleDateString(lang)}
            </span>
          </div>
        </div>
        <Button asChild>
          <Link href={continueHref}>{overview.continue}</Link>
        </Button>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 md:items-start">
        <section className="rounded-lg border border-border bg-card p-4">
          <ScoreBlock
            compact
            score={scoreInfo.score}
            scoreSource={scoreInfo.source}
            scannedAt={scoreInfo.scannedAt}
            scoreStale={scoreInfo.stale}
            labels={dict.dashboard}
          />
        </section>

        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-medium text-muted-foreground">{overview.requirements}</h2>
          <p className="mt-2 text-3xl font-semibold">{requirementCounts.total}</p>
          <p className="mt-1 text-xs text-muted-foreground">{overview.mapped}</p>
          <dl className="mt-3 flex flex-wrap gap-4 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">{overview.implemented}</dt>
              <dd className="font-medium">{requirementCounts.implemented}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{overview.partial}</dt>
              <dd className="font-medium">{requirementCounts.partial}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{overview.unmapped}</dt>
              <dd className="font-medium">{requirementCounts.gap}</dd>
            </div>
          </dl>
          <Link
            href={`/${lang}/studio/${projectId}/controls`}
            className="mt-3 inline-flex text-xs font-medium underline underline-offset-2 hover:text-foreground"
          >
            {overview.controlMap}
          </Link>
        </section>
      </div>

      <section className="mt-4 rounded-lg border border-border bg-card p-4">
        <h2 className="text-sm font-medium text-muted-foreground">{overview.stages}</h2>
        <ol className="mt-3 divide-y divide-border">
          {stageRows.map((row) => (
            <li key={row.code} className="flex items-center gap-3 py-2">
              <span className="w-6 text-sm text-muted-foreground">{row.orderIndex + 1}</span>
              {row.locked ? (
                <span aria-disabled="true" className="flex-1 truncate text-muted-foreground">
                  {stageName(row.code)}
                </span>
              ) : (
                <Link
                  href={`/${lang}/studio/${projectId}/${row.code}`}
                  className="flex-1 truncate font-medium hover:text-foreground"
                >
                  {stageName(row.code)}
                </Link>
              )}
              <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
                {statusLabel(row)}
              </span>
              {row.gapCount > 0 ? (
                <span className="text-xs text-muted-foreground">
                  {overview.gaps} {row.gapCount}
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">{overview.deliverables}</p>
          <p className="mt-1 text-2xl font-semibold">{deliverableCount}</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">{overview.artifacts}</p>
          <p className="mt-1 text-2xl font-semibold">{artifactCount}</p>
        </div>
      </div>

      <Link
        href={`/${lang}/studio/${projectId}/activity`}
        className="mt-4 inline-flex text-xs font-medium underline underline-offset-2 hover:text-foreground"
      >
        {overview.activity}
      </Link>
    </div>
  );
}
