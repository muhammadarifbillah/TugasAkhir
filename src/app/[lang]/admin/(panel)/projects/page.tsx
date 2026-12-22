import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { ExportLink } from "@/components/admin/export-link";
import { FilterBar, FilterField, filterInputClass } from "@/components/admin/filter-bar";
import { formatDateTime, formatRelative } from "@/components/admin/format";
import { Pager } from "@/components/admin/pager";
import { SortHeader } from "@/components/admin/sort-header";
import { ProjectStatusBadge } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { pageCount, parseAdminParams, queryString } from "@/lib/admin-query";
import { adminProjectRows } from "@/lib/admin-data";
import { getDictionary, type Locale } from "@/lib/i18n";
import { scoreColorClass } from "@/lib/project-stats";

interface PageProps {
  params: Promise<{ lang: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminProjectsPage({ params, searchParams }: PageProps) {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  const stageName = (code: string) => (dict.stages as Record<string, { name: string }>)[code]?.name ?? code;
  const sp = (await searchParams) ?? {};

  const query = parseAdminParams(sp, {
    sorts: ["updated", "score", "name"],
    defaultSort: "updated",
    filters: ["status", "score", "idle", "scan"],
    defaultDays: 30,
  });
  const { rows, total } = await adminProjectRows(query);
  const pages = pageCount(total);
  const filtered = query.q !== "" || Object.keys(query.filters).length > 0;
  const basePath = `/${lang}/admin/projects`;
  const linkParams = { q: query.q, sort: query.sort, dir: query.dir, ...query.filters };
  const exportHref = `/${lang}/admin/export?${queryString({ type: "projects", ...linkParams })}`;

  return (
    <div className="space-y-6">
      <header className="admin-page-head">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-semibold">{dict.admin.projects}</h1>
          <span className="admin-count">{total.toLocaleString(lang)}</span>
        </div>
        <ExportLink href={exportHref} label={dict.admin.exportCsv} note={dict.admin.exportLimit} />
      </header>

      <FilterBar action={basePath} resetHref={basePath} dict={dict}>
        <input type="hidden" name="sort" value={query.sort} />
        <input type="hidden" name="dir" value={query.dir} />
        <FilterField label={dict.admin.searchProjects}>
          <input type="search" name="q" defaultValue={query.q} className={filterInputClass} />
        </FilterField>
        <FilterField label={dict.admin.filterStatus}>
          <select name="status" defaultValue={query.filters.status ?? "all"} className={filterInputClass}>
            <option value="all">{dict.admin.allStatuses}</option>
            <option value="draft">{dict.dashboard.statusDraft}</option>
            <option value="in_progress">{dict.dashboard.statusInProgress}</option>
            <option value="completed">{dict.dashboard.statusCompleted}</option>
          </select>
        </FilterField>
        <FilterField label={dict.dashboard.securityScore}>
          <select name="score" defaultValue={query.filters.score ?? "all"} className={filterInputClass}>
            <option value="all">{dict.admin.all}</option>
            <option value="none">{dict.admin.scoreNone}</option>
          </select>
        </FilterField>
        <FilterField label={dict.admin.attention}>
          <select name="idle" defaultValue={query.filters.idle ?? "all"} className={filterInputClass}>
            <option value="all">{dict.admin.all}</option>
            <option value="7">{dict.admin.attentionIdle}</option>
          </select>
        </FilterField>
        <FilterField label={dict.admin.scanStatus}>
          <select name="scan" defaultValue={query.filters.scan ?? "all"} className={filterInputClass}>
            <option value="all">{dict.admin.all}</option>
            <option value="yes">{dict.admin.scanned}</option>
            <option value="no">{dict.admin.neverScanned}</option>
          </select>
        </FilterField>
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState
          title={dict.admin.noProjects}
          description={filtered ? dict.admin.noMatchHint : undefined}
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
                <SortHeader
                  column="name"
                  label={dict.admin.colName}
                  params={query}
                  basePath={basePath}
                  dict={dict}
                />
                <th className="hidden md:table-cell">{dict.admin.colOwner}</th>
                <th>{dict.dashboard.status}</th>
                <th className="admin-num hidden lg:table-cell">{dict.admin.colStages}</th>
                <SortHeader
                  column="score"
                  label={dict.dashboard.securityScore}
                  params={query}
                  basePath={basePath}
                  dict={dict}
                  className="admin-num admin-th-wrap"
                />
                <th className="admin-num hidden sm:table-cell">{dict.admin.findingsTitle}</th>
                <SortHeader
                  column="updated"
                  label={dict.admin.colUpdated}
                  params={query}
                  basePath={basePath}
                  dict={dict}
                  className="hidden md:table-cell"
                />
              </tr>
            </thead>
            <tbody>
              {rows.map((project) => {
                return (
                  <tr key={project.id}>
                    <td className="max-w-36 lg:max-w-64">
                      <Link
                        href={`${basePath}/${project.id}`}
                        className="block truncate font-medium hover:underline"
                        title={project.name}
                      >
                        {project.name}
                      </Link>
                      {project.idle && (
                        <Badge variant="warning" className="mt-1">
                          {dict.admin.idleBadge}
                        </Badge>
                      )}
                    </td>
                    <td className="hidden max-w-56 truncate text-muted-foreground md:table-cell">
                      <Link
                        href={`/${lang}/admin/users/${project.ownerId}`}
                        className="hover:underline"
                        title={project.owner ?? undefined}
                      >
                        {project.owner ?? dict.admin.noValue}
                      </Link>
                    </td>
                    <td>
                      <ProjectStatusBadge status={project.status} dict={dict} />
                    </td>
                    <td className="admin-num hidden max-w-40 text-muted-foreground lg:table-cell">
                      <span className="tabular-nums">
                        {project.completed}/{project.stages}
                      </span>
                      {project.activeStage && (
                        <p className="truncate text-[11px]" title={stageName(project.activeStage)}>
                          {stageName(project.activeStage)}
                        </p>
                      )}
                    </td>
                    <td>
                      <div className="flex flex-col gap-0.5">
                        {project.score == null ? (
                          <span className="text-muted-foreground">{dict.admin.noValue}</span>
                        ) : (
                          <span
                            className={`admin-score ${scoreColorClass(project.score)}`}
                            title={project.scoreSource ? undefined : dict.admin.scoreNone}
                          >
                            <span className="admin-score-track" aria-hidden="true">
                              <span
                                className="admin-score-bar"
                                style={{ width: `${Math.min(100, Math.max(0, project.score))}%` }}
                              />
                            </span>
                            <span className="tabular-nums font-medium">{project.score}</span>
                          </span>
                        )}
                        {project.scoreSource && (
                          <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                            {project.scoreSource === "scanner"
                              ? dict.admin.scoreSourceScanner
                              : dict.admin.scoreSourceAi}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="admin-num hidden whitespace-nowrap tabular-nums text-muted-foreground sm:table-cell">
                      {project.scanned ? (
                        project.findings === 0 ? (
                          "0"
                        ) : (
                          <span
                            className={
                              project.critical > 0
                                ? "text-danger"
                                : project.high > 0
                                  ? "text-warning"
                                  : undefined
                            }
                            title={`${project.critical}C · ${project.high}H`}
                          >
                            {project.findings}
                          </span>
                        )
                      ) : (
                        <span className="text-xs">{dict.admin.neverScanned}</span>
                      )}
                    </td>
                    <td className="hidden whitespace-nowrap text-muted-foreground md:table-cell">
                      <span title={formatDateTime(project.updatedAt, lang)}>
                        {formatRelative(project.updatedAt, lang)}
                      </span>
                    </td>
                  </tr>
                );
              })}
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
