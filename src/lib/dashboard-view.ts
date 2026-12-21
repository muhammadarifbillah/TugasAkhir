import { fmt } from "@/lib/format";

// Locked to STAGE_DEFINITIONS by a test: stages.ts carries the system prompts and must stay out of the client bundle.
export const GATE_CODES = ["analysis", "design", "development", "testing", "handover"] as const;
export type GateCode = (typeof GATE_CODES)[number];

type Progress = { completed: number; total: number };
export type GateState = "done" | "active" | "pending";

export function gateRail(activeStage: string, progress: Progress) {
  const allDone = progress.total > 0 && progress.completed >= progress.total;
  const found = GATE_CODES.indexOf(activeStage as GateCode);
  const activeIndex = allDone ? null : Math.max(found, 0);
  const segments = GATE_CODES.map((code, i) => ({
    code,
    n: (i + 1) as 1 | 2 | 3 | 4 | 5,
    state: (activeIndex === null || i < activeIndex ? "done" : i === activeIndex ? "active" : "pending") as GateState,
  }));
  return { segments, activeIndex };
}

export function matchesGate(p: { activeStage: string; stageProgress: Progress }, gate: "all" | GateCode): boolean {
  if (gate === "all") return true;
  const { activeIndex } = gateRail(p.activeStage, p.stageProgress);
  return activeIndex !== null && GATE_CODES[activeIndex] === gate;
}

export function dashboardStats(cards: { status: string; score: number | null; scoreSource: string | null }[]) {
  const scanned = cards.filter((c) => c.scoreSource === "scanner" && c.score != null);
  return {
    inProgress: cards.filter((c) => c.status === "in_progress" || c.status === "draft").length,
    completed: cards.filter((c) => c.status === "completed").length,
    inRevision: cards.filter((c) => c.status === "in_revision").length,
    avgScanScore: scanned.length ? Math.round(scanned.reduce((sum, c) => sum + c.score!, 0) / scanned.length) : null,
    scannedCount: scanned.length,
  };
}

export interface ScoreSourceCopy {
  scanner: string;
  scannerNoDate: string;
  ai: string;
  none: string;
  stale: string;
}

export function scoreSourceText(
  p: { scoreSource: string | null; scannedAt: string | null; scoreStale: boolean },
  copy: ScoreSourceCopy,
): string {
  // slice, not Intl: identical on server and client, so no hydration mismatch.
  const base =
    p.scoreSource === "scanner"
      ? p.scannedAt
        ? fmt(copy.scanner, { date: p.scannedAt.slice(0, 10) })
        : copy.scannerNoDate
      : p.scoreSource === "ai"
        ? copy.ai
        : copy.none;
  return p.scoreStale ? `${base} · ${copy.stale}` : base;
}

export type DashboardSortKey = "updated_desc" | "score_asc" | "score_desc" | "name_asc";
export type DashboardFilterKey = "all" | "in_progress" | "completed" | "in_revision";
export type DashboardViewMode = "grid" | "list";

export const DASHBOARD_VIEW_STORAGE_KEY = "fuse.dashboard.viewMode";

/** Parses a stored or raw dashboard view mode, defaulting safely to grid. */
export function parseDashboardViewMode(raw?: string | null): DashboardViewMode {
  return raw === "list" ? "list" : "grid";
}

function makeDashboardViewStore() {
  let cached: DashboardViewMode = "grid";
  const listeners = new Set<() => void>();
  const read = (): DashboardViewMode => {
    if (typeof window === "undefined") return "grid";
    try {
      return parseDashboardViewMode(window.localStorage.getItem(DASHBOARD_VIEW_STORAGE_KEY));
    } catch {
      return "grid";
    }
  };
  return {
    subscribe(cb: () => void) {
      listeners.add(cb);
      if (typeof window === "undefined") return () => listeners.delete(cb);
      const onStorage = (e: StorageEvent) => {
        if (!e.key || e.key === DASHBOARD_VIEW_STORAGE_KEY) {
          cached = read();
          cb();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    getSnapshot(): DashboardViewMode {
      const next = read();
      if (next !== cached) cached = next;
      return cached;
    },
    getServerSnapshot(): DashboardViewMode {
      return "grid";
    },
    set(mode: DashboardViewMode) {
      const normalized = parseDashboardViewMode(mode);
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(DASHBOARD_VIEW_STORAGE_KEY, normalized);
        } catch {
          // Ignore storage quota errors in restricted browsing contexts.
        }
      }
      cached = normalized;
      listeners.forEach((l) => l());
    },
  };
}

/** Hydration-safe localStorage store for persisting dashboard Grid vs List layout. */
export const dashboardViewStore = makeDashboardViewStore();

export function parseDashboardSort(raw?: string | null): DashboardSortKey {
  if (raw === "score_asc" || raw === "score_desc" || raw === "name_asc" || raw === "updated_desc") {
    return raw;
  }
  return "updated_desc";
}

export function parseDashboardFilter(raw?: string | null): DashboardFilterKey {
  if (raw === "in_progress" || raw === "completed" || raw === "in_revision" || raw === "all") {
    return raw;
  }
  return "all";
}

/** Sorts project cards deterministically; unscanned (`null`) scores always trail numeric scores. */
export function sortProjects<T extends { name: string; updatedAt: string; score: number | null }>(
  items: readonly T[],
  sort: DashboardSortKey,
): T[] {
  return [...items].sort((a, b) => {
    if (sort === "name_asc") {
      const byName = a.name.localeCompare(b.name);
      return byName !== 0 ? byName : b.updatedAt.localeCompare(a.updatedAt);
    }
    if (sort === "score_asc" || sort === "score_desc") {
      if (a.score === null && b.score !== null) return 1;
      if (a.score !== null && b.score === null) return -1;
      if (a.score !== null && b.score !== null && a.score !== b.score) {
        return sort === "score_asc" ? a.score - b.score : b.score - a.score;
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    }
    const byDate = b.updatedAt.localeCompare(a.updatedAt);
    return byDate !== 0 ? byDate : a.name.localeCompare(b.name);
  });
}

export function isSearchShortcut(e: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  target: { tagName?: string; isContentEditable?: boolean } | null;
  defaultPrevented?: boolean;
  isComposing?: boolean;
}): boolean {
  if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.isComposing) return false;
  const tag = e.target?.tagName?.toUpperCase();
  return !(tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable);
}
