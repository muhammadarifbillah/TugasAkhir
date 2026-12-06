/** The only role that may open /admin. Every other account is a developer account. */
export const ADMIN_ROLE = "admin";

/**
 * The dedicated admin instance (its own port, started with ADMIN_ONLY=1) serves
 * nothing but the console and its login page.
 */
export const adminOnly = process.env.ADMIN_ONLY === "1";

/**
 * Only the exact stored role grants access. Compared without trimming or case
 * folding so a misspelled or padded value can never widen the admin surface.
 */
export function isAdmin(role: string | null | undefined): boolean {
  return role === ADMIN_ROLE;
}

/** True for `/{locale}/admin` and anything under it. */
export function isAdminPath(pathname: string): boolean {
  return /^\/[a-z]{2}\/admin(?:\/|$)/.test(pathname);
}
