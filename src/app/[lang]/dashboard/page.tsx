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
import { getActiveStageCode, getProjectStack, getScoreInfo, getStageProgress } from "@/lib/project-stats";
import { cardScreens } from "@/lib/design";

interface DashboardProps {
  params: Promise<{ lang: string }>;
}

export default async function DashboardPage({ params }: DashboardProps) {
  const { lang } = await params;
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
      <div className="dashboard-surface mx-auto max-w-7xl px-4 py-8">
        <div className="fuse-atelier-deck relative mb-6 overflow-hidden rounded-[1.5rem] border">
          <Corak variant="pita" base={false} className="pointer-events-none absolute inset-0 opacity-45 dark:opacity-65" />
          <div className="fuse-prism-beam absolute inset-0 opacity-40 dark:opacity-85" aria-hidden="true" />
          <div className="relative flex flex-col gap-4 px-6 py-6 md:flex-row md:items-center md:justify-between md:px-8">
            <div>
              <h1 className="font-wide text-2xl text-foreground sm:text-3xl">{dict.dashboard.title}</h1>
              <p className="mt-1.5 text-sm text-muted-foreground">{dict.dashboard.subtitle}</p>
            </div>
            <div>
              <Button asChild size="lg">
                <a href={`/${lang}/projects/new`}>
                  <Plus /> {dict.dashboard.newProject}
                </a>
              </Button>
            </div>
          </div>
          <div className="stage-ramp h-[2px] w-full" aria-hidden="true" />
        </div>

        {cards.length > 0 ? (
          <>
            <DashboardStats cards={cards} dict={dict} />
            <ProjectList projects={cards} dict={dict} lang={lang} />
          </>
        ) : (
          <DashboardEmpty dict={dict} lang={lang} />
        )}
      </div>
    </PageTransition>
  );
}
