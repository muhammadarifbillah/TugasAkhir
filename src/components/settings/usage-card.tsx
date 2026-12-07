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

export function UsageCard({ series, labels }: { series: UsageDay[]; labels: UsageLabels }) {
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
    <Card className="card-elevated rounded-2xl border-border/25">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <BarChart3 className="size-4 text-primary" aria-hidden="true" /> {labels.title}
        </CardTitle>
        <div role="tablist" aria-label={labels.title} className="flex rounded-lg border border-border/25 bg-muted/70 p-0.5 sm:w-64">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={granularity === tab.value}
              onClick={() => setGranularity(tab.value)}
              className={`flex-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                granularity === tab.value
                  ? "bg-card text-foreground ring-1 ring-primary/35 shadow-[var(--fuse-shadow-soft)]"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-3">
          {[
            { key: "prompt", label: labels.prompt, value: totals.prompt, emphasize: false },
            { key: "completion", label: labels.completion, value: totals.completion, emphasize: false },
            { key: "total", label: labels.total, value: totals.prompt + totals.completion, emphasize: true },
          ].map((item) => (
            <div
              key={item.key}
              className={
                item.emphasize
                  ? "rounded-xl border border-primary/30 bg-primary/5 p-3.5"
                  : "rounded-xl border border-border/25 bg-muted/30 p-3.5"
              }
            >
              <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{item.label}</p>
              <p
                className={`font-wide mt-1 text-xl font-semibold tabular-nums ${
                  item.emphasize ? "text-primary" : "text-foreground"
                }`}
              >
                {item.value.toLocaleString()}
              </p>
            </div>
          ))}
        </div>

        {rows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border/35 p-6 text-center text-xs text-muted-foreground">
            {labels.empty}
          </p>
        ) : (
          <>
            <div className="space-y-2 rounded-xl border border-border/25 bg-muted/20 p-3.5">
              <div className="flex flex-wrap items-center justify-end gap-4 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-xs bg-primary" aria-hidden="true" />
                  {labels.prompt}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-xs bg-[#E0C58E] ring-1 ring-inset ring-[#7A5A22]/30 dark:bg-[#3B507D]/85 dark:ring-0" aria-hidden="true" />
                  {labels.completion}
                </span>
              </div>
              <div className="flex h-36 items-stretch gap-1.5 pt-2">
                {chart.map((row) => {
                  const total = row.prompt + row.completion;
                  const totalPct = Math.max(6, Math.round((total / max) * 100));
                  const promptShare = total > 0 ? Math.round((row.prompt / total) * 100) : 100;
                  const completionShare = 100 - promptShare;
                  return (
                    <div
                      key={row.period}
                      className="group relative flex h-full min-w-0 flex-1 flex-col items-center"
                      title={`${row.period}: ${total.toLocaleString()} (${labels.prompt}: ${row.prompt.toLocaleString()}, ${labels.completion}: ${row.completion.toLocaleString()})`}
                    >
                      <div className="flex w-full flex-1 flex-col justify-end">
                        <div
                          className="flex w-full flex-col overflow-hidden rounded-t-md transition-opacity group-hover:opacity-90"
                          style={{ height: `${totalPct}%` }}
                        >
                          {completionShare > 0 && (
                            <div
                              className="w-full bg-[#E0C58E] ring-1 ring-inset ring-[#7A5A22]/30 dark:bg-[#3B507D]/85 dark:ring-0"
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

            <div className="max-h-64 overflow-y-auto rounded-xl border border-border/25">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 border-b border-border/25 bg-muted text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">{labels.period}</th>
                    <th scope="col" className="px-3 py-2 text-end font-medium">{labels.prompt}</th>
                    <th scope="col" className="px-3 py-2 text-end font-medium">{labels.completion}</th>
                    <th scope="col" className="px-3 py-2 text-end font-medium">{labels.total}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.period} className="border-t border-border/20 tabular-nums transition-colors hover:bg-muted/35">
                      <td className="px-3 py-2 font-mono">{row.period}</td>
                      <td className="px-3 py-2 text-end">{row.prompt.toLocaleString()}</td>
                      <td className="px-3 py-2 text-end">{row.completion.toLocaleString()}</td>
                      <td className="px-3 py-2 text-end font-medium">
                        {(row.prompt + row.completion).toLocaleString()}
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
