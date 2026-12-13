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
    { label: controlsDict.implemented, value: coverage.implemented, tone: coverage.implemented > 0 ? "text-success" : "text-foreground" },
    { label: controlsDict.partial, value: coverage.partial, tone: coverage.partial > 0 ? "text-warning" : "text-foreground" },
    { label: controlsDict.gap, value: coverage.gap, tone: "text-foreground" },
    { label: controlsDict.issue, value: coverage.issue, tone: coverage.issue > 0 ? "text-danger" : "text-foreground" },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <nav className="inline-flex items-center gap-2 rounded-full border border-[#3B507D]/32 bg-card px-3.5 py-1 text-xs text-muted-foreground dark:border-[#E0C58E]/28">
        <Link href={`/${lang}/studio/${projectId}`} className="hover:text-foreground">
          {project.name}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-foreground">{controlsDict.title}</span>
      </nav>

      <div className="fuse-framed-shell mt-4 border-[#7A5A22]/52 bg-[#E0C58E] p-[3px] shadow-[0_2px_4px_rgb(17_34_80/0.08),0_16px_32px_-18px_rgb(17_34_80/0.28)] dark:border-[#F0DCAD]/55 dark:bg-[linear-gradient(135deg,#F0DCAD_0%,#E0C58E_48%,#7A5A22_100%)] dark:p-[2px]">
        <div className="fuse-framed-inner rounded-[11px] border-[#7A5A22]/40 bg-[#112250] bg-[linear-gradient(135deg,#112250_0%,#1C3163_75%,#3B507D_100%)] p-6 text-[#FCF9F5] dark:rounded-[12px] dark:border-[#0A1533]/70 dark:bg-[#112250] dark:bg-[linear-gradient(135deg,#3B507D_0%,#1C3163_46%,#0A1533_100%)]">
          <h1 className="display-type text-2xl text-[#FCF9F5] sm:text-3xl">{controlsDict.title}</h1>
          <p className="mt-1.5 text-sm text-[#F5F0EA]">{controlsDict.subtitle}</p>
          <p className="mt-2 text-xs text-[#B9C3D8]">{controlsDict.note}</p>
          <p className="mt-1 text-[11px] text-[#F0DCAD]">{controlsDict.readinessHint}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {SECURE_DEVELOPMENT_CONTROLS.map((control) => {
          const row = secureRows.find((r) => r.code === control.code);
          const coverage = row?.coverage ?? { total: 0, implemented: 0, partial: 0, gap: 0, issue: 0 };
          const readiness = controlReadiness(coverage);
          return (
            <section key={control.code} className="card-elevated overflow-hidden rounded-[14px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/75">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#E0C58E] bg-[#3B507D] px-4 py-3 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
                <h2 className="font-mono text-sm font-semibold text-[#F0DCAD]">{control.code}</h2>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#F5F0EA]">{control.name[locale]}</span>
                  <span className="rounded-md bg-[#FCF9F5] p-0.5 dark:bg-[#0A1533]">
                    <Badge variant={readiness === "ready" ? "success" : readiness === "partial" ? "warning" : "muted"}>
                      {readiness === "ready" ? controlsDict.ready : controlsDict.notReady}
                    </Badge>
                  </span>
                </div>
              </div>
              <div className="p-5">
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {controlsDict.tasks}
                  </h3>
                  {row && row.tasks.length > 0 ? (
                    <ul className="mt-1 space-y-0.5">
                      {row.tasks.map((task) => (
                        <li key={task.taskCode} className="text-xs text-muted-foreground">
                          <span className="font-mono text-foreground">{task.taskCode}</span> · {task.title}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
                <dl className="mt-3 flex flex-wrap gap-4 text-sm">
                  {coverageCounts(coverage).map((item) => (
                    <div key={item.label}>
                      <dt className="text-xs text-muted-foreground">{item.label}</dt>
                      <dd className={`font-medium tabular-nums ${item.tone}`}>{item.value}</dd>
                    </div>
                  ))}
                </dl>
                {coverage.total === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">{controlsDict.empty}</p>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>

      {otherRows.length > 0 ? (
        <section className="card-elevated mt-6 overflow-hidden rounded-[14px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/75">
          <h2 className="border-b-2 border-[#E0C58E] bg-[#3B507D] px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
            {controlsDict.others}
          </h2>
          <div className="p-5">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/25 text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">{controlsDict.control}</th>
                    <th className="py-2 pr-4 font-medium">{controlsDict.taskCount}</th>
                    <th className="py-2 font-medium">{controlsDict.requirementCount}</th>
                  </tr>
                </thead>
                <tbody>
                  {otherRows.map((row) => (
                    <tr key={row.code} className="border-b border-border/20 last:border-0 transition-colors hover:bg-muted/35">
                      <td className="py-2 pr-4 font-mono text-xs">{row.code}</td>
                      <td className="py-2 pr-4 tabular-nums">{row.tasks.length}</td>
                      <td className="py-2 tabular-nums">{row.coverage.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
