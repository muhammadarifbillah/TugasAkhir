import type { Adapter } from "next-auth/adapters";

/**
 * Wraps an Auth.js adapter so OAuth tokens never reach the `accounts` table.
 * The GitHub token is kept only as AES-256-GCM ciphertext on the user row
 * (see the `jwt` callback in src/auth.ts, which reads it from the callback's
 * `account` argument, not from the database).
 */
export function withoutStoredTokens(adapter: Adapter): Adapter {
  return {
    ...adapter,
    linkAccount: (account) =>
      adapter.linkAccount!({
        ...account,
        access_token: null,
        refresh_token: null,
        id_token: null,
      } as unknown as typeof account),
  };
}
