import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { ExportLink } from "@/components/admin/export-link";
import { FilterBar, FilterField, filterInputClass } from "@/components/admin/filter-bar";
import { formatDateTime } from "@/components/admin/format";
import { Pager } from "@/components/admin/pager";
import { AUDIT_ACTIONS, auditActionLabel, auditActionVariant } from "@/lib/admin-labels";
import { pageCount, parseAdminParams, queryString } from "@/lib/admin-query";
import { auditRows, projectOptions } from "@/lib/admin-data";
import { getDictionary, type Locale } from "@/lib/i18n";

interface PageProps {
  params: Promise<{ lang: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminAuditPage({ params, searchParams }: PageProps) {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  const sp = (await searchParams) ?? {};

  const query = parseAdminParams(sp, {
    sorts: ["created"],
    defaultSort: "created",
    filters: ["action", "project"],
    defaultDays: 30,
    allowAllDays: true,
  });
  const [{ rows, total }, projects] = await Promise.all([auditRows(query), projectOptions()]);
  const pages = pageCount(total);
  const filtered = query.q !== "" || Object.keys(query.filters).length > 0;
  const basePath = `/${lang}/admin/audit`;
  const linkParams = {
    q: query.q,
    sort: query.sort,
    dir: query.dir,
    days: query.days,
    ...query.filters,
  };
  const exportHref = `/${lang}/admin/export?${queryString({ type: "audit", ...linkParams })}`;

  return (
    <div className="space-y-6">
      <header className="admin-page-head">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-semibold">{dict.admin.audit}</h1>
          <span className="admin-count">{total.toLocaleString(lang)}</span>
        </div>
        <ExportLink href={exportHref} label={dict.admin.exportCsv} note={dict.admin.exportLimit} />
      </header>

      <FilterBar action={basePath} resetHref={basePath} dict={dict}>
        <FilterField label={dict.admin.searchActor}>
          <input type="search" name="q" defaultValue={query.q} className={filterInputClass} />
        </FilterField>
        <FilterField label={dict.admin.filterAction}>
          <select name="action" defaultValue={query.filters.action ?? "all"} className={filterInputClass}>
            <option value="all">{dict.admin.allActions}</option>
            {AUDIT_ACTIONS.map((action) => (
              <option key={action} value={action}>
                {auditActionLabel(action, dict)}
              </option>
            ))}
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
            defaultValue={query.days === 0 ? "all" : String(query.days)}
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
          title={dict.admin.noAudit}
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
                <th className="hidden md:table-cell">{dict.admin.colTime}</th>
                <th>{dict.admin.colAction}</th>
                <th>{dict.admin.colEmail}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="hidden whitespace-nowrap text-muted-foreground md:table-cell">
                    {formatDateTime(row.createdAt, lang)}
                  </td>
                  <td>
                    <Badge variant={auditActionVariant(row.action)}>
                      {auditActionLabel(row.action, dict)}
                    </Badge>
                    <span className="mt-1 block text-[11px] text-muted-foreground md:hidden">
                      {formatDateTime(row.createdAt, lang)}
                    </span>
                  </td>
                  <td className="max-w-48 truncate">
                    {row.userId ? (
                      <Link href={`/${lang}/admin/users/${row.userId}`} className="hover:underline">
                        {row.email ?? dict.admin.noValue}
                      </Link>
                    ) : (
                      (row.email ?? dict.admin.noValue)
                    )}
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
