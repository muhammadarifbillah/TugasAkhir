import type { Dictionary } from "@/lib/i18n";

/** PATCH /api/projects/[id]/finalize answers in English; 409 means the project is not finished or has open problems. */
export function finalizeErrorText(status: number, dict: Dictionary): string {
  if (status === 409) return dict.studio.finalizeNeedsFinish;
  if (status === 429) return dict.studio.rateLimited;
  return dict.studio.requestFailed;
}
