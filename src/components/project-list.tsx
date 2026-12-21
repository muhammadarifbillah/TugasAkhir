"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ViewTransition, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, m } from "motion/react";
import { ArrowRight, FolderGit2, LayoutGrid, List, RefreshCw, RotateCcw, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Dictionary } from "@/lib/i18n";
import { csrfFetch } from "@/lib/csrf-client";
import {
  GATE_CODES,
  dashboardViewStore,
  gateRail,
  isSearchShortcut,
  matchesGate,
  parseDashboardFilter,
  parseDashboardSort,
  sortProjects,
  type DashboardFilterKey,
  type DashboardSortKey,
  type GateCode,
} from "@/lib/dashboard-view";
import { fmt } from "@/lib/format";
import { categoryForTemplate } from "@/lib/site-categories";
import { GateRail } from "@/components/dashboard/gate-rail";
import { ProjectCard } from "@/components/dashboard/project-card";
import { ScoreBlock } from "@/components/dashboard/score-block";

/** One Stage 2 mockup a card can show once the design exists. */
export interface ProjectCardDesign {
  id: string;
  html: string;
  name: string;
  device: "desktop" | "tablet" | "mobile";
}

export interface ProjectCardData {
  id: string;
  name: string;
  description: string | null;
  status: string;
  version: string;
  stack: string;
  score: number | null;
  scoreSource: "scanner" | "ai" | null;
  scoreStale: boolean;
  activeStage: string;
  stageProgress: { completed: number; total: number };
  revisionCount: number;
  updatedAt: string;
  scannedAt: string | null;
  template: string | null;
  /** The project's Stage 2 mockups; the first one is the default. Empty before any design. */
  design: ProjectCardDesign[] | null;
}

type FilterKey = DashboardFilterKey;

function statusBadgeInfo(status: string, d: Dictionary["dashboard"]) {
  if (status === "completed") return { variant: "success" as const, text: d.statusCompleted };
  if (status === "in_revision") return { variant: "warning" as const, text: d.statusInRevision };
  if (status === "draft") return { variant: "muted" as const, text: d.statusDraft };
  return { variant: "default" as const, text: d.statusInProgress };
}

