export type GithubConnectionState = "connected" | "needsToken" | "none";

/** Connected means a token is stored; a username alone (e.g. after a sign-in without a token) needs a token. */
export function githubConnection(
  user: { githubAccessTokenEncrypted: unknown; githubUsername: string | null } | null | undefined,
): { state: GithubConnectionState; connected: boolean; username: string | null } {
  const username = user?.githubUsername ?? null;
  if (user?.githubAccessTokenEncrypted) return { state: "connected", connected: true, username };
  return username ? { state: "needsToken", connected: false, username } : { state: "none", connected: false, username: null };
}
