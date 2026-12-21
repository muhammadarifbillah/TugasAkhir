/**
 * The landing page is the locale root (`/id`, `/en`). Kept free of `@/lib/i18n` so client
 * components in the root layout don't pull its server-side locale negotiation into the bundle;
 * landing-route.test.ts checks the pattern against every configured locale.
 */
export function isLandingPath(pathname: string | null | undefined): boolean {
  return /^\/[a-z]{2}\/?$/.test(pathname ?? "");
}
