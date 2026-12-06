import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Layers, ListChecks, ShieldAlert } from "lucide-react";
import { formatDateTime } from "@/components/admin/format";
import { ProjectStatusBadge, SeverityBadge } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { auditActionLabel } from "@/lib/admin-labels";
import { recordAdminView } from "@/lib/admin-audit";
import { projectDetail } from "@/lib/admin-data";
import { getDictionary, type Locale } from "@/lib/i18n";
import { getScoreInfo, scoreColorClass } from "@/lib/project-stats";

function humanize(value: string): string {
  return value.replaceAll("_", " ");
}

export default async function AdminProjectDetailPage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}) {
  const { lang, id } = await params;
  const dict = await getDictionary(lang as Locale);
  const detail = await projectDetail(id);
  if (!detail) notFound();
  await recordAdminView({ targetType: "project", projectId: id });

  const { project, stages, findings, requirements, deliverables, revisions, audit } = detail;
  const basePath = `/${lang}/admin`;
  const score = getScoreInfo(project.globalSpec);
  const severityOrder = ["critical", "high", "medium", "low"] as const;
  const requirementOrder = ["verified", "implemented", "recommended", "gap", "issue"] as const;
  const requirementLabel: Record<string, string> = {
    verified: dict.admin.reqVerified,
    implemented: dict.admin.reqImplemented,
    recommended: dict.admin.reqRecommended,
    gap: dict.admin.reqGap,
    issue: dict.admin.reqIssue,
  };
  const stageDone = stages.filter((stage) => stage.status === "completed").length;
  const findingsTotal = severityOrder.reduce((sum, severity) => sum + (findings.counts[severity] ?? 0), 0);
  const highRisk = (findings.counts.critical ?? 0) + (findings.counts.high ?? 0);
  const stageStatusLabel = (status: string) =>
    status === "completed"
      ? dict.dashboard.statusCompleted
      : status === "in_progress"
        ? dict.dashboard.statusInProgress
        : humanize(status);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <Link
          href={`${basePath}/projects`}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          {dict.admin.backToProjects}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">{project.name}</h1>
          <ProjectStatusBadge status={project.status} dict={dict} />
        </div>
        {project.description && <p className="text-sm text-muted-foreground">{project.description}</p>}
      </header>

      <section className="grid grid-cols-3 gap-3">
        <div className="admin-stat admin-tone-primary">
          <span className="admin-stat-icon">
            <Layers aria-hidden="true" className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="admin-stat-label block">{dict.admin.stageProgress}</span>
            <span className="admin-stat-value block">
              {stageDone}/{stages.length}
            </span>
          </span>
        </div>
        <div className={`admin-stat ${highRisk > 0 ? "admin-tone-red" : "admin-tone-green"}`}>
          <span className="admin-stat-icon">
            <ShieldAlert aria-hidden="true" className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="admin-stat-label block">{dict.admin.findingsTitle}</span>
            <span className="admin-stat-value block">{findingsTotal}</span>
          </span>
        </div>
        <div className="admin-stat admin-tone-blue">
          <span className="admin-stat-icon">
            <ListChecks aria-hidden="true" className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="admin-stat-label block">{dict.admin.reqVerified}</span>
            <span className="admin-stat-value block">{requirements.verified ?? 0}</span>
          </span>
        </div>
      </section>

      <section className="admin-card p-4" aria-label={dict.admin.projectDetail}>
        <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
          <Fact
            label={dict.admin.colOwner}
            value={
              <Link href={`${basePath}/users/${project.ownerId}`} className="hover:underline">
                {project.ownerEmail ?? dict.admin.noValue}
              </Link>
            }
          />
          <Fact label={dict.admin.colVersion} value={project.currentVersion} />
          <Fact
            label={dict.admin.colType}
            value={project.template ? humanize(project.template) : dict.admin.noValue}
          />
          <Fact label={dict.dashboard.stack} value={project.stack || dict.admin.noValue} />
          <Fact label={dict.admin.colCreated} value={formatDateTime(project.createdAt, lang)} />
          <Fact label={dict.admin.colUpdated} value={formatDateTime(project.updatedAt, lang)} />
          <Fact
            label={dict.dashboard.requirements}
            value={project.targets.join(", ") || dict.admin.noValue}
          />
          <div>
            <dt className="text-xs uppercase tracking-[0.08em] text-muted-foreground">
              {dict.dashboard.securityScore}
            </dt>
            <dd className="mt-0.5 flex flex-wrap items-center gap-2">
              <span className={`tabular-nums font-medium ${scoreColorClass(score.score)}`}>
                {score.score ?? dict.admin.scoreNone}
              </span>
              {score.source && (
                <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {score.source === "scanner" ? dict.admin.scoreSourceScanner : dict.admin.scoreSourceAi}
                </span>
              )}
              {score.stale && <Badge variant="warning">{dict.admin.scoreStale}</Badge>}
            </dd>
          </div>
        </dl>
      </section>

      <section className="admin-card" aria-label={dict.admin.stageProgress}>
        <h2 className="px-4 py-3 text-sm font-medium">{dict.admin.stageProgress}</h2>
        <table className="admin-table">
          <thead>
            <tr>
              <th>{dict.admin.colName}</th>
              <th>{dict.dashboard.status}</th>
              <th>{dict.admin.colStages}</th>
              <th>{dict.admin.colUpdated}</th>
            </tr>
          </thead>
          <tbody>
            {stages.map((stage) => (
              <tr key={stage.code}>
                <td className="font-medium">{stage.name}</td>
                <td className="text-muted-foreground">{stageStatusLabel(stage.status)}</td>
                <td className="w-56">
                  <div className="flex items-center gap-2">
                    <Progress
                      className="flex-1"
                      value={stage.percentage}
                      aria-label={`${stage.name} ${stage.percentage}%`}
                    />
                    <span className="w-9 text-end text-xs tabular-nums text-muted-foreground">
                      {stage.percentage}%
                    </span>
                  </div>
                </td>
                <td className="whitespace-nowrap text-muted-foreground">
                  {stage.completedAt
                    ? formatDateTime(stage.completedAt, lang)
                    : stage.startedAt
                      ? formatDateTime(stage.startedAt, lang)
                      : dict.admin.noValue}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="admin-card" aria-label={dict.admin.findingsTitle}>
          <h2 className="flex items-center justify-between gap-3 px-4 py-3 text-sm font-medium">
            {dict.admin.findingsTitle}
            <Link
              href={`${basePath}/security?project=${project.id}`}
              className="text-xs font-normal text-muted-foreground hover:text-foreground"
            >
              {dict.admin.viewAll}
            </Link>
          </h2>
          <div className="flex flex-wrap gap-2 px-4 pb-3">
            {severityOrder.map((severity) => (
              <span key={severity} className="flex items-center gap-1.5 text-xs">
                <SeverityBadge severity={severity} dict={dict} />
                <span className="tabular-nums text-muted-foreground">{findings.counts[severity] ?? 0}</span>
              </span>
            ))}
          </div>
          {findings.latest.length === 0 ? (
            <p className="px-4 pb-4 text-xs text-muted-foreground">
              {score.scannedAt ? dict.admin.findingsClean : dict.admin.notScanned}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>{dict.admin.colTitle}</th>
                    <th>{dict.admin.colSeverity}</th>
                    <th>{dict.admin.colFileLine}</th>
                    <th>{dict.admin.colCweOwasp}</th>
                  </tr>
                </thead>
                <tbody>
                  {findings.latest.map((finding) => (
                    <tr key={finding.id}>
                      <td className="max-w-64">
                        <p className="truncate">{finding.title}</p>
                        <p className="text-[11px] text-muted-foreground">{finding.tool}</p>
                      </td>
                      <td>
                        <SeverityBadge severity={finding.severity} dict={dict} />
                      </td>
                      <td className="whitespace-nowrap text-xs text-muted-foreground">
                        {finding.filePath
                          ? `${finding.filePath}${finding.line ? `:${finding.line}` : ""}`
                          : dict.admin.noValue}
                      </td>
                      <td className="text-xs text-muted-foreground">
                        {[finding.cwe, finding.owasp].filter(Boolean).join(" · ") || dict.admin.noValue}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-card p-4" aria-label={dict.admin.requirementsTitle}>
          <h2 className="text-sm font-medium">{dict.admin.requirementsTitle}</h2>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
            {requirementOrder.map((status) => (
              <div key={status} className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">{requirementLabel[status]}</dt>
                <dd className="tabular-nums">{requirements[status] ?? 0}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="admin-card" aria-label={dict.admin.deliverablesTitle}>
          <h2 className="px-4 py-3 text-sm font-medium">{dict.admin.deliverablesTitle}</h2>
          {deliverables.length === 0 ? (
            <p className="px-4 pb-4 text-xs text-muted-foreground">{dict.admin.noDeliverables}</p>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{dict.admin.colTitle}</th>
                  <th>{dict.admin.colType}</th>
                  <th>{dict.admin.colVersion}</th>
                  <th>{dict.admin.colCreated}</th>
                </tr>
              </thead>
              <tbody>
                {deliverables.map((item) => (
                  <tr key={item.id}>
                    <td className="max-w-56">
                      <p className="truncate">{item.title}</p>
                      {item.githubRepoUrl ? (
                        <a
                          href={item.githubRepoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-info hover:underline"
                        >
                          {dict.admin.openRepo}
                        </a>
                      ) : (
                        item.filePath && (
                          <p className="truncate text-[11px] text-muted-foreground">{item.filePath}</p>
                        )
                      )}
                    </td>
                    <td className="text-xs text-muted-foreground">{humanize(item.type)}</td>
                    <td className="whitespace-nowrap text-muted-foreground">{item.version}</td>
                    <td className="whitespace-nowrap text-muted-foreground">
                      {formatDateTime(item.createdAt, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="admin-card" aria-label={dict.admin.revisionsTitle}>
          <h2 className="px-4 py-3 text-sm font-medium">{dict.admin.revisionsTitle}</h2>
          {revisions.length === 0 ? (
            <p className="px-4 pb-4 text-xs text-muted-foreground">{dict.admin.noRevisions}</p>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{dict.admin.colVersion}</th>
                  <th>{dict.dashboard.status}</th>
                  <th>{dict.admin.colBranch}</th>
                  <th>{dict.admin.colCreated}</th>
                </tr>
              </thead>
              <tbody>
                {revisions.map((revision) => (
                  <tr key={revision.id}>
                    <td className="font-medium">{revision.version}</td>
                    <td className="text-xs text-muted-foreground">{humanize(revision.status)}</td>
                    <td className="text-xs text-muted-foreground">
                      {revision.githubPrUrl ? (
                        <a
                          href={revision.githubPrUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-info hover:underline"
                        >
                          {dict.admin.openPr}
                        </a>
                      ) : (
                        (revision.githubBranch ?? dict.admin.noValue)
                      )}
                    </td>
                    <td className="whitespace-nowrap text-muted-foreground">
                      {formatDateTime(revision.createdAt, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <section className="admin-card overflow-x-auto" aria-label={dict.admin.projectActivity}>
        <h2 className="px-4 py-3 text-sm font-medium">{dict.admin.projectActivity}</h2>
        {audit.length === 0 ? (
          <p className="px-4 pb-4 text-xs text-muted-foreground">{dict.admin.noAudit}</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>{dict.admin.colTime}</th>
                <th>{dict.admin.colAction}</th>
              </tr>
            </thead>
            <tbody>
              {audit.map((row) => (
                <tr key={row.id}>
                  <td className="whitespace-nowrap text-muted-foreground">
                    {formatDateTime(row.createdAt, lang)}
                  </td>
                  <td>{auditActionLabel(row.action, dict)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-[0.08em] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5">{value}</dd>
    </div>
  );
}
