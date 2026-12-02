import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { buildTraceabilityRows } from "@/lib/docs";
import { buildControlMap, controlReadiness } from "@/lib/control-map";
import { SECURE_DEVELOPMENT_CONTROLS } from "@/lib/iso-controls";
import { Badge } from "@/components/ui/badge";

interface ControlsPageProps {
  params: Promise<{ lang: string; projectId: string }>;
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
  const otherRows = rows.filter((row) => !secureCodes.has(row.code));
  const locale = lang === "id" ? "id" : "en";

  const coverageCounts = (coverage: { implemented: number; partial: number; gap: number; issue: number }) => [
    { label: controlsDict.implemented, value: coverage.implemented },
    { label: controlsDict.partial, value: coverage.partial },
    { label: controlsDict.gap, value: coverage.gap },
    { label: controlsDict.issue, value: coverage.issue },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <nav className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href={`/${lang}/studio/${projectId}`} className="hover:text-foreground">
          {project.name}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate">{controlsDict.title}</span>
      </nav>

      <div className="mt-4">
        <h1 className="text-2xl font-semibold">{controlsDict.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{controlsDict.subtitle}</p>
        <p className="mt-2 text-xs text-muted-foreground">{controlsDict.note}</p>
        <p className="mt-1 text-[11px] text-muted-foreground">{controlsDict.readinessHint}</p>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {SECURE_DEVELOPMENT_CONTROLS.map((control) => {
          const row = secureRows.find((r) => r.code === control.code);
          const coverage = row?.coverage ?? { total: 0, implemented: 0, partial: 0, gap: 0, issue: 0 };
          const readiness = controlReadiness(coverage);
          return (
            <section key={control.code} className="rounded-lg border border-border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-mono text-sm font-semibold">{control.code}</h2>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{control.name[locale]}</span>
                  <Badge variant={readiness === "ready" ? "success" : readiness === "partial" ? "warning" : "muted"}>
                    {readiness === "ready" ? controlsDict.ready : controlsDict.notReady}
                  </Badge>
                </div>
              </div>
              <div className="mt-3">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {controlsDict.tasks}
                </h3>
                {row && row.tasks.length > 0 ? (
                  <ul className="mt-1 space-y-0.5">
                    {row.tasks.map((task) => (
                      <li key={task.taskCode} className="text-xs text-muted-foreground">
                        <span className="font-mono">{task.taskCode}</span> — {task.title}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <dl className="mt-3 flex flex-wrap gap-4 text-sm">
                {coverageCounts(coverage).map((item) => (
                  <div key={item.label}>
                    <dt className="text-xs text-muted-foreground">{item.label}</dt>
                    <dd className="font-medium">{item.value}</dd>
                  </div>
                ))}
              </dl>
              {coverage.total === 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">{controlsDict.empty}</p>
              ) : null}
            </section>
          );
        })}
      </div>

      {otherRows.length > 0 ? (
        <section className="mt-6 rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-medium text-muted-foreground">{controlsDict.others}</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">{controlsDict.control}</th>
                  <th className="py-2 pr-4 font-medium">{controlsDict.taskCount}</th>
                  <th className="py-2 font-medium">{controlsDict.requirementCount}</th>
                </tr>
              </thead>
              <tbody>
                {otherRows.map((row) => (
                  <tr key={row.code} className="border-b border-border last:border-0">
                    <td className="py-2 pr-4 font-mono text-xs">{row.code}</td>
                    <td className="py-2 pr-4 tabular-nums">{row.tasks.length}</td>
                    <td className="py-2 tabular-nums">{row.coverage.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