export function ProjectList({
  projects,
  dict,
  lang,
}: {
  projects: ProjectCardData[];
  dict: Dictionary;
  lang: string;
}) {
  const searchParams = useSearchParams();
  const paramsKey = searchParams.toString();
  const urlStatus = parseDashboardFilter(searchParams.get("status"));
  const urlSort = parseDashboardSort(searchParams.get("sort"));

  const [override, setOverride] = useState<{
    key: string;
    filter?: FilterKey;
    sort?: DashboardSortKey;
  } | null>(null);
  const activeOverride = override?.key === paramsKey ? override : null;
  const filter = activeOverride?.filter ?? urlStatus;
  const sort = activeOverride?.sort ?? urlSort;

  const [query, setQuery] = useState("");
  const [gate, setGate] = useState<"all" | GateCode>("all");
  const viewMode = useSyncExternalStore(
    dashboardViewStore.subscribe,
    dashboardViewStore.getSnapshot,
    dashboardViewStore.getServerSnapshot,
  );
  const [revisingId, setRevisingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  // Input (ui/input) does not forward refs, so the ref sits on its wrapper.
  const searchRef = useRef<HTMLDivElement>(null);

  function applyControls(nextFilter: FilterKey, nextSort: DashboardSortKey) {
    setOverride({ key: paramsKey, filter: nextFilter, sort: nextSort });
    const sp = new URLSearchParams(paramsKey);
    if (nextFilter === "all") sp.delete("status");
    else sp.set("status", nextFilter);
    if (nextSort === "updated_desc") sp.delete("sort");
    else sp.set("sort", nextSort);
    const qs = sp.toString();
    const nextUrl = qs ? `/${lang}/dashboard?${qs}` : `/${lang}/dashboard`;
    router.replace(nextUrl, { scroll: false });
  }

  function resetAll() {
    setQuery("");
    setGate("all");
    applyControls("all", "updated_desc");
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!isSearchShortcut({ key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey, target: e.target as HTMLElement | null, defaultPrevented: e.defaultPrevented, isComposing: e.isComposing })) return;
      e.preventDefault();
      searchRef.current?.querySelector("input")?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function revise(p: ProjectCardData) {
    setRevisingId(p.id);
    setError(null);
    try {
      const res = await csrfFetch("/api/revisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: p.id, summary: dict.dashboard.revisionSummary.replace("{name}", p.name) }),
      });
      const data = (await res.json()) as { error?: string };
      if (res.ok) {
        router.push(`/${lang}/studio/${p.id}/analysis`);
        router.refresh();
      } else {
        // Previously only logged to the console, so the user saw nothing happen.
        setError(data.error ?? dict.studio.requestFailed);
      }
    } catch {
      setError(dict.studio.networkError);
    } finally {
      setRevisingId(null);
    }
  }

  const counts = useMemo(
    () => ({
      all: projects.length,
      in_progress: projects.filter((p) => p.status === "in_progress" || p.status === "draft").length,
      completed: projects.filter((p) => p.status === "completed").length,
      in_revision: projects.filter((p) => p.status === "in_revision").length,
    }),
    [projects],
  );

  const filtered = useMemo(() => {
    const matches = projects.filter((p) => {
      if (filter !== "all") {
        if (filter === "in_progress" && !(p.status === "in_progress" || p.status === "draft")) return false;
        if (filter === "completed" && p.status !== "completed") return false;
        if (filter === "in_revision" && p.status !== "in_revision") return false;
      }
      if (query && !`${p.name} ${p.stack} ${p.description ?? ""}`.toLowerCase().includes(query.toLowerCase())) {
        return false;
      }
      return matchesGate(p, gate);
    });
    return sortProjects(matches, sort);
  }, [projects, filter, query, gate, sort]);

  const hasActiveFilters = filter !== "all" || gate !== "all" || query !== "" || sort !== "updated_desc";
  const stageNames = GATE_CODES.map((code) => dict.stages[code].name);

  const filterChips: { key: FilterKey; label: string }[] = [
    { key: "all", label: `${dict.dashboard.all} (${counts.all})` },
    { key: "in_progress", label: `${dict.dashboard.inProgress} (${counts.in_progress})` },
    { key: "completed", label: `${dict.dashboard.completed} (${counts.completed})` },
    { key: "in_revision", label: `${dict.dashboard.inRevision} (${counts.in_revision})` },
  ];

  const sortOptions: { key: DashboardSortKey; label: string }[] = [
    { key: "updated_desc", label: dict.dashboard.sortUpdated },
    { key: "score_asc", label: dict.dashboard.sortScoreAsc },
    { key: "score_desc", label: dict.dashboard.sortScoreDesc },
    { key: "name_asc", label: dict.dashboard.sortNameAsc },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="sticky top-0 z-20 flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-card px-4 py-3 shadow-[var(--fuse-topbar-shadow)] md:flex-row md:flex-wrap md:items-center">
        <div ref={searchRef} className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="project-search"
            name="projectSearch"
            type="search"
            aria-label={dict.dashboard.search}
            placeholder={dict.dashboard.searchHint}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-11 pl-9 pr-9 border-[var(--border-strong)] bg-[var(--surface-inset)] md:h-10"
          />
          {!query && (
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[var(--border-subtle)] bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block"
            >
              /
            </kbd>
          )}
        </div>
        <Select value={gate} onValueChange={(v) => setGate(v as "all" | GateCode)}>
          <SelectTrigger aria-label={dict.dashboard.gateFilter} className="h-11 w-full border-[var(--border-strong)] bg-[var(--surface-inset)] md:h-10 md:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{dict.dashboard.gateFilterAll}</SelectItem>
            {GATE_CODES.map((code, i) => (
              <SelectItem key={code} value={code}>
                {fmt(dict.dashboard.gateNumber, { n: i + 1 })} · {dict.stages[code].name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filter} onValueChange={(v) => applyControls(v as FilterKey, sort)}>
          <SelectTrigger aria-label={dict.dashboard.status} className="h-11 w-full border-[var(--border-strong)] bg-[var(--surface-inset)] md:h-10 md:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {filterChips.map((chip) => (
              <SelectItem key={chip.key} value={chip.key}>
                {chip.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(v) => applyControls(filter, v as DashboardSortKey)}>
          <SelectTrigger aria-label={dict.dashboard.sortLabel} className="h-11 w-full border-[var(--border-strong)] bg-[var(--surface-inset)] md:h-10 md:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sortOptions.map((opt) => (
              <SelectItem key={opt.key} value={opt.key}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 md:ms-auto">
          {hasActiveFilters && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={resetAll}
              className="h-10 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              {dict.dashboard.resetFilters}
            </Button>
          )}
          <div className="inline-flex items-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-inset)] p-0.5">
            <button
              type="button"
              onClick={() => dashboardViewStore.set("grid")}
              aria-pressed={viewMode === "grid"}
              aria-label={dict.dashboard.viewGrid}
              title={dict.dashboard.viewGrid}
              className={`inline-flex size-8 items-center justify-center rounded-md transition-colors ${
                viewMode === "grid"
                  ? "bg-secondary text-[var(--accent-ink)] ring-1 ring-inset ring-[var(--accent-ring)]"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutGrid className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => dashboardViewStore.set("list")}
              aria-pressed={viewMode === "list"}
              aria-label={dict.dashboard.viewList}
              title={dict.dashboard.viewList}
              className={`inline-flex size-8 items-center justify-center rounded-md transition-colors ${
                viewMode === "list"
                  ? "bg-secondary text-[var(--accent-ink)] ring-1 ring-inset ring-[var(--accent-ring)]"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {hasActiveFilters && filtered.length > 0 && (
        <p className="px-1 text-xs text-muted-foreground tabular-nums">
          {fmt(dict.dashboard.showingCount, { shown: filtered.length, total: projects.length })}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderGit2}
          description={
            /* Distinguish "nothing matches this filter/search" from "no projects". */
            projects.length > 0 ? dict.dashboard.noMatches : dict.dashboard.empty
          }
          action={
            projects.length === 0 ? (
              <Button asChild size="sm">
                <Link href={`/${lang}/projects/new`}>{dict.dashboard.newProject}</Link>
              </Button>
            ) : hasActiveFilters ? (
              <Button type="button" size="sm" variant="outline" onClick={resetAll}>
                <RotateCcw className="size-3.5" aria-hidden="true" />
                {dict.dashboard.resetFilters}
              </Button>
            ) : undefined
          }
        />
      ) : viewMode === "list" ? (
        <div className="overflow-x-auto rounded-[14px] border border-[var(--border-subtle)] bg-card shadow-[var(--fuse-shadow-soft)]">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] bg-secondary/50 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3">{dict.dashboard.name}</th>
                <th className="px-4 py-3">{dict.dashboard.status}</th>
                <th className="px-4 py-3">{dict.dashboard.stageLabel}</th>
                <th className="px-4 py-3">{dict.dashboard.scoreLabel}</th>
                <th className="px-4 py-3 text-right">{dict.dashboard.openStudio}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((p) => {
                const st = statusBadgeInfo(p.status, dict.dashboard);
                const { activeIndex } = gateRail(p.activeStage, p.stageProgress);
                const cat = categoryForTemplate(p.template);
                return (
                  <tr key={p.id} className="transition-colors hover:bg-secondary/35">
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/${lang}/studio/${p.id}`}
                        className="font-semibold text-foreground hover:text-primary"
                      >
                        {p.name}
                      </Link>
                      {p.description && (
                        <p className="mt-0.5 line-clamp-1 max-w-sm text-xs text-muted-foreground">
                          {p.description}
                        </p>
                      )}
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{fmt(dict.dashboard.cardTemplate, { category: dict.categories.items[cat.id].name })}</span>
                        {p.stack && p.stack !== "TBD" && <Badge variant="secondary">#{p.stack}</Badge>}
                        <Badge variant="outline">{p.version}</Badge>
                        <span className="tabular-nums">{p.updatedAt.slice(0, 10)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <Badge variant={st.variant}>{st.text}</Badge>
                    </td>
                    <td className="min-w-[180px] px-4 py-3.5 align-middle">
                      <GateRail
                        compact
                        activeStage={p.activeStage}
                        stageProgress={p.stageProgress}
                        stageNames={stageNames}
                        labels={{ gates: dict.dashboard.gatesLabel, gateActive: dict.dashboard.gateActive, allDone: dict.dashboard.gatesAllDone }}
                      />
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        {activeIndex === null
                          ? dict.dashboard.gatesAllDone
                          : `${fmt(dict.dashboard.gateActive, { n: activeIndex + 1 })} · ${stageNames[activeIndex] ?? ""}`}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <ScoreBlock
                        compact
                        hideLabel
                        score={p.score}
                        scoreSource={p.scoreSource}
                        scannedAt={p.scannedAt}
                        scoreStale={p.scoreStale}
                        labels={dict.dashboard}
                      />
                    </td>
                    <td className="px-4 py-3.5 text-right align-middle">
                      <div className="inline-flex items-center gap-2">
                        <Button asChild size="sm" variant="ghost" className="text-muted-foreground hover:text-foreground">
                          <Link href={`/${lang}/studio/${p.id}`}>
                            {dict.dashboard.overviewLink}
                          </Link>
                        </Button>
                        {p.status === "completed" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => revise(p)}
                            disabled={revisingId === p.id}
                          >
                            <RefreshCw className={`size-3 ${revisingId === p.id ? "animate-spin" : ""}`} />
                            {dict.dashboard.revise}
                          </Button>
                        )}
                        <Button asChild size="sm">
                          <Link href={`/${lang}/studio/${p.id}/${p.activeStage}`}>
                            {dict.dashboard.openStudio} <ArrowRight className="size-3" />
                          </Link>
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout" initial={false}>
            {filtered.map((p, i) => (
              <m.div
                key={p.id}
                layout
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.2 }}
                className="project-card-enter"
                style={{ "--card-index": Math.min(i, 8) } as React.CSSProperties}
              >
                <ProjectCard
                  project={p}
                  dict={dict}
                  lang={lang}
                  revising={revisingId === p.id}
                  onRevise={() => revise(p)}
                  renderTitle={(t) => (
                    <ViewTransition name={`project-title-${p.id}`} share="morph" default="none">
                      {t}
                    </ViewTransition>
                  )}
                />
              </m.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
