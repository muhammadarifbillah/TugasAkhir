import type { Dictionary } from "@/lib/i18n";

export interface ApiError {
  error?: string;
  /** Machine code for local refusals (RATE_LIMITED, PROMPT_REJECTED, INVALID_INPUT, SESSION_EXPIRED). */
  code?: string;
  message?: string;
  /** Stage the STAGE_LOCKED / STAGE_BLOCKED answer is about. */
  stage?: string;
  /** STAGE_BLOCKED only: "STALE_SCAN" when the blocking Testing stage just needs a new scan. */
  reason?: string;
}

/** Localized texts for every code an AI call can answer with: provider reasons plus the local refusals. */
export function aiReasons(dict: Dictionary): Record<string, string> {
  return {
    ...dict.settings.reasons,
    RATE_LIMITED: dict.studio.rateLimited,
    PROMPT_REJECTED: dict.studio.promptRejected,
    INVALID_INPUT: dict.studio.invalidInput,
    SESSION_EXPIRED: dict.studio.sessionExpired,
    BRIEF_NOT_USED: dict.studio.findings.errorNotUsed,
    NO_PLAN_IN_STAGE_ONE: dict.studio.stageOneChat.noPlan,
  };
}

/** The same for every request about a brief-based Stage 1. */
export function stageOneReasons(dict: Dictionary): Record<string, string> {
  const f = dict.studio.findings;
  return {
    ...aiReasons(dict),
    BRIEF_CHANGED: f.errorChanged,
    STAGE_ONE_CHANGED: f.errorContent,
    BRIEF_UNREADABLE: dict.studio.briefSheet.unreadableError,
    NO_PROPOSAL: f.errorStale,
    PROPOSAL_STALE: f.errorStale,
    NOT_FOUND: f.errorGone,
    STAGE_LOCKED: dict.workspace.stageReadOnly,
  };
}

type StageNames = Record<string, { name?: string }>;

export const isStageLocked = (data: ApiError | null | undefined) => data?.error === "STAGE_LOCKED";
export const isStageBlocked = (data: ApiError | null | undefined) => data?.error === "STAGE_BLOCKED";

/** STAGE_LOCKED about the stage on screen (or no stage given), so the reopen dialog applies to it. */
export const isOwnStageLock = (data: ApiError | null | undefined, stageCode: string) =>
  isStageLocked(data) && (!data?.stage || data.stage === stageCode);

const stageName = (names: StageNames, code?: string) => (code && names[code]?.name) || code || "";

/**
 * Localized STAGE_BLOCKED text; `{stage}` in the template becomes the name of the stage to finish first.
 * With `fallback`, a missing or unknown code yields that generic text instead of an empty or raw code.
 */
export function stageBlockedText(template: string, names: StageNames, fallback?: string) {
  return (code?: string) =>
    fallback !== undefined && !(code && names[code]?.name) ? fallback : template.replace("{stage}", stageName(names, code));
}

/** Error text for a failed studio call; STAGE_LOCKED/STAGE_BLOCKED show localized notes, not the server's English message. */
export function apiErrorText(
  data: ApiError,
  lockedText: string,
  fallback: string,
  blockedText?: (stage?: string) => string,
  aiReasons?: Record<string, string>,
): string {
  if (isStageLocked(data)) return lockedText;
  if (blockedText && isStageBlocked(data)) return blockedText(data.stage);
  if (aiReasons) return aiErrorText(data, aiReasons, fallback);
  return data.message ?? data.error ?? fallback;
}

/**
 * Error text for a failed AI call: the localized Settings reason for a provider code (dict.settings.reasons),
 * otherwise the localized fallback; never the server's English sentence. A 409 message was already localized by stageFetch.
 */
export function aiErrorText(data: ApiError, reasons: Record<string, string>, fallback: string): string {
  if (data.code && Object.hasOwn(reasons, data.code)) return reasons[data.code];
  if (data.error && Object.hasOwn(reasons, data.error)) return reasons[data.error];
  if ((isStageLocked(data) || isStageBlocked(data)) && data.message) return data.message;
  return fallback;
}

export interface StageErrorTexts {
  readOnly: string;
  projectLocked: string;
  /** `{stage}` = name of the other, completed stage. */
  otherReadOnly: string;
  /** `{stage}` = name of the stage to finish first. */
  blocked: string;
  /** Generic STAGE_BLOCKED text for a missing or unknown stage code. */
  blockedUnknown?: string;
  /** STAGE_BLOCKED with reason STALE_SCAN: Testing only needs a new scan. */
  staleScan?: string;
  stageNames: StageNames;
}

/** Localized text for a STAGE_LOCKED / STAGE_BLOCKED answer seen from `currentStage`; null for other errors. */
export function stageErrorText(
  data: ApiError | null | undefined,
  currentStage: string,
  projectCompleted: boolean,
  t: StageErrorTexts,
): string | null {
  if (isStageBlocked(data) && data?.reason === "STALE_SCAN" && t.staleScan) return t.staleScan;
  if (isStageBlocked(data)) return stageBlockedText(t.blocked, t.stageNames, t.blockedUnknown)(data?.stage);
  if (!isStageLocked(data)) return null;
  if (projectCompleted) return t.projectLocked;
  if (!isOwnStageLock(data, currentStage)) return t.otherReadOnly.replace("{stage}", stageName(t.stageNames, data?.stage));
  return t.readOnly;
}
