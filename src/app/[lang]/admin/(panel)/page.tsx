import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Coins,
  FolderKanban,
  ShieldCheck,
  Users,
} from "lucide-react";
import { ProjectStatusBadge } from "@/components/admin/status-badge";
import { formatDateTime } from "@/components/admin/format";
import { auditActionLabel } from "@/lib/admin-labels";
import { parseAdminParams } from "@/lib/admin-query";
import {
  adminProjectRows,
  attentionCounts,
  avgSecurityScore,
  recentDayKeys,
  sinceDays,
  stageFunnel,
  topUsersByTokens,
  usageSeries,
} from "@/lib/admin-data";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { scoreColorClass } from "@/lib/project-stats";

interface PageProps {
  params: Promise<{ lang: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminOverviewPage({ params, searchParams }: PageProps) {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  const sp = (await searchParams) ?? {};
  const query = parseAdminParams(sp, { sorts: ["updated"], defaultSort: "updated" });
  const base = `/${lang}/admin`;
  const since = sinceDays(query.days);

  const [users, projects, active, avgScore, series, chartSeries, recent, events, attention, topUsers, funnel] =
    await Promise.all([
      prisma.user.count(),
      prisma.project.count(),
      prisma.project.count({ where: { status: "in_progress" } }),
      avgSecurityScore(),
      usageSeries(since),
      usageSeries(sinceDays(14)),
      adminProjectRows({ ...query, page: 1 }),
      prisma.auditLog.findMany({
        take: 6,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          action: true,
          createdAt: true,
          user: { select: { email: true } },
        },
      }),
      attentionCounts(),
      topUsersByTokens(since),
      stageFunnel(),
    ]);

  const tokens = series.reduce((sum, point) => sum + point.prompt + point.completion, 0);
  const byDay = new Map(chartSeries.map((point) => [point.day, point]));
  const days = recentDayKeys(14);
  const peak = Math.max(
    1,
    ...days.map((day) => {
      const point = byDay.get(day);
      return (point?.prompt ?? 0) + (point?.completion ?? 0);
    }),
  );
  const topMax = Math.max(1, ...topUsers.map((row) => row.tokens));
  const funnelMax = Math.max(1, ...funnel.map((row) => row.total));

  const scoredProjects = Math.max(0, projects - attention.projectsWithoutScore);
  const stats = [
    { key: "users", label: dict.admin.statUsers, value: users, icon: Users, tone: "primary" },
    { key: "projects", label: dict.admin.statProjects, value: projects, icon: FolderKanban, tone: "primary" },
    { key: "active", label: dict.admin.statActive, value: active, icon: Activity, tone: "primary" },
    {
      key: "score",
      label: dict.admin.statScore,
      value: avgScore ?? dict.admin.scoreNone,
      icon: ShieldCheck,
      tone: "primary",
      hint: dict.admin.scoreCoverage
        .replace("{scored}", String(scoredProjects))
        .replace("{total}", String(projects)),
    },
    {
      key: "tokens",
      label: dict.admin.windowLabel.replace("{days}", String(query.days)),
      value: tokens.toLocaleString(lang),
      unit: dict.admin.tokenUnit,
      icon: Coins,
      tone: "primary",
    },
    {
      key: "critical",
      label: dict.admin.statCritical,
      value: attention.criticalFindings,
      icon: AlertTriangle,
      tone: attention.criticalFindings > 0 ? "red" : "primary",
    },
  ];

  const attentionRows = [
    {
      key: "critical",
      label: dict.admin.attentionCritical,
      value: attention.criticalFindings,
      href: `${base}/security?severity=critical`,
      dot: "text-danger",
    },
    {
      key: "score",
      label: dict.admin.attentionNoScore,
      value: attention.projectsWithoutScore,
      href: `${base}/projects?score=none`,
      dot: "text-warning",
    },
    {
      key: "idle",
      label: dict.admin.attentionIdle,
      value: attention.idleProjects,
      href: `${base}/projects?idle=7`,
      dot: "text-warning",
    },
    {
      key: "noProjects",
      label: dict.admin.attentionNoProjects,
      value: attention.usersWithoutProjects,
      href: `${base}/users?projects=none`,
      dot: "text-info",
    },
  ];

  return (
    <div className="space-y-6">
      <header className="admin-page-head">
        <div>
          <h1 className="text-xl font-semibold">{dict.admin.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{dict.admin.subtitle}</p>
        </div>
        <nav className="admin-seg" aria-label={dict.admin.filterDays}>
          {[7, 30, 90].map((range) => (
            <Link key={range} href={`${base}?days=${range}`} aria-current={query.days === range ? "true" : undefined}>
              {range === 7 ? dict.admin.days7 : range === 30 ? dict.admin.days30 : dict.admin.days90}
            </Link>
          ))}
        </nav>
      </header>

      <section className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 2xl:grid-cols-6">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.key} data-stat={stat.key} className={`admin-stat admin-tone-${stat.tone}`}>
              <span className="admin-stat-icon">
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="admin-stat-label">{stat.label}</p>
                <p className="admin-stat-value">
                  {stat.value}
                  {"unit" in stat && stat.unit && <span className="admin-stat-unit">{stat.unit}</span>}
                </p>
                {"hint" in stat && stat.hint && <p className="admin-stat-hint">{stat.hint}</p>}
              </div>
            </div>
          );
        })}
      </section>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className="admin-card admin-card-chart p-4 xl:col-span-2" aria-label={dict.admin.usage14}>
          <h2 className="text-sm font-medium">{dict.admin.usage14}</h2>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{dict.admin.chartHint}</p>
          <figure className="m-0">
            <figcaption className="sr-only">
              {dict.admin.usage14}: {dict.admin.windowLabel.replace("{days}", "14")}
            </figcaption>
            <div className="admin-chart">
              {days.map((day) => {
                const point = byDay.get(day);
                const prompt = point?.prompt ?? 0;
                const completion = point?.completion ?? 0;
                const total = prompt + completion;
                const height = total === 0 ? 0 : Math.max(3, Math.round((total / peak) * 100));
                const promptShare = total === 0 ? 0 : Math.round((prompt / total) * 100);
                return (
                  <div key={day} className="admin-chart-col" aria-hidden="true" data-tip={`${day}: ${total.toLocaleString(lang)} ${dict.admin.tokenUnit}`}>
                    {total > 0 ? (
                      <div className="admin-chart-bar" style={{ height: `${height}%` }}>
                        <span
                          className="admin-chart-seg-completion"
                          style={{ height: `${100 - promptShare}%` }}
                        />
                        <span className="admin-chart-seg-prompt" style={{ height: `${promptShare}%` }} />
                      </div>
                    ) : (
                      <div className="admin-chart-bar bg-muted" style={{ height: "2px" }} />
                    )}
                    <span className="admin-chart-label">{day.slice(8)}</span>
                  </div>
                );
              })}
            </div>
          </figure>
          <table className="sr-only">
            <caption>{dict.admin.usage14}</caption>
            <thead>
              <tr>
                <th scope="col">{dict.admin.colTime}</th>
                <th scope="col">{dict.admin.prompt}</th>
                <th scope="col">{dict.admin.completion}</th>
              </tr>
            </thead>
            <tbody>
              {days.map((day) => {
                const point = byDay.get(day);
                return (
                  <tr key={day}>
                    <th scope="row">{day}</th>
                    <td>{(point?.prompt ?? 0).toLocaleString(lang)}</td>
                    <td>{(point?.completion ?? 0).toLocaleString(lang)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="admin-chart-legend" aria-hidden="true">
            <span className="admin-chart-key">{dict.admin.prompt}</span>
            <span className="admin-chart-key admin-chart-key-completion">{dict.admin.completion}</span>
          </div>
        </section>

        <section className="admin-card p-4" aria-label={dict.admin.attention}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium">{dict.admin.attention}</h2>
          </div>
          <ul className="mt-3 divide-y">
            {attentionRows.map((row) => (
              <li key={row.key}>
                <Link
                  href={row.href}
                  className="group flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                    <span className={`admin-badge-dot ${row.dot}`} aria-hidden="true" />
                    <span className="truncate">{row.label}</span>
                  </span>
                  <span className="tabular-nums font-medium group-hover:text-foreground">{row.value}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-muted-foreground">{dict.admin.attentionHint}</p>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="admin-card" aria-label={dict.admin.topUsers}>
          <h2 className="flex items-baseline justify-between gap-3 px-4 py-3 text-sm font-medium">
            {dict.admin.topUsers}
            <span className="text-xs font-normal text-muted-foreground">
              {dict.admin.windowLabel.replace("{days}", String(query.days))}
            </span>
          </h2>
          {topUsers.length === 0 ? (
            <p className="px-4 pb-4 text-xs text-muted-foreground">{dict.admin.noData}</p>
          ) : (
            <div className="admin-rank">
              {topUsers.map((row, index) => (
                <Link key={row.id} href={`${base}/users/${row.id}`} className="admin-rank-row">
                  <span className="admin-rank-no">{index + 1}</span>
                  <span className="admin-rank-main">
                    <span className="admin-rank-title">{row.email ?? dict.admin.noValue}</span>
                    <span className="admin-rank-track">
                      <span
                        className="admin-rank-bar"
                        style={{ width: `${Math.max(4, Math.round((row.tokens / topMax) * 100))}%` }}
                      />
                    </span>
                  </span>
                  <span className="admin-rank-value">
                    {row.tokens.toLocaleString(lang)} {dict.admin.tokenUnit}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="admin-card" aria-label={dict.admin.stageFunnel}>
          <h2 className="px-4 py-3 text-sm font-medium">{dict.admin.stageFunnel}</h2>
          {funnel.length === 0 ? (
            <p className="px-4 pb-4 text-xs text-muted-foreground">{dict.admin.noData}</p>
          ) : (
            <div className="admin-funnel">
              {funnel.map((row) => {
                const label = row.code
                  ? ((dict.stages as Record<string, { name: string }>)[row.code]?.name ?? row.code)
                  : row.done
                    ? dict.admin.stageDone
                    : dict.admin.stageNone;
                return (
                  <div key={row.code ?? (row.done ? "done" : "none")} className="admin-funnel-row">
                    <div className="admin-funnel-head">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="tabular-nums">{row.total}</span>
                    </div>
                    <div className="admin-funnel-track">
                      <div
                        className="admin-funnel-bar"
                        style={{ width: `${Math.round((row.total / funnelMax) * 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-4 2xl:grid-cols-2">
        <section className="admin-card overflow-x-auto" aria-label={dict.admin.recentProjects}>
          <div className="flex items-center justify-between px-4 py-3">
            <h2 className="text-sm font-medium">{dict.admin.recentProjects}</h2>
            <Link href={`${base}/projects`} className="text-xs text-muted-foreground hover:text-foreground">
              {dict.admin.viewAll}
            </Link>
          </div>
          <table className="admin-table">
            <thead>
              <tr>
                <th>{dict.admin.colName}</th>
                <th>{dict.admin.colOwner}</th>
                <th>{dict.dashboard.status}</th>
                <th className="admin-num">{dict.dashboard.securityScore}</th>
                <th>{dict.admin.colUpdated}</th>
              </tr>
            </thead>
            <tbody>
              {recent.rows.slice(0, 6).map((project) => (
                <tr key={project.id}>
                  <td className="max-w-48 truncate font-medium">
                    <Link
                      href={`${base}/projects/${project.id}`}
                      className="hover:underline"
                      title={project.name}
                    >
                      {project.name}
                    </Link>
                  </td>
                  <td className="max-w-48 truncate text-muted-foreground" title={project.owner ?? undefined}>
                    {project.owner ?? dict.admin.noValue}
                  </td>
                  <td>
                    <ProjectStatusBadge status={project.status} dict={dict} />
                  </td>
                  <td className={`admin-num font-medium ${scoreColorClass(project.score)}`}>
                    {project.score ?? dict.admin.scoreNone}
                  </td>
                  <td className="whitespace-nowrap text-muted-foreground">
                    {formatDateTime(project.updatedAt, lang)}
                  </td>
                </tr>
              ))}
              {recent.rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-muted-foreground">
                    {dict.admin.noData}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        <section className="admin-card overflow-x-auto" aria-label={dict.admin.recentActivity}>
          <div className="flex items-center justify-between px-4 py-3">
            <h2 className="text-sm font-medium">{dict.admin.recentActivity}</h2>
            <Link href={`${base}/audit`} className="text-xs text-muted-foreground hover:text-foreground">
              {dict.admin.viewAll}
            </Link>
          </div>
          <table className="admin-table">
            <thead>
              <tr>
                <th>{dict.admin.colAction}</th>
                <th>{dict.admin.colEmail}</th>
                <th>{dict.admin.colTime}</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id}>
                  <td>{auditActionLabel(event.action, dict)}</td>
                  <td className="max-w-40 truncate text-muted-foreground">{event.user?.email ?? dict.admin.noValue}</td>
                  <td className="whitespace-nowrap text-muted-foreground">
                    {formatDateTime(event.createdAt, lang)}
                  </td>
                </tr>
              ))}
              {events.length === 0 && (
                <tr>
                  <td colSpan={3} className="text-muted-foreground">
                    {dict.admin.noData}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
