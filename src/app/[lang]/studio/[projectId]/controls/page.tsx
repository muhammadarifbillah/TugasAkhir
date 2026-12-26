import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";
import { ownedProjectName } from "@/lib/project-title";
import { buildTraceabilityRows } from "@/lib/docs";
import { buildControlMap, controlReadiness } from "@/lib/control-map";
import { SECURE_DEVELOPMENT_CONTROLS } from "@/lib/iso-controls";
import {
  ControlsBoard,
  type SerializedOtherControl,
  type SerializedSecureControl,
} from "@/components/studio/controls-board";

interface ControlsPageProps {
  params: Promise<{ lang: string; projectId: string }>;
}

export async function generateMetadata({ params }: ControlsPageProps): Promise<Metadata> {
  const { lang, projectId } = await params;
  const dict = await getDictionary(lang as Locale);
  return { title: pageTitle(dict.app.name, await ownedProjectName(projectId), dict.studio.controls.title) };
}

export default async function ControlsPage(props: ControlsPageProps) {
  const { lang, projectId } = await props.params;
  const dict = await getDictionary(lang as Locale);
  const session = await auth();
  if (!session?.user?.id) redirect(`/${lang}/login`);

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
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

  const tasks = await prisma.nistSsdfControl.findMany();
  const rows = buildControlMap(tasks, buildTraceabilityRows(project.requirements));

  const controlsDict = dict.studio.controls;
  const secureCodes = new Set(SECURE_DEVELOPMENT_CONTROLS.map((c) => c.code));
  const secureRows = rows.filter((row) => secureCodes.has(row.code));
  const locale = lang === "id" ? "id" : "en";

  const serializedSecure: SerializedSecureControl[] = SECURE_DEVELOPMENT_CONTROLS.map((control) => {
    const row = secureRows.find((r) => r.code === control.code);
    const coverage = row?.coverage ?? { total: 0, implemented: 0, partial: 0, gap: 0, issue: 0 };
    return {
      code: control.code,
      name: control.name[locale],
      readiness: controlReadiness(coverage),
      tasks: (row?.tasks ?? []).map((t) => ({ taskCode: t.taskCode, title: t.title })),
      coverage,
    };
  });

  const serializedOthers: SerializedOtherControl[] = rows
    .filter((row) => !secureCodes.has(row.code))
    .map((row) => ({
      code: row.code,
      taskCount: row.tasks.length,
      requirementTotal: row.coverage.total,
    }));

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <nav className="inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-1 text-xs text-muted-foreground border-[var(--border-strong)]">
        <Link href={`/${lang}/studio/${projectId}`} className="hover:text-foreground">
          {project.name}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-foreground">{controlsDict.title}</span>
      </nav>

      <div className="fuse-hero-banner mt-4 p-6 sm:p-7">
        <h1 className="display-type text-2xl text-[#F4F7FC] sm:text-3xl">{controlsDict.title}</h1>
        <p className="mt-1.5 text-sm text-[#F4F7FC]">{controlsDict.subtitle}</p>
        <p className="mt-2 text-xs text-[#9FB3D4]">{controlsDict.note}</p>
        <p className="mt-1 text-[11px] text-[#93C0FF]">{controlsDict.readinessHint}</p>
      </div>

      <ControlsBoard secureControls={serializedSecure} otherRows={serializedOthers} labels={controlsDict} />
    </div>
  );
}
