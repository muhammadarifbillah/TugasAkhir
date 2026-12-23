import type { Dictionary } from "@/lib/i18n";

/** Maps an Octokit push failure to the message shown in the push panel. */
export function githubPushError(err: unknown, opts?: { hasWorkflows?: boolean; connecting?: boolean }): string {
  const message = err instanceof Error ? err.message : "GitHub push failed";
  const status = (err as { status?: unknown } | null)?.status;
  if (message.includes("already exists")) return "Repository name already exists on your GitHub.";
  if (githubPushErrorCode(err) === "REPO_EMPTY") {
    return "The repository is empty. Add a first commit on GitHub (for example a README), then push again.";
  }
  if (status === 401 || /401|bad credentials|authentication/i.test(message)) {
    return "GitHub authentication failed. Provide a valid Personal Access Token or reconnect GitHub.";
  }
  if (githubPushErrorCode(err) === "REPO_NOT_FOUND") {
    return opts?.connecting
      ? "Repository not found, or the token has no access to it. Check the repository URL and the token's access."
      : "Repository not found or access was revoked. Disconnect it, then connect another repository.";
  }
  if (status === 403 || /403|permission|forbidden|not accessible/i.test(message)) {
    if (opts?.hasWorkflows) {
      // GitHub answers 403 with an empty body for workflow writes, so the missing
      // permission cannot be read from the response.
      return "GitHub refused (403). Either the token lacks a permission (a fine-grained token needs Contents: Read and write, Workflows: Read and write and Pull requests: Read and write to push .github/workflows/ and open the pull request), an organisation rule blocks the token, or the GitHub rate limit was reached.";
    }
    return "GitHub refused (403). Either the token lacks a permission for this repository, an organisation rule blocks the token, or the GitHub rate limit was reached.";
  }
  return "GitHub push failed. Check the repository URL, token, and permissions.";
}

/** A stable code the panel maps to its own dictionary text; GitHub answers 404 for a private repo the token lost. */
export function githubPushErrorCode(err: unknown): "REPO_NOT_FOUND" | "REPO_EMPTY" | undefined {
  const { status, name } = (err ?? {}) as { status?: unknown; name?: unknown };
  if (name === "RepoEmptyError") return "REPO_EMPTY";
  return status === 404 ? "REPO_NOT_FOUND" : undefined;
}

/** Why a pasted token could not be checked: GitHub refused it, GitHub limited the request (403/429), or GitHub could not be reached. */
export function patCheckErrorCode(err: unknown): "TOKEN_INVALID" | "GITHUB_LIMITED" | "GITHUB_UNREACHABLE" {
  const status = (err as { status?: unknown } | null)?.status;
  if (status === 403 || status === 429) return "GITHUB_LIMITED";
  return typeof status === "number" && status >= 400 && status < 500 ? "TOKEN_INVALID" : "GITHUB_UNREACHABLE";
}

/** Every code an auto-save can record; the panel has a sentence for each (deliverables.syncReasons). PENDING = started, not finished. */
export const SYNC_ERROR_CODES = ["PENDING", "NO_TOKEN", "AUTH", "FORBIDDEN", "REPO_NOT_FOUND", "REPO_EMPTY", "CONFLICT", "TIMEOUT", "FAILED"] as const;
export type SyncErrorCode = (typeof SYNC_ERROR_CODES)[number];

export function isNonFastForward(err: unknown): boolean {
  const { status, message } = (err ?? {}) as { status?: unknown; message?: unknown };
  return status === 422 && /fast[- ]forward/i.test(String(message));
}

/** Only the status and error name are read: GitHub's response body never reaches the log or the database. */
export function syncErrorCode(err: unknown): SyncErrorCode {
  const { status, name } = (err ?? {}) as { status?: unknown; name?: unknown };
  if (name === "AbortError" || name === "TimeoutError") return "TIMEOUT";
  if (name === "RepoEmptyError") return "REPO_EMPTY";
  if (status === 401) return "AUTH";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "REPO_NOT_FOUND";
  if (isNonFastForward(err)) return "CONFLICT";
  return "FAILED";
}

/** A log line for a GitHub failure: status, error name and our code. The message and GitHub's response body can carry request data, so neither is logged. */
export function githubErrorLogLine(err: unknown): string {
  const { status, name } = (err ?? {}) as { status?: unknown; name?: unknown };
  const safeName = typeof name === "string" && /^[A-Za-z]{1,40}$/.test(name) ? name : "unknown";
  return `status=${typeof status === "number" ? status : "none"} name=${safeName} code=${syncErrorCode(err)}`;
}

/** The connect route's code for a GitHub failure: the auto-save codes, plus REPO_EXISTS for a taken repository name. */
export function connectErrorCode(err: unknown): SyncErrorCode | "REPO_EXISTS" {
  const message = err instanceof Error ? err.message : "";
  if ((err as { status?: unknown } | null)?.status === 422 && message.includes("already exists")) return "REPO_EXISTS";
  return syncErrorCode(err);
}

/**
 * Localized text for a failed repo connection (wizard and Handover panel): by the route's code, else by
 * HTTP status. The server's English sentence is never shown.
 */
export function connectFailureText(code: unknown, status: number, dict: Dictionary): string {
  const known = connectErrorText(code, dict);
  if (known) return known;
  if (code === "REPO_EXISTS") return dict.deliverables.errRepoExists;
  const reasons = dict.deliverables.syncReasons as Record<string, string>;
  if (typeof code === "string" && code !== "PENDING" && Object.hasOwn(reasons, code)) return reasons[code];
  if (status === 429) return dict.studio.rateLimited;
  if (status === 401) return dict.studio.sessionExpired;
  return dict.studio.requestFailed;
}

/** Localized text for a failed manual push; only a lost, empty or failing repository reads differently from a connect. */
export function pushFailureText(code: unknown, status: number, dict: Dictionary): string {
  if (code === "REPO_NOT_FOUND") return dict.deliverables.errRepoNotFound;
  if (code === "REPO_EMPTY") return dict.deliverables.errRepoEmpty;
  if (code === "FAILED") return dict.deliverables.errPushPat;
  return connectFailureText(code, status, dict);
}

/** Dictionary text for a connect-route error code; null when the code has no connect sentence of its own. */
export function connectErrorText(
  code: unknown,
  dict: { deliverables: { errConnectRepoNotFound: string }; settings: { githubNotLinked: string } },
): string | null {
  if (code === "REPO_NOT_FOUND") return dict.deliverables.errConnectRepoNotFound;
  if (code === "GITHUB_NOT_LINKED") return dict.settings.githubNotLinked;
  return null;
}
