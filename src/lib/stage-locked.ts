export interface ApiError {
  error?: string;
  message?: string;
}

export const isStageLocked = (data: ApiError | null | undefined) => data?.error === "STAGE_LOCKED";

/** Error text for a failed studio call; STAGE_LOCKED shows the localized read-only note, not the server's English message. */
export function apiErrorText(data: ApiError, lockedText: string, fallback: string): string {
  return isStageLocked(data) ? lockedText : data.message ?? data.error ?? fallback;
}
