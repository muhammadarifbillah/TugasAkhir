import type { Dictionary } from "@/lib/i18n";
import { type ApiError, stageBlockedText } from "@/lib/stage-locked";

/** Localized text for a refused POST /api/stages/reopen, by code; the server's English message is never shown. */
export function reopenErrorText(status: number, data: ApiError | null, dict: Dictionary): string {
  const w = dict.workspace;
  if (status === 429) return dict.studio.rateLimited;
  switch (data?.error) {
    case "EARLIER_STAGE_HAS_GAPS":
      return stageBlockedText(w.reopenEarlierGaps, dict.stages, w.reopenFailed)(data.stage);
    case "RESCAN_FIRST":
      return w.reopenRescanFirst;
    case "PROJECT_COMPLETED":
      return w.projectLocked;
    default:
      return w.reopenFailed;
  }
}
