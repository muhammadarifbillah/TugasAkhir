const DEFAULT = "http://localhost:3000";

/**
 * Absolute site URL for canonical/hreflang. A scheme-less APP_URL (the easy
 * typo) is treated as https instead of throwing and 500-ing every page.
 */
export function siteUrl(raw: string | undefined = process.env.APP_URL): URL {
  if (!raw) return new URL(DEFAULT);
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    return new URL(candidate);
  } catch {
    return new URL(DEFAULT);
  }
}
