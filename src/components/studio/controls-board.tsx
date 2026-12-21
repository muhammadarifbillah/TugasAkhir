"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Clock, Search, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import type { ControlCoverage, ControlReadiness, ControlTask } from "@/lib/control-map";
import { fmt } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface SerializedSecureControl {
  code: string;
  name: string;
  readiness: ControlReadiness;
  tasks: ControlTask[];
  coverage: ControlCoverage;
}

export interface SerializedOtherControl {
  code: string;
  taskCount: number;
  requirementTotal: number;
}

export interface ControlsBoardLabels {
  tasks: string;
  implemented: string;
  partial: string;
  gap: string;
  issue: string;
  empty: string;
  others: string;
  control: string;
  taskCount: string;
  requirementCount: string;
  ready: string;
  notReady: string;
  filterAll: string;
  filterReady: string;
  filterPartial: string;
  filterNotReady: string;
  searchPlaceholder: string;
  summaryTitle: string;
  summaryRatio: string;
  noFilterMatch: string;
}

type FilterState = "all" | ControlReadiness;

export function ControlsBoard({
  secureControls,
  otherRows,
  labels,
}: {
  secureControls: SerializedSecureControl[];
  otherRows: SerializedOtherControl[];
  labels: ControlsBoardLabels;
}) {
  const [filter, setFilter] = useState<FilterState>("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(
    () => ({
      all: secureControls.length,
      ready: secureControls.filter((c) => c.readiness === "ready").length,
      partial: secureControls.filter((c) => c.readiness === "partial").length,
      empty: secureControls.filter((c) => c.readiness === "empty").length,
    }),
    [secureControls],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return secureControls.filter((c) => {
      if (filter !== "all" && c.readiness !== filter) return false;
      if (!q) return true;
      const haystack = `${c.code} ${c.name} ${c.tasks.map((t) => `${t.taskCode} ${t.title}`).join(" ")}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [secureControls, filter, query]);

  const pct = counts.all > 0 ? Math.round((counts.ready / counts.all) * 100) : 0;

  const filterChips: { key: FilterState; label: string; count: number }[] = [
    { key: "all", label: labels.filterAll, count: counts.all },
    { key: "ready", label: labels.filterReady, count: counts.ready },
    { key: "partial", label: labels.filterPartial, count: counts.partial },
    { key: "empty", label: labels.filterNotReady, count: counts.empty },
  ];

  const coverageMetrics = (cov: ControlCoverage) => [
    { label: labels.implemented, value: cov.implemented, tone: cov.implemented > 0 ? "text-success" : "text-foreground" },
    { label: labels.partial, value: cov.partial, tone: cov.partial > 0 ? "text-warning" : "text-foreground" },
    { label: labels.gap, value: cov.gap, tone: "text-foreground" },
    { label: labels.issue, value: cov.issue, tone: cov.issue > 0 ? "text-danger" : "text-foreground" },
  ];

  return (
    <div className="mt-6 space-y-5">
      <section className="card-elevated rounded-[14px] border border-[var(--border-subtle)] bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              {labels.summaryTitle}
            </h2>
            <p className="mt-1 text-base font-semibold text-foreground tabular-nums">
              {fmt(labels.summaryRatio, { ready: counts.ready, total: counts.all })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="success" className="gap-1 tabular-nums">
              <CheckCircle2 className="size-3" aria-hidden="true" /> {labels.filterReady}: {counts.ready}
            </Badge>
            <Badge variant="warning" className="gap-1 tabular-nums">
              <Clock className="size-3" aria-hidden="true" /> {labels.filterPartial}: {counts.partial}
            </Badge>
            <Badge variant="muted" className="tabular-nums">
              {labels.filterNotReady}: {counts.empty}
            </Badge>
          </div>
        </div>
        <Progress
          value={pct}
          className="mt-3.5"
          indicatorClassName={counts.ready === counts.all && counts.all > 0 ? "bg-success" : "bg-primary"}
        />
      </section>

      <div className="flex flex-col gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-card px-4 py-3 md:flex-row md:items-center md:justify-between">
        <div role="group" aria-label={labels.summaryTitle} className="flex flex-wrap gap-1.5">
          {filterChips.map((chip) => {
            const active = filter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(chip.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-[var(--accent-mid)] bg-secondary text-[var(--accent-ink)] ring-1 ring-inset ring-[var(--accent-ring)]"
                    : "border-[var(--border-subtle)] bg-[var(--surface-inset)] text-muted-foreground hover:text-foreground",
                )}
              >
                <span>{chip.label}</span>
                <span className="font-mono text-[11px] tabular-nums opacity-75">{chip.count}</span>
              </button>
            );
          })}
        </div>
        <div className="relative w-full md:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={labels.searchPlaceholder}
            aria-label={labels.searchPlaceholder}
            className="h-9 border-[var(--border-strong)] bg-[var(--surface-inset)] pl-8 text-xs"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Shield} description={labels.noFilterMatch} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((control) => (
            <section
              key={control.code}
              className="card-elevated flex flex-col overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-card"
            >
              <div className="fuse-card-header flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <h3 className="font-mono text-sm font-semibold text-[var(--accent-ink)]">{control.code}</h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-foreground">{control.name}</span>
                  <span className="rounded-md bg-background p-0.5">
                    <Badge
                      variant={
                        control.readiness === "ready"
                          ? "success"
                          : control.readiness === "partial"
                            ? "warning"
                            : "muted"
                      }
                    >
                      {control.readiness === "ready"
                        ? labels.ready
                        : control.readiness === "partial"
                          ? labels.filterPartial
                          : labels.notReady}
                    </Badge>
                  </span>
                </div>
              </div>
              <div className="flex flex-1 flex-col gap-3.5 p-5">
                <div>
                  <h4 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {labels.tasks}
                  </h4>
                  {control.tasks.length > 0 && (
                    <ul className="mt-1.5 space-y-1">
                      {control.tasks.map((task) => (
                        <li key={task.taskCode} className="text-xs leading-relaxed text-muted-foreground">
                          <span className="font-mono font-medium text-foreground">{task.taskCode}</span> · {task.title}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="mt-auto grid grid-cols-2 gap-2">
                  {coverageMetrics(control.coverage).map((item) => (
                    <div
                      key={item.label}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-sub)] px-3 py-2 text-center"
                    >
                      <div className="text-[10px] font-semibold uppercase tracking-[0.03em] text-muted-foreground">
                        {item.label}
                      </div>
                      <div className={cn("mt-0.5 font-wide text-base tabular-nums", item.tone)}>
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>
                {control.coverage.total === 0 && (
                  <p className="text-xs text-muted-foreground">{labels.empty}</p>
                )}
              </div>
            </section>
          ))}
        </div>
      )}

      {otherRows.length > 0 && (
        <section className="card-elevated overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-card">
          <h2 className="fuse-card-header px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em]">
            {labels.others}
          </h2>
          <div className="p-5">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/25 text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">{labels.control}</th>
                    <th className="py-2 pr-4 font-medium">{labels.taskCount}</th>
                    <th className="py-2 font-medium">{labels.requirementCount}</th>
                  </tr>
                </thead>
                <tbody>
                  {otherRows.map((row) => (
                    <tr key={row.code} className="border-b border-border/20 last:border-0 transition-colors hover:bg-muted/35">
                      <td className="py-2 pr-4 font-mono text-xs">{row.code}</td>
                      <td className="py-2 pr-4 tabular-nums">{row.taskCount}</td>
                      <td className="py-2 tabular-nums">{row.requirementTotal}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
