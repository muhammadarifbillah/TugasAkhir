import "./dashboard.css";
import Link from "next/link";
import { Activity, CheckCircle2, GitPullRequest, ShieldCheck } from "lucide-react";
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
  const items = [
    {
      key: "inProgress",
      Icon: Activity,
      label: dict.dashboard.inProgress,
      value: s.inProgress,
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
        {items.map(({ key, Icon, label, value, hint, isActive, href }) => {
          const cardInner = (
            <div className="dashboard-stat-inner">
              <div className="relative flex flex-1 flex-col items-center justify-center px-5 pb-4 pt-5 text-center">
                <div className="relative z-10 flex items-center justify-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="dashboard-stat-chip flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#2AC66A]/12 text-[#2AC66A] ring-1 ring-inset ring-[#2AC66A]/28 transition-transform duration-200 group-hover:scale-105"
                  >
                    <Icon className="size-4" />
                  </span>
                  <p className="text-[11px] font-semibold leading-tight uppercase tracking-[0.12em] text-muted-foreground">
                    {label}
                  </p>
                </div>
                <Corak variant="busa" base={false} className="pointer-events-none absolute inset-0 opacity-25" />
                <p className="relative z-10 mt-3.5 font-wide text-[2.25rem] leading-none tracking-tight tabular-nums text-[var(--accent-ink)] sm:text-[2.6rem]">
                  {value}
                </p>
              </div>
              <p className="relative z-10 flex min-h-[2.5rem] items-center justify-center border-t border-[var(--border-subtle)] bg-[var(--surface-sub)] px-4 py-2 text-center text-[11px] font-medium leading-snug text-muted-foreground">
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
