/** Server-rendered admin timestamps, following the page language. */

function locale(lang: string): string {
  return lang === "id" ? "id-ID" : "en-GB";
}

export function formatDateTime(value: Date, lang: string): string {
  return new Intl.DateTimeFormat(locale(lang), {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}

/** Date without the clock, for list rows where the time is secondary. */
export function formatDate(value: Date, lang: string): string {
  return new Intl.DateTimeFormat(locale(lang), { dateStyle: "medium" }).format(value);
}

/** Two-letter monogram for the list avatars. */
export function initials(value: string): string {
  return value
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

/**
 * Day-granularity relative time ("3 days ago"). Older than 30 days falls back
 * to the absolute date, because "8 months ago" stops being useful.
 */
export function formatRelative(value: Date, lang: string): string {
  const days = Math.round((value.getTime() - Date.now()) / 86_400_000);
  if (Math.abs(days) > 30) return formatDate(value, lang);
  return new Intl.RelativeTimeFormat(locale(lang), { numeric: "auto" }).format(days, "day");
}
