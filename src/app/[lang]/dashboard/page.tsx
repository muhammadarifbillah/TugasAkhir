import "@/components/dashboard/dashboard.css";
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen, Plus } from "lucide-react";
import { auth } from "@/auth";
import { DashboardEmpty } from "@/components/dashboard/dashboard-empty";
import { DashboardStats } from "@/components/dashboard/dashboard-stats";
import { HeroBannerBackdrop } from "@/components/hero-banner-backdrop";
import { Corak } from "@/components/landing/corak";
import { Hallmark } from "@/components/landing/hallmark";
import { PageTransition } from "@/components/page-transition";
import { ProjectList } from "@/components/project-list";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";
import { GATE_CODES, gateRail, parseDashboardFilter, parseDashboardSort } from "@/lib/dashboard-view";
import { getActiveStageCode, getProjectStack, getScoreInfo, getStageProgress } from "@/lib/project-stats";
import { cardScreens } from "@/lib/design";
import { monstersByProject } from "@/lib/gamification";
import { countsForHandover } from "@/lib/deliverables";
import { stageProgress } from "@/lib/stages";

interface DashboardProps {
  params: Promise<{ lang: string }>;
  searchParams?: Promise<{ status?: string; sort?: string }>;
}

export async function generateMetadata({ params }: DashboardProps): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  return { title: pageTitle(dict.app.name, dict.dashboard.title) };
}

