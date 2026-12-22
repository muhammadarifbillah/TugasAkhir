"use client";

import { useMemo, useState } from "react";
import { Activity, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

export interface ActivityDetailItem {
  key: string;
  value: string;
  href?: string;
}

export interface SerializedActivityLog {
  id: string;
  action: string;
  label: string;
  timestampIso: string;
  timestampDisplay: string;
  details: ActivityDetailItem[];
}

export interface ActivityFeedLabels {
  filterAll: string;
  filterScan: string;
  filterDeliverable: string;
  filterGithub: string;
  filterProject: string;
  filterApp: string;
  noFilterMatch: string;
}

type CategoryKey = "all" | "scan" | "deliverable" | "github" | "project" | "app";

function actionCategory(action: string): Exclude<CategoryKey, "all"> {
  if (action === "RUN_SCAN") return "scan";
  if (action === "GENERATE_DELIVERABLE") return "deliverable";
  if (action === "PUSH_GITHUB") return "github";
  if (action === "RUN_APP" || action === "STOP_APP") return "app";
  return "project";
}

function actionBadgeVariant(action: string): "success" | "default" | "secondary" | "warning" | "muted" {
  if (action === "RUN_SCAN") return "success";
  if (action === "GENERATE_DELIVERABLE" || action === "COMPLETE_STAGE") return "default";
  if (action === "PUSH_GITHUB") return "secondary";
  if (action === "START_REVISION") return "warning";
  return "muted";
}

export function ActivityFeed({
  logs,
  labels,
}: {
  logs: SerializedActivityLog[];
  labels: ActivityFeedLabels;
}) {
  const [category, setCategory] = useState<CategoryKey>("all");

  const counts = useMemo(
    () => ({
      all: logs.length,
      scan: logs.filter((l) => actionCategory(l.action) === "scan").length,
      deliverable: logs.filter((l) => actionCategory(l.action) === "deliverable").length,
      github: logs.filter((l) => actionCategory(l.action) === "github").length,
      project: logs.filter((l) => actionCategory(l.action) === "project").length,
      app: logs.filter((l) => actionCategory(l.action) === "app").length,
    }),
    [logs],
  );

  const filtered = useMemo(
    () => (category === "all" ? logs : logs.filter((l) => actionCategory(l.action) === category)),
    [logs, category],
  );

  const chips: { key: CategoryKey; label: string; count: number }[] = [
    { key: "all", label: labels.filterAll, count: counts.all },
    { key: "scan", label: labels.filterScan, count: counts.scan },
    { key: "deliverable", label: labels.filterDeliverable, count: counts.deliverable },
    { key: "github", label: labels.filterGithub, count: counts.github },
    { key: "project", label: labels.filterProject, count: counts.project },
    { key: "app", label: labels.filterApp, count: counts.app },
  ];

  return (
    <div className="mt-6 space-y-4">
      <div role="group" aria-label={labels.filterAll} className="flex flex-wrap gap-1.5 rounded-[14px] border border-[var(--border-subtle)] bg-card px-4 py-3">
        {chips.map((chip) => {
          const active = category === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              aria-pressed={active}
              onClick={() => setCategory(chip.key)}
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

      {filtered.length === 0 ? (
        <EmptyState icon={Activity} description={labels.noFilterMatch} />
      ) : (
        <ul className="card-elevated divide-y overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-card divide-[var(--border-subtle)]">
          {filtered.map((log) => (
            <li key={log.id} className="p-4 transition-colors hover:bg-muted/25">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Badge variant={actionBadgeVariant(log.action)} className="font-mono text-[11px]">
                    {log.action}
                  </Badge>
                  <span className="text-sm font-medium text-foreground">{log.label}</span>
                </div>
                <time
                  dateTime={log.timestampIso}
                  className="font-mono text-xs tabular-nums text-muted-foreground"
                >
                  {log.timestampDisplay}
                </time>
              </div>
              {log.details.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {log.details.map((d) =>
                    d.href ? (
                      <a
                        key={`${d.key}-${d.value}`}
                        href={d.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-sub)] px-2 py-0.5 font-mono text-[11px] text-foreground transition-colors hover:border-[var(--accent-mid)] hover:text-primary"
                      >
                        <span className="text-muted-foreground">{d.key}:</span>
                        <span className="min-w-0 break-all">{d.value}</span>
                        <ExternalLink className="size-3 shrink-0 text-[var(--accent-mid)]" aria-hidden="true" />
                      </a>
                    ) : (
                      <span
                        key={`${d.key}-${d.value}`}
                        className="inline-flex max-w-full items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-sub)] px-2 py-0.5 font-mono text-[11px] text-foreground"
                      >
                        <span className="text-muted-foreground">{d.key}:</span>
                        <span className="min-w-0 break-all">{d.value}</span>
                      </span>
                    ),
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
