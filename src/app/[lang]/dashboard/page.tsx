import "@/components/dashboard/dashboard.css";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { auth } from "@/auth";
import { DashboardEmpty } from "@/components/dashboard/dashboard-empty";
import { DashboardStats } from "@/components/dashboard/dashboard-stats";
import { Corak } from "@/components/landing/corak";
import { PageTransition } from "@/components/page-transition";
import { ProjectList } from "@/components/project-list";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { parseDashboardFilter, parseDashboardSort } from "@/lib/dashboard-view";
import { getActiveStageCode, getProjectStack, getScoreInfo, getStageProgress } from "@/lib/project-stats";
import { cardScreens } from "@/lib/design";

interface DashboardProps {
  params: Promise<{ lang: string }>;
  searchParams?: Promise<{ status?: string; sort?: string }>;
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

  const projects = await prisma.project.findMany({
    where: { userId: session.user.id },
    include: {
      projectStages: { include: { stage: { select: { code: true, orderIndex: true } } } },
      revisions: { select: { id: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const cards = projects.map((p) => {
    const info = getScoreInfo(p.globalSpec);
    const screens = cardScreens(p.globalSpec);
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
      activeStage:
        getActiveStageCode(
          p.projectStages.map((ps) => ({ status: ps.status, code: ps.stage.code, orderIndex: ps.stage.orderIndex })),
        ) ?? "analysis",
      stageProgress: getStageProgress(p),
      revisionCount: p.revisions.length,
      updatedAt: p.updatedAt.toISOString(),
      template: p.template,
      /** The Stage 2 design, once generated; the card shows it instead of a template. */
      design:
        screens.length > 0
          ? screens.map(({ id, html, name, device }) => ({ id, html, name, device }))
          : null,
    };
  });

  return (
    <PageTransition>
      <div className="dashboard-surface mx-auto w-full max-w-7xl px-4 py-6">
        <div
          className="fuse-hero-banner mb-5"
          style={{ "--corak-accent": "#02D564", "--corak-foil": "#8DE0B4", "--corak-steel": "#5E6B64" } as React.CSSProperties}
        >
          <Corak variant="pita" base={false} className="pointer-events-none absolute inset-0 opacity-80" />
          <div className="relative flex flex-col gap-5 px-6 py-6 md:flex-row md:items-center md:justify-between md:px-8 md:py-7">
            <div>
              <h1 className="font-wide text-2xl tracking-tight text-[#F4F7F5] sm:text-[1.875rem]">{dict.dashboard.title}</h1>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#A3B0A8]">{dict.dashboard.subtitle}</p>
              <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[11px] font-medium">
                <span className="rounded-md border border-[#A3B0A8]/22 bg-[#1F2326]/75 px-2.5 py-1 text-[#F4F7F5] tabular-nums">
                  {cards.length} {dict.dashboard.all}
                </span>
                <span className="rounded-md border border-[#2AC66A]/30 bg-[#04532B]/45 px-2.5 py-1 text-[#8DE0B4]">
                  ISO/IEC 27001:2022
                </span>
              </div>
            </div>
            <div>
              <Button
                asChild
                size="lg"
                className="shrink-0 px-6 font-semibold shadow-[inset_0_1px_0_rgb(244_247_245/0.35),0_12px_28px_-12px_rgb(2_213_100/0.55)]"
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
