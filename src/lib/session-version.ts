/**
 * A token issued before versioning existed carries no version and is accepted
 * once, then pinned. Any later mismatch means the session was revoked.
 */
export function isSessionVersionValid(tokenVersion: unknown, dbVersion: number): boolean {
  return typeof tokenVersion !== "number" || tokenVersion === dbVersion;
}
