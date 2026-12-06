import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AuditDetails } from "@/components/admin/audit-details";
import { formatDateTime, formatRelative, initials } from "@/components/admin/format";
import { ProjectStatusBadge, RoleBadge, SeverityBadge } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { auditActionLabel } from "@/lib/admin-labels";
import { recordAdminView } from "@/lib/admin-audit";
import { parseAdminParams, queryString } from "@/lib/admin-query";
import { userDetail } from "@/lib/admin-data";
import { getDictionary, type Locale } from "@/lib/i18n";
import { scoreColorClass } from "@/lib/project-stats";

export default async function AdminUserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string; id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { lang, id } = await params;
  const dict = await getDictionary(lang as Locale);
  const sp = (await searchParams) ?? {};
  const query = parseAdminParams(sp, { sorts: ["joined"], defaultSort: "joined" });
  const detail = await userDetail(id, query.days);
  if (!detail) notFound();
  await recordAdminView({ targetType: "user", targetUserId: id });

  const { user, keys, models, projects, findings, usage, audit, auditTotal, chats, messages } =
    detail;
  const basePath = `/${lang}/admin`;
  const severityOrder = ["critical", "high", "medium", "low"] as const;
  const showIp = audit.some((row) => row.ipAddress);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <Link
          href={`${basePath}/users`}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          {dict.admin.backToUsers}
        </Link>
        <div className="flex items-center gap-3">
          <span className="admin-avatar admin-avatar-lg" aria-hidden="true">
            {initials(user.email ?? "?")}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="break-words text-xl font-semibold">
                {user.email ?? dict.admin.noValue}
              </h1>
              <RoleBadge role={user.role} dict={dict} />
            </div>
          </div>
        </div>
      </header>

      <section className="admin-card p-4" aria-label={dict.admin.identity}>
        <h2 className="text-sm font-medium">{dict.admin.identity}</h2>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-3">
          <Fact label={dict.admin.colJoined} value={formatDateTime(user.createdAt, lang)} />
          <Fact
            label={dict.admin.colLastActive}
            value={user.lastActive ? formatRelative(user.lastActive, lang) : dict.admin.never}
          />
          <Fact
            label={dict.admin.authSource}
            value={
              user.hasGithub && user.hasPassword
                ? dict.admin.authBoth
                : user.hasGithub
                  ? dict.admin.authGithub
                  : user.hasPassword
                    ? dict.admin.authPassword
                    : dict.admin.authUnknown
            }
          />
          <Fact label={dict.admin.keysTitle} value={`${keys.active}/${keys.total} ${dict.admin.activeKeys}`} />
          <Fact label={dict.admin.modelsTitle} value={String(models.length)} />
          <Fact label={dict.admin.chatsMessages} value={`${chats} / ${messages}`} />
          <Fact
            label={dict.admin.colLanguage}
            value={user.preferredLanguage.toUpperCase()}
          />
        </dl>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="admin-card" aria-label={dict.admin.keysTitle}>
          <h2 className="px-4 py-3 text-sm font-medium">{dict.admin.keysTitle}</h2>
          {keys.items.length === 0 ? (
            <p className="px-4 pb-4 text-xs text-muted-foreground">{dict.admin.noKeys}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>{dict.admin.colProvider}</th>
                    <th>{dict.admin.filterStatus}</th>
                    <th>{dict.admin.colCreated}</th>
                  </tr>
                </thead>
                <tbody>
                  {keys.items.map((key) => (
                    <tr key={key.id}>
                      <td>{key.providerCode}</td>
                      <td>
                        <Badge variant={key.isActive ? "success" : "muted"}>
                          {key.isActive ? dict.admin.keyActive : dict.admin.keyInactive}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap text-muted-foreground">
                        {formatDateTime(key.createdAt, lang)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-card" aria-label={dict.admin.modelsTitle}>
          <h2 className="px-4 py-3 text-sm font-medium">{dict.admin.modelsTitle}</h2>
          {models.length === 0 ? (
            <p className="px-4 pb-4 text-xs text-muted-foreground">{dict.admin.noModels}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>{dict.admin.colProvider}</th>
                    <th>{dict.admin.colDefaultModel}</th>
                  </tr>
                </thead>
                <tbody>
                  {models.map((model) => (
                    <tr key={model.id}>
                      <td>{model.providerCode}</td>
                      <td>
                        {model.isDefault && <Badge variant="info">{dict.admin.modelDefault}</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="admin-card" aria-label={dict.admin.colProjects}>
        <h2 className="px-4 py-3 text-sm font-medium">{dict.admin.colProjects}</h2>
        {projects.length === 0 ? (
          <p className="px-4 pb-4 text-xs text-muted-foreground">{dict.admin.noProjects}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{dict.admin.colName}</th>
                  <th>{dict.dashboard.status}</th>
                  <th>{dict.admin.colStages}</th>
                  <th>{dict.dashboard.securityScore}</th>
                  <th>{dict.admin.colUpdated}</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((project) => (
                  <tr key={project.id}>
                    <td>
                      <Link href={`${basePath}/projects/${project.id}`} className="font-medium hover:underline">
                        {project.name}
                      </Link>
                    </td>
                    <td>
                      <ProjectStatusBadge status={project.status} dict={dict} />
                    </td>
                    <td className="text-muted-foreground">
                      {project.completed}/{project.stages}
                      {project.activeStage && ` · ${project.activeStage}`}
                    </td>
                    <td className={`tabular-nums font-medium ${scoreColorClass(project.score)}`}>
                      {project.score ?? dict.admin.scoreNone}
                    </td>
                    <td className="whitespace-nowrap text-muted-foreground">
                      {formatDateTime(project.updatedAt, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="admin-card" aria-label={dict.admin.findingsTitle}>
          <h2 className="px-4 py-3 text-sm font-medium">{dict.admin.findingsTitle}</h2>
          <div className="flex flex-wrap gap-2 px-4 pb-3">
            {severityOrder.map((severity) => (
              <span key={severity} className="flex items-center gap-1.5 text-xs">
                <SeverityBadge severity={severity} dict={dict} />
                <span className="tabular-nums text-muted-foreground">{findings.counts[severity] ?? 0}</span>
              </span>
            ))}
          </div>
          {findings.latest.length === 0 ? (
            <p className="px-4 pb-4 text-xs text-muted-foreground">{dict.admin.noFindingsUser}</p>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{dict.admin.colTitle}</th>
                  <th>{dict.admin.colProject}</th>
                  <th>{dict.admin.colTime}</th>
                </tr>
              </thead>
              <tbody>
                {findings.latest.map((finding) => (
                  <tr key={finding.id}>
                    <td className="max-w-64">
                      <p className="truncate">{finding.title}</p>
                      <p className="text-[11px] text-muted-foreground">{finding.tool}</p>
                    </td>
                    <td className="max-w-40 truncate">
                      <Link
                        href={`${basePath}/projects/${finding.projectId}`}
                        className="text-muted-foreground hover:underline"
                      >
                        {finding.projectName}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap text-muted-foreground">
                      {formatRelative(finding.createdAt, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="admin-card p-4" aria-label={dict.admin.usageTitle}>
          <h2 className="text-sm font-medium">
            {dict.admin.usageTitle} ·{" "}
            {dict.admin.windowLabel.replace("{days}", String(query.days))}
          </h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <Fact label={dict.admin.prompt} value={usage.prompt.toLocaleString(lang)} />
            <Fact label={dict.admin.completion} value={usage.completion.toLocaleString(lang)} />
          </dl>
          {usage.bySource.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
              {usage.bySource.map((row) => (
                <li key={row.source} className="flex justify-between gap-3">
                  <span>{row.source}</span>
                  <span className="tabular-nums">{row.tokens.toLocaleString(lang)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[11px] text-muted-foreground">{dict.admin.usageNote}</p>
        </section>
      </div>

      <section className="admin-card overflow-x-auto" aria-label={dict.admin.auditTitle}>
        <h2 className="flex items-center justify-between gap-3 px-4 py-3 text-sm font-medium">
          {dict.admin.auditTitle}
          <span className="flex items-center gap-3 text-xs font-normal text-muted-foreground">
            <span>
              {dict.admin.auditShowing
                .replace("{shown}", String(audit.length))
                .replace("{total}", String(auditTotal))}
            </span>
            {user.email && (
              <Link
                href={`${basePath}/audit?${queryString({ q: user.email, days: 0 })}`}
                className="hover:text-foreground"
              >
                {dict.admin.viewAll}
              </Link>
            )}
          </span>
        </h2>
        {audit.length === 0 ? (
          <p className="px-4 pb-4 text-xs text-muted-foreground">{dict.admin.noAudit}</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>{dict.admin.colTime}</th>
                <th>{dict.admin.colAction}</th>
                {showIp && <th>{dict.admin.colIp}</th>}
                <th>{dict.admin.colDetails}</th>
              </tr>
            </thead>
            <tbody>
              {audit.map((row) => (
                <tr key={row.id}>
                  <td className="whitespace-nowrap text-muted-foreground">
                    {formatDateTime(row.createdAt, lang)}
                  </td>
                  <td>{auditActionLabel(row.action, dict)}</td>
                  {showIp && (
                    <td className="text-muted-foreground">{row.ipAddress ?? dict.admin.noValue}</td>
                  )}
                  <td>
                    <AuditDetails details={row.details} emptyLabel={dict.admin.noValue} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-[0.08em] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5">{value}</dd>
    </div>
  );
}
