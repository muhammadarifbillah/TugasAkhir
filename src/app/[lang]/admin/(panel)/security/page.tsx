import Link from "next/link";
import { AlertTriangle, Info, ShieldAlert, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar, FilterField, filterInputClass } from "@/components/admin/filter-bar";
import { formatRelative } from "@/components/admin/format";
import { Pager } from "@/components/admin/pager";
import { SeverityBadge } from "@/components/admin/status-badge";
import { pageCount, parseAdminParams, queryString } from "@/lib/admin-query";
import { projectOptions, securityRows } from "@/lib/admin-data";
import { getDictionary, type Locale } from "@/lib/i18n";

interface PageProps {
  params: Promise<{ lang: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminSecurityPage({ params, searchParams }: PageProps) {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  const sp = (await searchParams) ?? {};

  const query = parseAdminParams(sp, {
    sorts: ["created"],
    defaultSort: "created",
    filters: ["severity", "project"],
    defaultDays: 30,
    allowAllDays: true,
  });
  const [{ rows, total, counts }, projects] = await Promise.all([
    securityRows(query, sp.days ? query.days : undefined),
    projectOptions(),
  ]);
  const pages = pageCount(total);
  const filtered = Object.keys(query.filters).length > 0;
  const basePath = `/${lang}/admin/security`;
  const linkParams = {
    sort: query.sort,
    dir: query.dir,
    days: sp.days ? query.days : undefined,
    ...query.filters,
  };
  const severityOrder = ["critical", "high", "medium", "low"] as const;
  const severityLabel = {
    critical: dict.admin.severityCritical,
    high: dict.admin.severityHigh,
    medium: dict.admin.severityMedium,
    low: dict.admin.severityLow,
  };
  const severityTone = { critical: "red", high: "amber", medium: "blue", low: "muted" } as const;
  const severityIcon = { critical: ShieldAlert, high: AlertTriangle, medium: Info, low: ShieldCheck } as const;

  return (
    <div className="space-y-6">
      <header className="admin-page-head">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">{dict.admin.security}</h1>
            <span className="admin-count">{total.toLocaleString(lang)}</span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{dict.admin.securitySubtitle}</p>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {severityOrder.map((severity) => {
          const Icon = severityIcon[severity];
          const active = query.filters.severity === severity;
          return (
            <Link
              key={severity}
              href={`${basePath}?${queryString({ ...linkParams, severity, page: 1 })}`}
              aria-current={active ? "true" : undefined}
              className={`admin-stat admin-tone-${severityTone[severity]} ${active ? "is-active" : ""}`}
            >
              <span className="admin-stat-icon">
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="admin-stat-label block">{severityLabel[severity]}</span>
                <span className="admin-stat-value block">{counts[severity] ?? 0}</span>
              </span>
            </Link>
          );
        })}
      </section>

      <FilterBar action={basePath} resetHref={basePath} dict={dict}>
        <FilterField label={dict.admin.filterSeverity}>
          <select name="severity" defaultValue={query.filters.severity ?? "all"} className={filterInputClass}>
            <option value="all">{dict.admin.allSeverities}</option>
            <option value="critical">{dict.admin.severityCritical}</option>
            <option value="high">{dict.admin.severityHigh}</option>
            <option value="medium">{dict.admin.severityMedium}</option>
            <option value="low">{dict.admin.severityLow}</option>
          </select>
        </FilterField>
        <FilterField label={dict.admin.filterProject}>
          <select name="project" defaultValue={query.filters.project ?? "all"} className={filterInputClass}>
            <option value="all">{dict.admin.allProjects}</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label={dict.admin.filterDays}>
          <select
            name="days"
            defaultValue={sp.days ? (query.days === 0 ? "all" : String(query.days)) : "all"}
            className={filterInputClass}
          >
            <option value="all">{dict.admin.all}</option>
            <option value="7">{dict.admin.days7}</option>
            <option value="30">{dict.admin.days30}</option>
            <option value="90">{dict.admin.days90}</option>
          </select>
        </FilterField>
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState
          title={dict.admin.noFindings}
          description={filtered ? dict.admin.noMatchHint : dict.admin.notScanned}
          action={
            filtered ? (
              <Link href={basePath} className="text-sm text-primary hover:underline">
                {dict.admin.reset}
              </Link>
            ) : undefined
          }
        />
      ) : (
        <section className="admin-card overflow-x-auto">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{dict.admin.colSeverity}</th>
                <th>{dict.admin.colProject}</th>
                <th className="admin-num">{dict.admin.colFindings}</th>
                <th className="hidden sm:table-cell">{dict.admin.colTime}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.projectId}-${row.severity}`}>
                  <td>
                    <SeverityBadge severity={row.severity} dict={dict} />
                  </td>
                  <td className="max-w-72 truncate font-medium">
                    <Link
                      href={`/${lang}/admin/projects/${row.projectId}`}
                      className="hover:underline"
                    >
                      {row.projectName}
                    </Link>
                  </td>
                  <td className="admin-num tabular-nums">{row.count.toLocaleString(lang)}</td>
                  <td className="hidden whitespace-nowrap text-muted-foreground sm:table-cell">
                    {formatRelative(row.latestAt, lang)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <Pager
        page={query.page}
        pages={pages}
        total={total}
        params={linkParams}
        basePath={basePath}
        dict={dict}
      />
    </div>
  );
}
