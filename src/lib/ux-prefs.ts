import { z } from "zod";
import type { Dictionary } from "@/lib/i18n";
import { DEFAULT_TARGETS } from "./platform";
import type { CategoryId } from "./site-categories";

export const CONTENT_LANGUAGES = ["en", "id", "ms", "ar", "zh", "ja"] as const;
export const MAX_CONTENT_LANGUAGES = 3;
export const PRIMARY_GOALS = ["buy", "signup", "book", "contact", "read", "donate", "apply", "learn", "join", "subscribe", "download", "compare", "support"] as const;
export const DEVICE_PRIORITIES = ["mobileFirst", "tabletFirst", "desktopFirst", "equal"] as const;
export const ACCESSIBILITY_LEVELS = ["AA", "AAA"] as const;
export const A11Y_EXTRAS = ["textResize", "highContrast", "keyboardFirst", "screenReader", "captions", "dyslexia", "reducedMotion"] as const;
export const TONES = ["formal", "professional", "friendly", "casual", "playful", "persuasive"] as const;
export const FLOWS = ["guestCheckout", "quickReorder", "multiStepForms", "saveProgress", "inlineValidation", "searchFilter", "confirmRisky", "undo"] as const;
export const HELPS = ["faq", "helpCenter", "contactForm", "liveChat", "onboardingTour", "tooltips", "videoGuide", "emptyStateGuides"] as const;
export const CONNECTIONS = ["fast", "slow", "intermittent"] as const;

export type PrimaryGoal = (typeof PRIMARY_GOALS)[number];
export type DevicePriority = (typeof DEVICE_PRIORITIES)[number];
export type Tone = (typeof TONES)[number];
export type Flow = (typeof FLOWS)[number];
export type Help = (typeof HELPS)[number];
export type Connection = (typeof CONNECTIONS)[number];

export interface UxPrefs {
  primaryGoal: PrimaryGoal;
  devicePriority: DevicePriority;
  accessibility: { level: "AA" | "AAA"; extras: Array<(typeof A11Y_EXTRAS)[number]> };
  contentLanguages: string[];
  tone: Tone;
  flows: Flow[];
  help: Help[];
  connection: Connection;
}

/** Transactions a guest could finish; saas billing and lms enrollment always need an account. */
const TRANSACTION_FEATURES = new Set([
  "checkout",
  "payments",
  "booking",
  "orders",
  "onlineOrder",
  "ticketing",
  "donations",
  "campaigns",
  "common.qrisPayment",
]);

export function hasTransactionFeature(features: readonly string[]): boolean {
  return features.some((f) => TRANSACTION_FEATURES.has(f));
}

export const GOALS: Record<CategoryId, PrimaryGoal> = {
  marketplace: "buy",
  ecommerce: "buy",
  saas: "signup",
  clinic: "book",
  restaurant: "book",
  hotel: "book",
  event: "book",
  nonprofit: "donate",
  news: "read",
  blog: "read",
  docs: "read",
  company: "contact",
  portfolio: "contact",
  jobs: "apply",
  school: "learn",
  lms: "learn",
  community: "join",
  api: "contact",
};

const GENERAL_GOALS: readonly PrimaryGoal[] = ["signup", "contact", "read", "download", "support"];
const GOAL_FEATURES: Partial<Record<PrimaryGoal, readonly string[]>> = {
  buy: ["checkout", "orders", "payments", "billing", "enrollment", "onlineOrder", "ticketing", "common.qrisPayment"],
  book: ["booking", "reservations", "appointments", "registration", "ticketing"],
  donate: ["donations", "campaigns"],
  apply: ["applications", "admissions"],
  join: ["volunteers"],
  subscribe: ["newsletter", "jobAlerts", "rssFeed", "common.notifications"],
  compare: ["catalogSearch", "productSearch", "rooms", "courses", "services", "jobSearch"],
};

export function defaultGoal(category: CategoryId | null): PrimaryGoal {
  return category ? GOALS[category] : "contact";
}

/** Goals that make sense for the site type and its features; a custom site (null) may pick any. */
export function relevantGoals(category: CategoryId | null, features: readonly string[]): PrimaryGoal[] {
  return PRIMARY_GOALS.filter(
    (g) => !category || g === defaultGoal(category) || GENERAL_GOALS.includes(g) || GOAL_FEATURES[g]?.some((f) => features.includes(f)),
  );
}

export function defaultDevicePriority(targets: readonly string[]): DevicePriority {
  if (!targets.includes("mobile")) return "desktopFirst";
  return targets.includes("web") ? "equal" : "mobileFirst";
}

