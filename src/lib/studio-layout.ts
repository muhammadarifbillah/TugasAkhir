import type { StageProgress } from "@/lib/stages";

export const STUDIO_PANES_STORAGE_KEY = "fuse.studio.panes.v1";

export const DEFAULT_LEFT_PANE_WIDTH = 304;
export const MIN_LEFT_PANE_WIDTH = 232;
export const MAX_LEFT_PANE_WIDTH = 420;

export const DEFAULT_RIGHT_PANE_WIDTH = 320;
export const MIN_RIGHT_PANE_WIDTH = 264;
export const MAX_RIGHT_PANE_WIDTH = 460;

export interface StudioPaneWidths {
  left: number;
  right: number;
}

export const DEFAULT_STUDIO_PANE_WIDTHS: StudioPaneWidths = {
  left: DEFAULT_LEFT_PANE_WIDTH,
  right: DEFAULT_RIGHT_PANE_WIDTH,
};

/** Clamps a pixel pane width to safe inclusive integer bounds. */
export function clampPaneWidth(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Parses serialized pane widths safely, falling back cleanly and clamping out-of-range values. */
export function parseStudioPaneWidths(raw: string | null | undefined): StudioPaneWidths {
  if (!raw) return { ...DEFAULT_STUDIO_PANE_WIDTHS };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_STUDIO_PANE_WIDTHS };
    const rec = parsed as Record<string, unknown>;
    const left =
      typeof rec.left === "number" && Number.isFinite(rec.left)
        ? clampPaneWidth(rec.left, MIN_LEFT_PANE_WIDTH, MAX_LEFT_PANE_WIDTH)
        : DEFAULT_LEFT_PANE_WIDTH;
    const right =
      typeof rec.right === "number" && Number.isFinite(rec.right)
        ? clampPaneWidth(rec.right, MIN_RIGHT_PANE_WIDTH, MAX_RIGHT_PANE_WIDTH)
        : DEFAULT_RIGHT_PANE_WIDTH;
    return { left, right };
  } catch {
    return { ...DEFAULT_STUDIO_PANE_WIDTHS };
  }
}

/** Serializes clamped Studio pane widths for persistent storage. */
export function serializeStudioPaneWidths(widths: StudioPaneWidths): string {
  return JSON.stringify({
    left: clampPaneWidth(widths.left, MIN_LEFT_PANE_WIDTH, MAX_LEFT_PANE_WIDTH),
    right: clampPaneWidth(widths.right, MIN_RIGHT_PANE_WIDTH, MAX_RIGHT_PANE_WIDTH),
  });
}

const DEFAULT_SERIALIZED = serializeStudioPaneWidths(DEFAULT_STUDIO_PANE_WIDTHS);

function makeStudioPaneStore() {
  let cached = DEFAULT_SERIALIZED;
  const listeners = new Set<() => void>();
  const read = () => {
    if (typeof window === "undefined") return DEFAULT_SERIALIZED;
    try {
      const raw = window.localStorage.getItem(STUDIO_PANES_STORAGE_KEY);
      return raw ? serializeStudioPaneWidths(parseStudioPaneWidths(raw)) : DEFAULT_SERIALIZED;
    } catch {
      return DEFAULT_SERIALIZED;
    }
  };
  return {
    subscribe(cb: () => void) {
      listeners.add(cb);
      if (typeof window === "undefined") return () => listeners.delete(cb);
      const onStorage = (e: StorageEvent) => {
        if (!e.key || e.key === STUDIO_PANES_STORAGE_KEY) {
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
    getSnapshot() {
      const value = read();
      if (value !== cached) cached = value;
      return cached;
    },
    getServerSnapshot() {
      return DEFAULT_SERIALIZED;
    },
    set(widths: StudioPaneWidths) {
      const value = serializeStudioPaneWidths(widths);
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(STUDIO_PANES_STORAGE_KEY, value);
        } catch {
          // Ignore storage quota errors in restricted browsing contexts.
        }
      }
      cached = value;
      listeners.forEach((l) => l());
    },
  };
}

/** Hydration-safe localStorage store for Studio left/right desktop pane widths. */
export const studioPaneStore = makeStudioPaneStore();

export interface StudioStageLinkInput {
  code: string;
  orderIndex: number;
  status: string;
  complete: boolean;
  progress?: StageProgress;
}

export type StudioStageLink<T extends StudioStageLinkInput> = T & {
  active: boolean;
  completed: boolean;
  locked: boolean;
  href: string;
};

/**
 * Derives stepper flags for Studio stages: checkmarks reflect checklist
 * completeness (`s.complete`), while historical completed statuses stay browsable
 * without unlocking later incomplete stages.
 */
export function buildStudioStageLinks<T extends StudioStageLinkInput>(
  stages: readonly T[],
  currentStageCode: string,
  lang: string,
  projectId: string,
): StudioStageLink<T>[] {
  return stages.map((s) => {
    const active = s.code === currentStageCode;
    const completed = s.complete;
    const reachable =
      s.status === "completed" ||
      stages.filter((x) => x.orderIndex < s.orderIndex).every((x) => x.complete);
    return {
      ...s,
      active,
      completed,
      locked: !active && !reachable,
      href: `/${lang}/studio/${projectId}/${s.code}`,
    };
  });
}

export type StudioCenterTab = "workspace" | "editor" | "chat";

/** Returns the available center panel tabs for the given Studio stage. */
export function studioCenterTabsFor(stageCode: string, hasCode: boolean): readonly StudioCenterTab[] {
  if (stageCode === "handover" && hasCode) {
    return ["workspace", "editor", "chat"];
  }
  return ["workspace", "chat"];
}

/** Chooses the initial center tab when entering a Studio stage. */
export function defaultStudioCenterTab(stageCode: string, stageHasResults: boolean): StudioCenterTab {
  if (stageCode === "handover") return "workspace";
  return stageHasResults ? "workspace" : "chat";
}
