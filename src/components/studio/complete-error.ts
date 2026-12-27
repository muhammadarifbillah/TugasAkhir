import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { type ApiError, aiErrorText, aiReasons } from "@/lib/stage-locked";

/** Localized text for a refused POST /api/stages/complete, by code; the server's English message is never shown. */
export function completeErrorText(data: (ApiError & { gaps?: string[] }) | null, dict: Dictionary, stepLabel: (step: string) => string): string {
  const w = dict.workspace;
  if (data?.gaps?.length) return fmt(w.completeFailedGaps, { gaps: data.gaps.map(stepLabel).join(", ") });
  return aiErrorText(data ?? {}, { ...aiReasons(dict), NOT_FOUND: w.completeNotFound, ALREADY_COMPLETED: w.nextActionDone }, dict.studio.requestFailed);
}