export function defaultUxPrefs(
  category: CategoryId | null,
  features: readonly string[],
  outputLanguage: string,
  targets: readonly string[] = DEFAULT_TARGETS,
): UxPrefs {
  const lang = (CONTENT_LANGUAGES as readonly string[]).includes(outputLanguage) ? outputLanguage : "en";
  const formal = category === "clinic" || category === "school" || category === "company";
  const flows: Flow[] = ["inlineValidation"];
  if (hasTransactionFeature(features)) flows.push("guestCheckout");
  const help: Help[] = ["faq", "contactForm", "emptyStateGuides"];
  return {
    primaryGoal: defaultGoal(category),
    devicePriority: defaultDevicePriority(targets),
    accessibility: { level: "AA", extras: [] },
    contentLanguages: [lang],
    tone: formal ? "formal" : "friendly",
    flows,
    help,
    connection: "fast",
  };
}

const uxSchema = z.object({
  primaryGoal: z.enum(PRIMARY_GOALS),
  devicePriority: z.enum(DEVICE_PRIORITIES),
  accessibility: z.object({
    level: z.enum(ACCESSIBILITY_LEVELS),
    extras: z.array(z.enum(A11Y_EXTRAS)).max(A11Y_EXTRAS.length).default([]),
  }),
  contentLanguages: z.array(z.enum(CONTENT_LANGUAGES)).min(1).max(MAX_CONTENT_LANGUAGES),
  tone: z.enum(TONES),
  flows: z.array(z.enum(FLOWS)).default([]),
  help: z.array(z.enum(HELPS)).default([]),
  connection: z.enum(CONNECTIONS),
});

export function parseUxPrefs(raw: unknown): UxPrefs | null {
  if (raw === null || raw === undefined) return null;
  const parsed = uxSchema.parse(raw);
  return {
    ...parsed,
    accessibility: { ...parsed.accessibility, extras: [...new Set(parsed.accessibility.extras)] },
    contentLanguages: [...new Set(parsed.contentLanguages)],
    flows: [...new Set(parsed.flows)],
    help: [...new Set(parsed.help)],
  };
}

const BASELINE = [
  "UX baseline (always include): loading, empty and error states; visible keyboard focus; labelled form fields; respect prefers-reduced-motion; browser back button works.",
];

/**
 * English prompt lines for the UX step; null still returns the always-on baseline. With `audit`, only the choices that
 * can be checked in the code: what comes first, how it sounds and who visits cannot.
 */
export function uxBrief(prefs: UxPrefs | null | undefined, dictEn: Dictionary, audit = false): string {
  const lines: string[] = [];
  if (prefs) {
    const u = (dictEn.wizard as unknown as { ux: Record<string, { items?: Record<string, { name?: string }> }> }).ux;
    const label = (group: string, value: string) => u?.[group]?.items?.[value]?.name ?? value;
    if (!audit) {
      lines.push(`Primary visitor goal: ${label("primaryGoal", prefs.primaryGoal)} (main call to action visible above the fold on the home page).`);
      lines.push(`Device priority: ${label("devicePriority", prefs.devicePriority)}.`);
    }
    const extras = prefs.accessibility.extras.length
      ? `; extras: ${prefs.accessibility.extras.map((e) => label("accessibilityExtras", e)).join(", ")}`
      : "";
    lines.push(`Accessibility target: WCAG ${prefs.accessibility.level}${extras}.`);
    const langs = prefs.contentLanguages.join(", ");
    lines.push(
      `Content languages: ${langs}${prefs.contentLanguages.length > 1 ? " (include a language switcher on the site)" : ""}.`,
    );
    if (prefs.contentLanguages.includes("ar")) lines.push("Arabic is written from right to left: set dir=\"rtl\" for its pages and mirror their layout.");
    if (!audit) lines.push(`Tone of voice for microcopy: ${label("tone", prefs.tone)}.`);
    if (!audit || prefs.flows.length > 0) lines.push(`Key flows: ${prefs.flows.map((f) => label("flows", f)).join(", ") || "standard"}.`);
    if (!audit || prefs.help.length > 0) lines.push(`Help and guidance: ${prefs.help.map((h) => label("help", h)).join(", ") || "none"}.`);
    if (!audit) lines.push(`Visitor connection: ${label("connection", prefs.connection)}.`);
  }
  lines.push(...BASELINE);
  return lines.join("\n");
}
