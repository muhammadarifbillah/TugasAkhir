import "./dashboard.css";
import { Activity, CheckCircle2, GitPullRequest, ShieldCheck } from "lucide-react";
import { Corak } from "@/components/landing/corak";
import type { Dictionary } from "@/lib/i18n";
import { dashboardStats } from "@/lib/dashboard-view";

export function DashboardStats({
  cards,
  dict,
}: {
  cards: { status: string; score: number | null; scoreSource: string | null }[];
  dict: Dictionary;
}) {
  const s = dashboardStats(cards);
  const items = [
    {
      key: "inProgress",
      Icon: Activity,
      label: dict.dashboard.inProgress,
      value: s.inProgress,
      hint: dict.dashboard.statInProgressHint,
    },
    {
      key: "completed",
      Icon: CheckCircle2,
      label: dict.dashboard.completed,
      value: s.completed,
      hint: dict.dashboard.statCompletedHint,
    },
    {
      key: "inRevision",
      Icon: GitPullRequest,
      label: dict.dashboard.inRevision,
      value: s.inRevision,
      hint: dict.dashboard.statInRevisionHint,
    },
    {
      key: "avgScore",
      Icon: ShieldCheck,
      label: dict.dashboard.statAvgScore,
      value: s.avgScanScore ?? "—",
      hint: s.avgScanScore === null ? dict.dashboard.statNoScans : dict.dashboard.statAvgScoreHint,
    },
  ];
  return (
    <section aria-labelledby="dashboard-stats-title" className="mb-6">
      <h2 id="dashboard-stats-title" className="sr-only">
        {dict.dashboard.statsTitle}
      </h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {items.map(({ key, Icon, label, value, hint }) => (
          <div key={key} data-stat={key} className="dashboard-stat">
            <div className="dashboard-stat-inner">
              <div className="relative z-10 flex min-h-[3.375rem] items-center justify-between gap-2 border-b-2 border-[#E0C58E] bg-[#3B507D] px-4 py-2.5 dark:border-[#E0C58E] dark:bg-[linear-gradient(105deg,#3B507D_0%,#1C3163_62%,#112250_100%)]">
                <p className="text-[11px] font-semibold leading-tight uppercase tracking-[0.12em] text-[#FCF9F5]">
                  {label}
                </p>
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#E0C58E] text-[#112250] shadow-[0_2px_6px_-2px_rgb(10_21_51/0.45)] dark:text-[#0A1533]"
                >
                  <Icon className="size-4" />
                </span>
              </div>
              <div
                className="relative flex flex-1 flex-col justify-center px-4 py-4"
                style={{ "--corak-foil": "#E0C58E", "--corak-mist": "#3B507D" } as React.CSSProperties}
              >
                <Corak variant="busa" base={false} className="pointer-events-none absolute inset-0 opacity-40 dark:opacity-65" />
                <p className="relative font-wide text-3xl leading-none tabular-nums text-[#112250] sm:text-[2.25rem] dark:text-[#F0DCAD]">
                  {value}
                </p>
              </div>
              <p className="relative min-h-[2.75rem] border-t border-dotted border-[#3B507D]/30 bg-[#EAE2D7]/55 px-4 py-2 text-[11px] leading-snug text-[#3B507D] dark:border-[#E0C58E]/35 dark:bg-[#0A1533]/88 dark:text-[#B9C3D8]">
                {hint}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
