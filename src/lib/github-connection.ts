import type { Dictionary } from "@/lib/i18n";

/** Codes POST /api/user/github answers with when a token is not saved. */
export const PAT_ERROR_CODES = ["TOKEN_TOO_SHORT", "RATE_LIMITED", "TOKEN_INVALID", "GITHUB_LIMITED", "GITHUB_UNREACHABLE"] as const;

/** The sentence for a token-check code, shared by Settings and the wizard. */
export function patErrorText(code: unknown, dict: Dictionary): string {
  const s = dict.settings;
  switch (code) {
    case "TOKEN_TOO_SHORT":
      return s.githubPatTooShort;
    case "RATE_LIMITED":
      return s.githubPatRateLimited;
    case "TOKEN_INVALID":
      return dict.dashboard.githubPatInvalid;
    case "GITHUB_LIMITED":
      return s.githubPatGithubLimited;
    case "GITHUB_UNREACHABLE":
      return s.githubPatUnreachable;
    default:
      return dict.studio.requestFailed;
  }
}

export type GithubConnectionState = "connected" | "needsToken" | "none";

/** Connected means a token is stored; a username alone (e.g. after a sign-in without a token) needs a token. */
export function githubConnection(
  user: { githubAccessTokenEncrypted: unknown; githubUsername: string | null } | null | undefined,
): { state: GithubConnectionState; connected: boolean; username: string | null } {
  const username = user?.githubUsername ?? null;
  if (user?.githubAccessTokenEncrypted) return { state: "connected", connected: true, username };
  return username ? { state: "needsToken", connected: false, username } : { state: "none", connected: false, username: null };
}
