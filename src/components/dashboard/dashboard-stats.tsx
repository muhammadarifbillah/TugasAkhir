import "./dashboard.css";
import { Activity, CheckCircle2, GitPullRequest, ShieldCheck } from "lucide-react";
import { Corak } from "@/components/landing/corak";
import type { Dictionary } from "@/lib/i18n";
import { dashboardStats } from "@/lib/dashboard-view";

// Decorative icon chips: restrained optical sapphire tint with foreground glyph. The label carries the meaning.
const ICON_CHIP = "bg-[#E0C58E]/15 text-foreground ring-1 ring-[#E0C58E]/60 dark:ring-[#E0C58E]/35";

export function DashboardStats({
  cards,
  dict,
}: {
  cards: { status: string; score: number | null; scoreSource: string | null }[];
  dict: Dictionary;
}) {
  const s = dashboardStats(cards);
  const items = [
    { key: "inProgress", Icon: Activity, label: dict.dashboard.inProgress, value: s.inProgress },
    { key: "completed", Icon: CheckCircle2, label: dict.dashboard.completed, value: s.completed },
    { key: "inRevision", Icon: GitPullRequest, label: dict.dashboard.inRevision, value: s.inRevision },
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
          <div
            key={key}
            data-stat={key}
            className={`dashboard-stat relative flex flex-col gap-3 overflow-hidden p-4 ${key === "avgScore" ? "fuse-instrument" : ""}`}
          >
            <Corak variant="busa" base={false} className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-70" />
            {/* Top-right chip on every card, value and label pinned bottom-left. */}
            <span aria-hidden="true" className={`relative ml-auto flex size-11 rounded-full items-center justify-center ${ICON_CHIP}`}>
              <Icon className="size-5" />
            </span>
            <div className="relative mt-auto">
              <p
                className={`font-wide text-3xl tabular-nums sm:text-4xl ${
                  key === "avgScore" && s.avgScanScore !== null ? "text-[#112250] dark:text-[#F0DCAD]" : ""
                }`}
              >
                {value}
              </p>
              <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
              {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