export default async function DashboardPage({ params, searchParams }: DashboardProps) {
  const { lang } = await params;
  const resolvedSearch = searchParams ? await searchParams : undefined;
  const activeStatus = parseDashboardFilter(resolvedSearch?.status);
  const activeSort = parseDashboardSort(resolvedSearch?.sort);
  const locale = lang as Locale;
  const dict = await getDictionary(locale);
  const session = await auth();
  if (!session?.user?.id) redirect(`/${lang}/login`);

  const [projects, findingCounts, deliverableRows] = await Promise.all([
    prisma.project.findMany({
      where: { userId: session.user.id },
      include: {
        projectStages: {
          include: {
            stage: { select: { code: true, orderIndex: true } },
            _count: { select: { recommendations: true } },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.securityFinding.groupBy({
      by: ["projectId", "severity"],
      where: { project: { userId: session.user.id } },
      _count: { _all: true },
    }),
    // One query for every card; countsForHandover applies the same rule as countHandoverDeliverables.
    prisma.deliverable.findMany({
      where: {
        project: {
          userId: session.user.id,
          projectStages: { some: { stage: { code: "handover" }, startedAt: { not: null } } },
        },
      },
      select: { projectId: true, createdAt: true },
    }),
  ]);
  const findingsByProject = monstersByProject(findingCounts);
  const deliverablesByProject = new Map<string, Date[]>();
  for (const d of deliverableRows) {
    const dates = deliverablesByProject.get(d.projectId);
    if (dates) dates.push(d.createdAt);
    else deliverablesByProject.set(d.projectId, [d.createdAt]);
  }

  const cards = projects.map((p) => {
    const info = getScoreInfo(p.globalSpec);
    const screens = cardScreens(p.globalSpec);
    const activeStage =
      getActiveStageCode(
        p.projectStages.map((ps) => ({ status: ps.status, code: ps.stage.code, orderIndex: ps.stage.orderIndex })),
      ) ?? "analysis";
    const active = p.projectStages.find((ps) => ps.stage.code === activeStage);
    const handoverStart = p.projectStages.find((ps) => ps.stage.code === "handover")?.startedAt ?? null;
    const deliverableCount = (deliverablesByProject.get(p.id) ?? []).filter((at) =>
      countsForHandover(at, handoverStart),
    ).length;
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      status: p.status,
      version: p.currentVersion,
      stack: getProjectStack(p),
      score: info.score,
      scoreSource: info.source,
      scoreStale: info.stale,
      scannedAt: info.scannedAt,
      activeStage,
      stageProgress: getStageProgress(p),
      activeStagePercent: active
        ? stageProgress(activeStage, p.globalSpec as Record<string, unknown> | null, {
            recommendationCount: active._count.recommendations,
            deliverableCount,
          })
        : undefined,
      updatedAt: p.updatedAt.toISOString(),
      template: p.template,
      /** The Stage 2 design, once generated; the card shows it instead of a template. */
      design:
        screens.length > 0
          ? screens.map(({ id, html, name, device }) => ({ id, html, name, device }))
          : null,
      monsters: info.scannedAt ? (findingsByProject.get(p.id) ?? { open: 0, boss: 0 }) : null,
    };
  });

  const gateSummary = GATE_CODES.map((code, index) => ({
    code,
    n: (index + 1) as 1 | 2 | 3 | 4 | 5,
    name: dict.stages[code].name,
    count: cards.filter((c) => {
      const { activeIndex } = gateRail(c.activeStage, c.stageProgress);
      const bucket = activeIndex ?? (c.stageProgress.total > 0 ? GATE_CODES.length - 1 : 0);
      return bucket === index;
    }).length,
  }));

  return (
    <PageTransition>
      <div className="dashboard-surface mx-auto w-full max-w-7xl px-4 py-6">
        <div
          className="fuse-hero-banner mb-5"
          style={{ "--corak-accent": "#6AA8FF", "--corak-foil": "#93C0FF", "--corak-steel": "#5A76A3" } as React.CSSProperties}
        >
          <Corak variant="pita" base={false} className="pointer-events-none absolute inset-0 opacity-85" />
          <HeroBannerBackdrop />
          <div className="relative z-10 flex flex-col gap-5 px-6 py-6 md:flex-row md:items-center md:justify-between md:gap-6 md:px-8 md:py-7">
            <div className="min-w-0">
              <h1 className="font-wide text-2xl tracking-tight text-[#F4F7FC] sm:text-[1.875rem]">{dict.dashboard.title}</h1>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#9FB3D4]">{dict.dashboard.subtitle}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="font-medium text-[#F4F7FC] tabular-nums">
                  {cards.length} {dict.dashboard.all}
                </span>
                <span aria-hidden="true" className="text-[#5A76A3]">
                  ·
                </span>
                <span className="font-mono text-[11px] text-[#93C0FF]">ISO/IEC 27001:2022</span>
              </div>
            </div>
            {cards.length > 0 && (
              <ol
                aria-label={dict.dashboard.gatesLabel}
                className="hidden shrink-0 items-stretch divide-x divide-[#9FB3D4]/14 overflow-hidden rounded-xl border border-[#9FB3D4]/18 bg-[#091122]/60 xl:flex"
              >
                {gateSummary.map((g) => (
                  <li
                    key={g.code}
                    title={`0${g.n} ${g.name}: ${g.count}`}
                    className={`relative flex items-center gap-2 px-3.5 py-2 ${
                      g.count > 0 ? "bg-[#1E40AF]/40 text-[#F4F7FC]" : "text-[#9FB3D4]"
                    }`}
                  >
                    <Hallmark stage={g.n} className="size-3.5 shrink-0" />
                    <span className="font-mono text-[11px] tracking-tight tabular-nums text-[#9FB3D4]">
                      0{g.n}
                    </span>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        g.count > 0 ? "text-[#93C0FF]" : "text-[#9FB3D4]"
                      }`}
                    >
                      {g.count}
                    </span>
                    {g.count > 0 && (
                      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-[#6AA8FF]" />
                    )}
                  </li>
                ))}
              </ol>
            )}
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Link
                href={`/${lang}/guide`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-[#93C0FF] underline-offset-4 transition-colors hover:text-[#F4F7FC] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <BookOpen className="size-4" aria-hidden="true" /> {dict.nav.guide}
              </Link>
              <Button
                asChild
                size="lg"
                className="shrink-0 px-6 font-semibold shadow-[inset_0_1px_0_rgb(244_247_252/0.35),0_12px_28px_-12px_rgb(106_168_255/0.45)]"
              >
                <Link href={`/${lang}/projects/new`}>
                  <Plus /> {dict.dashboard.newProject}
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {cards.length > 0 ? (
          <>
            <DashboardStats
              cards={cards}
              dict={dict}
              lang={lang}
              activeStatus={activeStatus}
              activeSort={activeSort}
            />
            <Suspense fallback={null}>
              <ProjectList projects={cards} dict={dict} lang={lang} />
            </Suspense>
          </>
        ) : (
          <DashboardEmpty dict={dict} lang={lang} />
        )}
      </div>
    </PageTransition>
  );
}
