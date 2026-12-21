import "./dashboard.css";
import Link from "next/link";
import { Activity, ArrowUpRight, CheckCircle2, GitPullRequest, ShieldCheck } from "lucide-react";
import { Corak } from "@/components/landing/corak";
import type { Dictionary } from "@/lib/i18n";
import { dashboardStats } from "@/lib/dashboard-view";
import { fmt } from "@/lib/format";

export function DashboardStats({
  cards,
  dict,
  lang,
  activeStatus,
  activeSort,
}: {
  cards: { status: string; score: number | null; scoreSource: string | null }[];
  dict: Dictionary;
  lang?: string;
  activeStatus?: string;
  activeSort?: string;
}) {
  const s = dashboardStats(cards);
  const total = Math.max(cards.length, 1);
  const share = (n: number) => Math.round((n / total) * 100);
  const countTicks = (n: number) => (n === 0 ? 0 : Math.max(1, Math.round((n / total) * 10)));
  const items = [
    {
      key: "inProgress",
      Icon: Activity,
      label: dict.dashboard.inProgress,
      value: s.inProgress,
      ticks: countTicks(s.inProgress),
      unitMeta: cards.length > 0 ? `${share(s.inProgress)}%` : null,
      hint: dict.dashboard.statInProgressHint,
      isActive: activeStatus === "in_progress",
      href: lang
        ? activeStatus === "in_progress"
          ? `/${lang}/dashboard`
          : `/${lang}/dashboard?status=in_progress`
        : undefined,
    },
    {
      key: "completed",
      Icon: CheckCircle2,
      label: dict.dashboard.completed,
      value: s.completed,
      ticks: countTicks(s.completed),
      unitMeta: cards.length > 0 ? `${share(s.completed)}%` : null,
      hint: dict.dashboard.statCompletedHint,
      isActive: activeStatus === "completed",
      href: lang
        ? activeStatus === "completed"
          ? `/${lang}/dashboard`
          : `/${lang}/dashboard?status=completed`
        : undefined,
    },
    {
      key: "inRevision",
      Icon: GitPullRequest,
      label: dict.dashboard.inRevision,
      value: s.inRevision,
      ticks: countTicks(s.inRevision),
      unitMeta: cards.length > 0 ? `${share(s.inRevision)}%` : null,
      hint: dict.dashboard.statInRevisionHint,
      isActive: activeStatus === "in_revision",
      href: lang
        ? activeStatus === "in_revision"
          ? `/${lang}/dashboard`
          : `/${lang}/dashboard?status=in_revision`
        : undefined,
    },
    {
      key: "avgScore",
      Icon: ShieldCheck,
      label: dict.dashboard.statAvgScore,
      value: s.avgScanScore ?? "—",
      ticks: s.avgScanScore === null ? 0 : Math.max(1, Math.round(s.avgScanScore / 10)),
      unitMeta: s.avgScanScore === null ? null : "/100",
      hint: s.avgScanScore === null ? dict.dashboard.statNoScans : dict.dashboard.statAvgScoreHint,
      isActive: activeSort === "score_asc",
      href: lang
        ? activeSort === "score_asc"
          ? `/${lang}/dashboard`
          : `/${lang}/dashboard?sort=score_asc`
        : undefined,
    },
  ];
  return (
    <section aria-labelledby="dashboard-stats-title" className="mb-5">
      <h2 id="dashboard-stats-title" className="sr-only">
        {dict.dashboard.statsTitle}
      </h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {items.map(({ key, Icon, label, value, ticks, unitMeta, hint, isActive, href }) => {
          const cardInner = (
            <div className="dashboard-stat-inner">
              <div className="relative z-10 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)]/75 px-3 py-2.5 sm:gap-2.5 sm:px-5 sm:py-3">
                <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                  <span
                    aria-hidden="true"
                    className="dashboard-stat-chip flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#2AC66A]/12 text-[#2AC66A] ring-1 ring-inset ring-[#2AC66A]/28 transition-transform duration-200 group-hover:scale-105"
                  >
                    <Icon className="size-4" />
                  </span>
                  <p className="text-[11px] leading-tight font-semibold tracking-[0.01em] text-foreground/85 sm:truncate sm:text-xs">
                    {label}
                  </p>
                </div>
                {href && (
                  <ArrowUpRight
                    aria-hidden="true"
                    className="hidden size-3.5 shrink-0 text-muted-foreground/70 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent-ink)] sm:block"
                  />
                )}
              </div>
              <div className="relative flex flex-1 flex-col justify-between px-4 pb-3.5 pt-4 sm:px-5">
                <Corak variant="busa" base={false} className="pointer-events-none absolute inset-0 opacity-45" />
                <div className="relative z-10 flex items-baseline justify-between gap-2">
                  <p className="font-wide text-[2.25rem] leading-none tracking-tight tabular-nums text-[var(--accent-ink)] sm:text-[2.6rem]">
                    {value}
                  </p>
                  {unitMeta && (
                    <div className="font-mono text-xs font-medium tabular-nums text-muted-foreground">
                      {unitMeta}
                    </div>
                  )}
                </div>
                <div aria-hidden="true" className="relative z-10 mt-3.5 grid grid-cols-10 gap-1">
                  {Array.from({ length: 10 }, (_, idx) => (
                    <div
                      key={idx}
                      className={idx < ticks ? "dashboard-stat-tick-on h-1.5 rounded-[2px]" : "dashboard-stat-tick-off h-1.5 rounded-[2px]"}
                    />
                  ))}
                </div>
              </div>
              <p className="relative z-10 flex min-h-[2.25rem] items-center border-t border-[var(--border-subtle)]/80 bg-[var(--surface-sub)]/75 px-4 py-2 text-left text-[11px] font-medium leading-snug text-muted-foreground sm:px-5">
                {hint}
              </p>
            </div>
          );
          return (
            <div
              key={key}
              data-stat={key}
              data-active={isActive ? "true" : undefined}
              className="dashboard-stat"
            >
              {href ? (
                <Link
                  href={href}
                  scroll={false}
                  aria-label={fmt(dict.dashboard.filterByStat, { label })}
                  aria-current={isActive ? "true" : undefined}
                  className="group block h-full rounded-[1rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {cardInner}
                </Link>
              ) : (
                cardInner
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
