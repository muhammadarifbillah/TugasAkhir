import { scanIsStale } from "@/lib/project-stats";
import { completionGaps } from "@/lib/stages";

export type StageRow = {
  id: string;
  code: string;
  orderIndex: number;
  status: "not_started" | "active" | "completed" | "review" | "skipped";
};

export type ReopenResult =
  | { ok: true; target: StageRow; laterToReset: StageRow[]; noop: boolean; reopensProject: boolean }
  | {
      ok: false;
      error: "PROJECT_COMPLETED" | "RESCAN_FIRST" | "EARLIER_STAGE_HAS_GAPS" | "NOT_COMPLETED" | "NOT_FOUND";
      /** For EARLIER_STAGE_HAS_GAPS: the earliest stage with gaps, the latest one that may be reopened. */
      stage?: string;
    };

/** What a finished project's checklists say now: the earliest stage with a real gap, and whether the scan is stale. */
export interface FinishedGaps {
  earliest: string | null;
  staleScan: boolean;
}

/**
 * Decides what "go back to stage" changes. A completed project reopens only a stage at or before
 * the earliest stage whose checklist has gaps again (e.g. new highs after a rescan); a stale scan
 * alone needs a rescan, not a reopen.
 */
export function reopenPlan(
  projectStatus: string,
  stages: StageRow[],
  targetCode: string,
  gaps: FinishedGaps = { earliest: null, staleScan: false },
): ReopenResult {
  const reopensProject = projectStatus === "completed";
  if (reopensProject && !gaps.earliest) return { ok: false, error: gaps.staleScan ? "RESCAN_FIRST" : "PROJECT_COMPLETED" };
  const target = stages.find((s) => s.code === targetCode);
  if (!target) return { ok: false, error: "NOT_FOUND" };
  const earliest = stages.find((s) => s.code === gaps.earliest);
  if (reopensProject && earliest && target.orderIndex > earliest.orderIndex) {
    return { ok: false, error: "EARLIER_STAGE_HAS_GAPS", stage: earliest.code };
  }
  if (target.status === "active") return { ok: true, target, laterToReset: [], noop: true, reopensProject: false };
  if (target.status !== "completed") return { ok: false, error: "NOT_COMPLETED" };
  const laterToReset = stages.filter((s) => s.orderIndex > target.orderIndex && s.status !== "not_started");
  return { ok: true, target, laterToReset, noop: false, reopensProject };
}

/** Gaps of a finished project's stages, with a stale scan reported apart from the gaps it causes. */
export function finishedGaps(
  stages: readonly { code: string; orderIndex: number; recommendationCount: number }[],
  globalSpec: unknown,
  deliverableCount: number,
): FinishedGaps {
  const spec = asRecord(globalSpec);
  const testing = asRecord(spec.testing);
  const scan = { ...asRecord(testing.scan) };
  // A scan without a fingerprint is never stale, so what remains are the real gaps.
  delete scan.codeFingerprint;
  const fresh = { ...spec, testing: { ...testing, scan } };
  const earliest = [...stages]
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .find((s) => completionGaps(s.code, fresh, { recommendationCount: s.recommendationCount, deliverableCount }).length > 0);
  return { earliest: earliest?.code ?? null, staleScan: scanIsStale(globalSpec) };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export function reopenMarker(
  globalSpec: unknown,
  from: string,
  pending: string[],
  at: string,
): Record<string, unknown> {
  return { ...asRecord(globalSpec), reopen: { from, pending, at } };
}

/** Code of the reopened earlier stage while `stageCode` still waits for a check after it; null otherwise. */
export function reopenPendingFrom(globalSpec: unknown, stageCode: string): string | null {
  const marker = asRecord(asRecord(globalSpec).reopen);
  if (typeof marker.from !== "string" || !Array.isArray(marker.pending)) return null;
  return marker.pending.includes(stageCode) ? marker.from : null;
}

/** Prompt note for a stage still waiting after an earlier stage was reopened; null otherwise. */
export function reopenNote(globalSpec: unknown, stageCode: string): string | null {
  const from = reopenPendingFrom(globalSpec, stageCode);
  if (!from) return null;
  return `=== EARLIER STAGE CHANGED ===
The earlier stage "${from}" was reopened and changed after this stage had progress. The existing results of this stage are your starting point: adjust them to match the updated "${from}" stage instead of starting over, and keep everything that is still valid.`;
}

/** Drops a finished stage from the pending list; the marker disappears once nothing is pending. */
export function reopenPendingAfterComplete(globalSpec: unknown, completedCode: string): Record<string, unknown> {
  const { reopen, ...rest } = asRecord(globalSpec);
  if (!reopen) return rest;
  const marker = asRecord(reopen);
  const pending = Array.isArray(marker.pending)
    ? marker.pending.filter((c) => c !== completedCode)
    : [];
  if (pending.length === 0) return rest;
  return { ...rest, reopen: { ...marker, pending } };
}
