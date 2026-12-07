import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { ExportLink } from "@/components/admin/export-link";
import { FilterBar, FilterField, filterInputClass } from "@/components/admin/filter-bar";
import { formatDateTime, formatRelative, initials } from "@/components/admin/format";
import { Pager } from "@/components/admin/pager";
import { SortHeader } from "@/components/admin/sort-header";
import { RoleBadge } from "@/components/admin/status-badge";
import { pageCount, parseAdminParams, queryString } from "@/lib/admin-query";
import { keyProviders, userRows } from "@/lib/admin-data";
import { getDictionary, type Locale } from "@/lib/i18n";

interface PageProps {
  params: Promise<{ lang: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

/** Green for the last week, amber for the last month, muted for older. */
function activityTone(value: Date): "green" | "amber" | "muted" {
  const days = (Date.now() - value.getTime()) / 86_400_000;
  if (days <= 7) return "green";
  if (days <= 30) return "amber";
  return "muted";
}

export default async function AdminUsersPage({ params, searchParams }: PageProps) {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  const sp = (await searchParams) ?? {};

  const query = parseAdminParams(sp, {
    sorts: ["joined", "lastActive", "tokens", "projects"],
    defaultSort: "joined",
    filters: ["role", "projects", "auth", "activity", "provider"],
    defaultDays: 30,
  });
  const [{ rows, total }, providers] = await Promise.all([userRows(query), keyProviders()]);
  const pages = pageCount(total);
  const filtered = query.q !== "" || Object.keys(query.filters).length > 0;
  const basePath = `/${lang}/admin/users`;
  const linkParams = { q: query.q, sort: query.sort, dir: query.dir, ...query.filters };
  const exportHref = `/${lang}/admin/export?${queryString({ type: "users", ...linkParams })}`;

  return (
    <div className="space-y-6">
      <header className="admin-page-head">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-semibold">{dict.admin.users}</h1>
          <span className="admin-count">{total.toLocaleString(lang)}</span>
        </div>
        <ExportLink href={exportHref} label={dict.admin.exportCsv} note={dict.admin.exportLimit} />
      </header>

      <FilterBar action={basePath} resetHref={basePath} dict={dict}>
        <input type="hidden" name="sort" value={query.sort} />
        <input type="hidden" name="dir" value={query.dir} />
        <FilterField label={dict.admin.searchUsers}>
          <input type="search" name="q" defaultValue={query.q} className={filterInputClass} />
        </FilterField>
        <FilterField label={dict.admin.filterRole}>
          <select name="role" defaultValue={query.filters.role ?? "all"} className={filterInputClass}>
            <option value="all">{dict.admin.allRoles}</option>
            <option value="admin">{dict.admin.roleAdmin}</option>
            <option value="developer">{dict.admin.roleDeveloper}</option>
          </select>
        </FilterField>
        <FilterField label={dict.admin.colProjects}>
          <select name="projects" defaultValue={query.filters.projects ?? "all"} className={filterInputClass}>
            <option value="all">{dict.admin.all}</option>
            <option value="some">{dict.admin.projectsSome}</option>
            <option value="none">{dict.admin.projectsNone}</option>
          </select>
        </FilterField>
        <FilterField label={dict.admin.filterAuth}>
          <select name="auth" defaultValue={query.filters.auth ?? "all"} className={filterInputClass}>
            <option value="all">{dict.admin.all}</option>
            <option value="github">{dict.admin.authGithub}</option>
            <option value="password">{dict.admin.authPassword}</option>
            <option value="none">{dict.admin.authUnknown}</option>
          </select>
        </FilterField>
        <FilterField label={dict.admin.filterActivity}>
          <select name="activity" defaultValue={query.filters.activity ?? "all"} className={filterInputClass}>
            <option value="all">{dict.admin.all}</option>
            <option value="noAudit">{dict.admin.noAuditFilter}</option>
            <option value="noChat">{dict.admin.noChatFilter}</option>
          </select>
        </FilterField>
        <FilterField label={dict.admin.filterProvider}>
          <select name="provider" defaultValue={query.filters.provider ?? "all"} className={filterInputClass}>
            <option value="all">{dict.admin.all}</option>
            {providers.map((provider) => (
              <option key={provider} value={provider}>
                {provider}
              </option>
            ))}
          </select>
        </FilterField>
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState
          title={dict.admin.noUsers}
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
                <th>{dict.admin.colEmail}</th>
                <th>{dict.admin.colRole}</th>
                <SortHeader
                  column="projects"
                  label={dict.admin.colProjects}
                  params={query}
                  basePath={basePath}
                  dict={dict}
                  className="admin-num hidden sm:table-cell"
                />
                <SortHeader
                  column="tokens"
                  label={dict.admin.colTokens}
                  params={query}
                  basePath={basePath}
                  dict={dict}
                  className="admin-num hidden md:table-cell"
                />
                <SortHeader
                  column="lastActive"
                  label={dict.admin.colLastActive}
                  params={query}
                  basePath={basePath}
                  dict={dict}
                  className="hidden sm:table-cell"
                />
                <SortHeader
                  column="joined"
                  label={dict.admin.colJoined}
                  params={query}
                  basePath={basePath}
                  dict={dict}
                  className="hidden lg:table-cell"
                />
                <th className="admin-num hidden xl:table-cell">{dict.admin.colKeys}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="flex items-center gap-2.5">
                      <span className="admin-avatar" aria-hidden="true">
                        {initials(user.email ?? "?")}
                      </span>
                      <div className="min-w-0">
                        <Link
                          href={`${basePath}/${user.id}`}
                          className="block truncate font-medium hover:underline"
                          title={user.email ?? undefined}
                        >
                          {user.email ?? dict.admin.noValue}
                        </Link>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground sm:hidden">
                          <span
                            className={`admin-status-dot admin-tone-${
                              user.lastActive ? activityTone(user.lastActive) : "muted"
                            }`}
                            aria-hidden="true"
                          />
                          {user.lastActive ? formatRelative(user.lastActive, lang) : dict.admin.never}
                          <span aria-hidden="true">·</span>
                          {user.projects} {dict.admin.colProjects}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td>
                    <RoleBadge role={user.role} dict={dict} />
                  </td>
                  <td
                    className={`admin-num hidden tabular-nums sm:table-cell ${
                      user.projects === 0 ? "text-muted-foreground" : ""
                    }`}
                  >
                    {user.projects}
                  </td>
                  <td className="admin-num hidden tabular-nums md:table-cell">{user.tokens.toLocaleString(lang)}</td>
                  <td className="hidden whitespace-nowrap text-muted-foreground sm:table-cell">
                    {user.lastActive ? (
                      <span
                        className="inline-flex items-center gap-1.5"
                        title={formatDateTime(user.lastActive, lang)}
                      >
                        <span
                          className={`admin-status-dot admin-tone-${activityTone(user.lastActive)}`}
                          aria-hidden="true"
                        />
                        {formatRelative(user.lastActive, lang)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="admin-status-dot admin-tone-muted" aria-hidden="true" />
                        {dict.admin.never}
                      </span>
                    )}
                  </td>
                  <td className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">
                    {formatDateTime(user.createdAt, lang)}
                  </td>
                  <td className="admin-num hidden whitespace-nowrap text-muted-foreground xl:table-cell">
                    {user.keysActive}/{user.keysTotal}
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
