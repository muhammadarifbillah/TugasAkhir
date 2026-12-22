/**
 * The role of every starting page (TEMPLATE_PAGE_IDS), which decides its layout pattern
 * (layout-styles.ts). Sources and judgement calls: docs/superpowers/specs/2026-12-22-layout-patterns.md.
 */
import type { CategoryId } from "./site-categories";

export type PageRole = "home" | "list" | "detail" | "longform" | "form" | "summary" | "dashboard";
export const PAGE_ROLE_ORDER: readonly PageRole[] = ["home", "list", "detail", "longform", "form", "summary", "dashboard"];
/** Roles whose pattern never follows the chosen layout style. */
export const FIXED_ROLES: readonly PageRole[] = ["longform", "form", "summary", "dashboard"];

export const PAGE_ROLES: Record<CategoryId, Record<string, PageRole>> = {
  marketplace: { home: "home", catalog: "list", product: "detail", cart: "summary", checkout: "form", seller: "dashboard", login: "form" },
  ecommerce: { home: "home", catalog: "list", product: "detail", cart: "summary", checkout: "form", account: "dashboard", login: "form" },
  lms: { home: "home", courses: "list", course: "detail", lesson: "longform", instructors: "list", login: "form" },
  saas: { overview: "dashboard", analytics: "dashboard", billing: "dashboard", team: "dashboard", settings: "dashboard", login: "form" },
  clinic: { home: "home", doctors: "list", doctor_detail: "detail", booking: "form", confirmation: "summary", departments: "list", login: "form" },
  company: { home: "home", services: "list", portfolio: "list", portfolio_detail: "detail", about: "longform", team: "list", contact: "form" },
  news: { home: "home", article: "longform", category: "list", author: "detail", search: "list" },
  api: { intro: "home", quickstart: "longform", endpoint: "detail", schema: "detail", code: "longform", auth: "longform" },
  portfolio: { home: "home", portfolio: "list", portfolio_detail: "detail", about: "longform", contact: "form" },
  blog: { home: "home", article: "longform", category: "list", author: "detail", about: "longform" },
  restaurant: { home: "home", menu: "list", reservation: "form", gallery: "list", contact: "form" },
  hotel: { home: "home", rooms: "list", room_detail: "detail", booking: "form", confirmation: "summary", login: "form" },
  event: { home: "home", events: "list", event_detail: "detail", checkout: "form", ticket: "summary", login: "form" },
  nonprofit: { home: "home", programs: "list", donate: "form", reports: "list", about: "longform", contact: "form" },
  community: { home: "home", forum: "list", thread: "longform", members: "list", login: "form" },
  jobs: { home: "home", jobs: "list", job_detail: "detail", apply: "form", dashboard: "dashboard", login: "form" },
  school: { home: "home", about: "longform", admissions: "longform", announcements: "list", contact: "form" },
  docs: { intro: "home", quickstart: "longform", guide: "longform", search: "list", changelog: "longform" },
};

/** False when every page of the type has a fixed role, so a layout style would change nothing. */
export function hasFlexiblePages(category: CategoryId): boolean {
  return Object.values(PAGE_ROLES[category]).some((r) => !FIXED_ROLES.includes(r));
}

/** The two pages a preview draws: home and list when the type has them, else other roles it really has. */
export function previewRoles(category: CategoryId | null): [PageRole, PageRole] {
  if (!category) return ["home", "list"];
  const roles = [...new Set(Object.values(PAGE_ROLES[category]))];
  const first = roles.includes("home") ? "home" : roles[0];
  const second = (["list", "detail"] as const).find((r) => roles.includes(r)) ?? roles.find((r) => r !== first) ?? first;
  return [first, second];
}
