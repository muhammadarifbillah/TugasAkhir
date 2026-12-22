/** Maps an Octokit push failure to the message shown in the push panel. */
export function githubPushError(err: unknown, opts?: { hasWorkflows?: boolean; connecting?: boolean }): string {
  const message = err instanceof Error ? err.message : "GitHub push failed";
  const status = (err as { status?: unknown } | null)?.status;
  if (message.includes("already exists")) return "Repository name already exists on your GitHub.";
  if (status === 401 || /401|bad credentials|authentication/i.test(message)) {
    return "GitHub authentication failed. Provide a valid Personal Access Token or reconnect GitHub.";
  }
  if (githubPushErrorCode(err)) {
    return opts?.connecting
      ? "Repository not found, or the token has no access to it. Check the repository URL and the token's access."
      : "Repository not found or access was revoked. Disconnect it, then connect another repository.";
  }
  if (status === 403 || /403|permission|forbidden|not accessible/i.test(message)) {
    if (opts?.hasWorkflows) {
      // GitHub answers 403 with an empty body for workflow writes, so the missing
      // permission cannot be read from the response.
      return "GitHub denied write access. A fine-grained token needs Contents: Read and write, Workflows: Read and write and Pull requests: Read and write to push .github/workflows/ and open the pull request.";
    }
    return "GitHub denied write access to this repository. Check the token scope and repository permissions.";
  }
  return "GitHub push failed. Check the repository URL, token, and permissions.";
}

/** A stable code the panel maps to its own dictionary text; GitHub answers 404 for a private repo the token lost. */
export function githubPushErrorCode(err: unknown): "REPO_NOT_FOUND" | undefined {
  return (err as { status?: unknown } | null)?.status === 404 ? "REPO_NOT_FOUND" : undefined;
}

/** Why a pasted token could not be checked: GitHub refused it, or GitHub could not be reached at all. */
export function patCheckErrorCode(err: unknown): "TOKEN_INVALID" | "GITHUB_UNREACHABLE" {
  const status = (err as { status?: unknown } | null)?.status;
  return typeof status === "number" && status >= 400 && status < 500 ? "TOKEN_INVALID" : "GITHUB_UNREACHABLE";
}

/** Every code an auto-save can record; the handover panel has a sentence for each (deliverables.syncReasons). */
export const SYNC_ERROR_CODES = ["NO_TOKEN", "AUTH", "FORBIDDEN", "REPO_NOT_FOUND", "CONFLICT", "TIMEOUT", "FAILED"] as const;
export type SyncErrorCode = (typeof SYNC_ERROR_CODES)[number];

export function isNonFastForward(err: unknown): boolean {
  const { status, message } = (err ?? {}) as { status?: unknown; message?: unknown };
  return status === 422 && /fast[- ]forward/i.test(String(message));
}

/** Only the status and error name are read: GitHub's response body never reaches the log or the database. */
export function syncErrorCode(err: unknown): SyncErrorCode {
  const { status, name } = (err ?? {}) as { status?: unknown; name?: unknown };
  if (name === "AbortError" || name === "TimeoutError") return "TIMEOUT";
  if (status === 401) return "AUTH";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "REPO_NOT_FOUND";
  if (isNonFastForward(err)) return "CONFLICT";
  return "FAILED";
}

/** Dictionary text for a connect-route error code; null means the API text is shown. */
export function connectErrorText(
  code: unknown,
  dict: { deliverables: { errConnectRepoNotFound: string }; settings: { githubNotLinked: string } },
): string | null {
  if (code === "REPO_NOT_FOUND") return dict.deliverables.errConnectRepoNotFound;
  if (code === "GITHUB_NOT_LINKED") return dict.settings.githubNotLinked;
  return null;
}
