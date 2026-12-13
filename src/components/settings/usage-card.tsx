"use client";

import { useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { aggregateUsage, type UsageDay, type UsageGranularity } from "@/lib/usage-rollup";

export type { UsageDay };

type Granularity = UsageGranularity;

interface UsageLabels {
  title: string;
  daily: string;
  monthly: string;
  yearly: string;
  prompt: string;
  completion: string;
  total: string;
  period: string;
  empty: string;
  note: string;
}

export function UsageCard({
  series,
  labels,
  lang = "en",
}: {
  series: UsageDay[];
  labels: UsageLabels;
  lang?: string;
}) {
  const formatNum = (n: number) => new Intl.NumberFormat(lang === "id" ? "id-ID" : "en-US").format(n);
  const [granularity, setGranularity] = useState<Granularity>("day");
  const rows = useMemo(() => aggregateUsage(series, granularity), [series, granularity]);
  // The chart stays readable: the last 14 buckets of the selected period.
  const chart = rows.slice(0, 14).reverse();
  const max = Math.max(1, ...chart.map((r) => r.prompt + r.completion));
  const totals = rows.reduce(
    (acc, row) => ({
      prompt: acc.prompt + row.prompt,
      completion: acc.completion + row.completion,
    }),
    { prompt: 0, completion: 0 },
  );

  const tabs: { value: Granularity; label: string }[] = [
    { value: "day", label: labels.daily },
    { value: "month", label: labels.monthly },
    { value: "year", label: labels.yearly },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 border-b-2 border-[#E0C58E] bg-[#3B507D] pb-4 text-[#FCF9F5] sm:flex-row sm:items-center sm:justify-between dark:border-[#E0C58E] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
        <CardTitle className="flex items-center gap-2 text-base">
          <BarChart3 className="size-4 text-[#E0C58E]" aria-hidden="true" /> {labels.title}
        </CardTitle>
        <div role="tablist" aria-label={labels.title} className="flex rounded-lg border border-[#E0C58E]/40 bg-[#112250]/85 p-0.5 sm:w-64 dark:border-[#E0C58E]/35 dark:bg-[#0A1533]/85">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={granularity === tab.value}
              onClick={() => setGranularity(tab.value)}
              className={`flex-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                granularity === tab.value
                  ? "bg-[#E0C58E] text-[#0A1533] shadow-[var(--fuse-shadow-soft)]"
                  : "text-[#F5F0EA]/85 hover:text-[#FCF9F5]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        <div className="grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-3">
          {[
            { key: "prompt", label: labels.prompt, value: totals.prompt, emphasize: false },
            { key: "completion", label: labels.completion, value: totals.completion, emphasize: false },
            { key: "total", label: labels.total, value: totals.prompt + totals.completion, emphasize: true },
          ].map((item) => (
            <div
              key={item.key}
              className="overflow-hidden rounded-[10px] border border-[#3B507D]/36 bg-[#FCF9F5] dark:border-[#E0C58E]/65 dark:bg-[linear-gradient(165deg,#1C3163_0%,#112250_58%,#0A1533_100%)]"
            >
              <p className="border-b border-[#3B507D]/18 bg-[#EAE2D7]/75 px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#3B507D] dark:border-[#E0C58E] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)] dark:text-[#FCF9F5]">
                {item.label}
              </p>
              <p
                className={`font-wide px-3.5 py-2.5 text-xl font-semibold tabular-nums ${
                  item.emphasize ? "text-[#7A5A22] dark:text-[#E0C58E]" : "text-[#112250] dark:text-[#F0DCAD]"
                }`}
              >
                {formatNum(item.value)}
              </p>
            </div>
          ))}
        </div>

        {rows.length === 0 ? (
          <p className="rounded-[10px] border border-dashed border-[#3B507D]/36 p-6 text-center text-xs text-muted-foreground dark:border-[#E0C58E]/30">
            {labels.empty}
          </p>
        ) : (
          <>
            <div className="space-y-2 rounded-[10px] border border-[#3B507D]/24 bg-[#EAE2D7]/45 p-4 dark:border-[#E0C58E]/35 dark:bg-[#0A1533]/80">
              <div className="flex flex-wrap items-center justify-end gap-4 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-xs bg-primary" aria-hidden="true" />
                  {labels.prompt}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-xs bg-[#E0C58E] ring-1 ring-inset ring-[#7A5A22]/30 dark:bg-[#B9C3D8] dark:ring-0" aria-hidden="true" />
                  {labels.completion}
                </span>
              </div>
              <div className="flex h-36 items-stretch justify-center gap-2 pt-2">
                {chart.map((row) => {
                  const total = row.prompt + row.completion;
                  const totalPct = Math.max(6, Math.round((total / max) * 100));
                  const promptShare = total > 0 ? Math.round((row.prompt / total) * 100) : 100;
                  const completionShare = 100 - promptShare;
                  return (
                    <div
                      key={row.period}
                      className="group relative flex h-full min-w-0 flex-1 flex-col items-center"
                      title={`${row.period}: ${formatNum(total)} (${labels.prompt}: ${formatNum(row.prompt)}, ${labels.completion}: ${formatNum(row.completion)})`}
                    >
                      <div className="mx-auto flex w-full max-w-[44px] flex-1 flex-col justify-end">
                        <div
                          className="flex w-full flex-col overflow-hidden rounded-t-md transition-opacity group-hover:opacity-90"
                          style={{ height: `${totalPct}%` }}
                        >
                          {completionShare > 0 && (
                            <div
                              className="w-full bg-[#E0C58E] ring-1 ring-inset ring-[#7A5A22]/30 dark:bg-[#B9C3D8] dark:ring-0"
                              style={{ height: `${completionShare}%` }}
                            />
                          )}
                          {promptShare > 0 && (
                            <div
                              className="w-full bg-primary"
                              style={{ height: `${promptShare}%` }}
                            />
                          )}
                        </div>
                      </div>
                      <span className="mt-1.5 w-full truncate text-center font-mono text-[10px] text-muted-foreground">
                        {row.period}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto rounded-[10px] border border-[#3B507D]/26 dark:border-[#E0C58E]/32">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 border-b border-[#3B507D]/22 bg-[#EAE2D7]/80 text-muted-foreground dark:border-[#E0C58E]/35 dark:bg-[#3B507D]/65 dark:text-[#FCF9F5]">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">{labels.period}</th>
                    <th scope="col" className="px-3 py-2 text-end font-medium">{labels.prompt}</th>
                    <th scope="col" className="px-3 py-2 text-end font-medium">{labels.completion}</th>
                    <th scope="col" className="px-3 py-2 text-end font-medium">{labels.total}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.period} className="border-t border-[#3B507D]/16 tabular-nums transition-colors hover:bg-[#EAE2D7]/35 dark:border-[#E0C58E]/14 dark:hover:bg-[#1C3163]/45">
                      <td className="px-3 py-2 font-mono">{row.period}</td>
                      <td className="px-3 py-2 text-end">{formatNum(row.prompt)}</td>
                      <td className="px-3 py-2 text-end">{formatNum(row.completion)}</td>
                      <td className="px-3 py-2 text-end font-medium">
                        {formatNum(row.prompt + row.completion)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <p className="text-[11px] text-muted-foreground">{labels.note}</p>
      </CardContent>
    </Card>
  );
}
