import "@/components/dashboard/dashboard.css";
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
        <div className="fuse-framed-shell mb-6 border-[#7A5A22]/52 bg-[#E0C58E] p-[3px] shadow-[0_2px_4px_rgb(17_34_80/0.08),0_16px_32px_-18px_rgb(17_34_80/0.28)] dark:border-[#F0DCAD]/55 dark:bg-[linear-gradient(135deg,#F0DCAD_0%,#E0C58E_48%,#7A5A22_100%)] dark:p-[2px] dark:shadow-[0_20px_42px_-20px_rgb(10_21_51/0.92)]">
          <div
            className="fuse-framed-inner relative rounded-[11px] border-[#7A5A22]/40 bg-[#112250] bg-[linear-gradient(135deg,#112250_0%,#1C3163_72%,#3B507D_100%)] text-[#FCF9F5] dark:rounded-[12px] dark:border-[#0A1533]/70 dark:bg-[#112250] dark:bg-[linear-gradient(135deg,#3B507D_0%,#1C3163_44%,#0A1533_100%)] dark:shadow-[inset_0_1px_0_rgb(240_220_173/0.24)]"
            style={{ "--corak-accent": "#E0C58E", "--corak-foil": "#F0DCAD", "--corak-steel": "#3B507D" } as React.CSSProperties}
          >
            <Corak variant="pita" base={false} className="pointer-events-none absolute inset-0 opacity-75" />
            <div className="relative flex flex-col gap-4 px-6 py-6 md:flex-row md:items-center md:justify-between md:px-8">
              <div>
                <h1 className="font-wide text-2xl text-[#FCF9F5] sm:text-3xl">{dict.dashboard.title}</h1>
                <p className="mt-1.5 text-sm text-[#F5F0EA]">{dict.dashboard.subtitle}</p>
              </div>
              <div>
                <Button asChild size="lg" className="bg-[#E0C58E] text-[#0A1533] shadow-[0_10px_24px_-12px_rgb(10_21_51/0.75)] hover:bg-[#F0DCAD]">
                  <a href={`/${lang}/projects/new`}>
                    <Plus /> {dict.dashboard.newProject}
                  </a>
                </Button>
              </div>
            </div>
          </div>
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
