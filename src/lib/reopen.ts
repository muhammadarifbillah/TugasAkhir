export type StageRow = {
  id: string;
  code: string;
  orderIndex: number;
  status: "not_started" | "active" | "completed" | "review" | "skipped";
};

export type ReopenResult =
  | { ok: true; target: StageRow; laterToReset: StageRow[]; noop: boolean }
  | { ok: false; error: "PROJECT_COMPLETED" | "NOT_COMPLETED" | "NOT_FOUND" };

/** Decides what "go back to stage" changes; a completed project is never reopened. */
export function reopenPlan(projectStatus: string, stages: StageRow[], targetCode: string): ReopenResult {
  if (projectStatus === "completed") return { ok: false, error: "PROJECT_COMPLETED" };
  const target = stages.find((s) => s.code === targetCode);
  if (!target) return { ok: false, error: "NOT_FOUND" };
  if (target.status === "active") return { ok: true, target, laterToReset: [], noop: true };
  if (target.status !== "completed") return { ok: false, error: "NOT_COMPLETED" };
  const laterToReset = stages.filter((s) => s.orderIndex > target.orderIndex && s.status !== "not_started");
  return { ok: true, target, laterToReset, noop: false };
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
