/**
 * Declarative library of the website categories FUSE builds: three
 * page names each (searched by the shelf), headline features, stack and three
 * security checks. Pure data, no React and no stages.ts import (the dashboard
 * may import this; site-categories.test.ts cross-checks the NIST/ISO codes
 * against stages.ts).
 */
export type CategoryId =
  | "marketplace"
  | "ecommerce"
  | "lms"
  | "saas"
  | "clinic"
  | "company"
  | "news"
  | "api"
  | "portfolio"
  | "blog"
  | "restaurant"
  | "hotel"
  | "event"
  | "nonprofit"
  | "community"
  | "jobs"
  | "school"
  | "docs";
export type ShelfId = "sell" | "learn" | "business" | "tech" | "community" | "service";
/** Shelf order for filters and the gallery; a shelf is listed only once a category sits on it. */
export const SHELF_ORDER: readonly ShelfId[] = ["sell", "learn", "business", "tech", "community", "service"];
export type StageCode = "analysis" | "design" | "development" | "testing" | "handover";
export interface SitePage {
  id: string;
}
export interface SecurityCheck {
  id: string;
  stage: StageCode;
  nist: string;
  iso: string;
}
export interface SiteCategory {
  id: CategoryId;
  shelf: ShelfId;
  /** Dictionary keys: categories.items.<id>.pages.<id> */
  pages: readonly [SitePage, SitePage, SitePage];
  /** Dictionary keys: categories.items.<id>.features.<key> */
  features: readonly [string, string, string];
  /** Technology names (proper nouns, not translated). */
  stack: readonly string[];
  checks: readonly [SecurityCheck, SecurityCheck, SecurityCheck];
  /** project.template values that map to this category. */
  templates: readonly string[];
}

export const SITE_CATEGORIES: readonly SiteCategory[] = [
  {
    id: "marketplace",
    shelf: "sell",
    templates: ["marketplace"],
    pages: [{ id: "home" }, { id: "sellerStore" }, { id: "cartCheckout" }],
    features: ["multiSeller", "reviews", "payments"],
    stack: ["Next.js", "PostgreSQL", "Prisma"],
    checks: [
      { id: "orderAccess", stage: "design", nist: "PW.1.2", iso: "A.5.15" },
      { id: "paymentWebhook", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
      { id: "reviewXss", stage: "testing", nist: "RV.1.1", iso: "A.8.29" },
    ],
  },
  {
    id: "ecommerce",
    shelf: "sell",
    templates: ["e-commerce"],
    pages: [{ id: "catalog" }, { id: "product" }, { id: "checkout" }],
    features: ["catalogSearch", "cart", "orders"],
    stack: ["Next.js", "PostgreSQL", "Tailwind CSS"],
    checks: [
      { id: "clientPrice", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
      { id: "checkoutCsrf", stage: "testing", nist: "RV.1.2", iso: "A.8.29" },
      { id: "buyerData", stage: "analysis", nist: "PO.1.2", iso: "A.5.34" },
    ],
  },
  {
    id: "lms",
    shelf: "learn",
    templates: ["lms"],
    pages: [{ id: "courses" }, { id: "classroom" }, { id: "quiz" }],
    features: ["courses", "video", "quizzes"],
    stack: ["Next.js", "PostgreSQL", "Prisma"],
    checks: [
      { id: "paidContent", stage: "design", nist: "PW.1.2", iso: "A.5.15" },
      { id: "quizIntegrity", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
      { id: "fileUpload", stage: "testing", nist: "RV.1.1", iso: "A.8.29" },
    ],
  },
  {
    id: "saas",
    shelf: "business",
    templates: ["saas"],
    pages: [{ id: "overview" }, { id: "team" }, { id: "billing" }],
    features: ["tenants", "roles", "billing"],
    stack: ["Next.js", "PostgreSQL", "Prisma"],
    checks: [
      { id: "tenantIsolation", stage: "design", nist: "PW.1.3", iso: "A.8.27" },
      { id: "roleAccess", stage: "design", nist: "PW.1.2", iso: "A.5.15" },
      { id: "secretsInCode", stage: "development", nist: "PS.1.1", iso: "A.8.28" },
    ],
  },
  {
    id: "clinic",
    shelf: "service",
    templates: ["clinic"],
    pages: [{ id: "doctors" }, { id: "booking" }, { id: "history" }],
    features: ["schedule", "appointments", "records"],
    stack: ["Next.js", "PostgreSQL", "Tailwind CSS"],
    checks: [
      { id: "healthData", stage: "analysis", nist: "PO.1.2", iso: "A.5.34" },
      { id: "recordAuth", stage: "design", nist: "PW.1.2", iso: "A.5.15" },
      { id: "formRateLimit", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
    ],
  },
  {
    id: "company",
    shelf: "business",
    templates: ["company"],
    pages: [{ id: "home" }, { id: "services" }, { id: "contact" }],
    features: ["profile", "services", "contactForm"],
    stack: ["Next.js", "Tailwind CSS"],
    checks: [
      { id: "contactSpam", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
      { id: "securityHeaders", stage: "handover", nist: "PW.9.2", iso: "A.8.9" },
      { id: "outdatedDeps", stage: "testing", nist: "RV.1.1", iso: "A.8.8" },
    ],
  },
  {
    id: "news",
    shelf: "community",
    templates: ["news"],
    pages: [{ id: "home" }, { id: "article" }, { id: "editor" }],
    features: ["articles", "editorRoles", "media"],
    stack: ["Next.js", "PostgreSQL", "Prisma"],
    checks: [
      { id: "contentXss", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
      { id: "editorRole", stage: "design", nist: "PW.1.2", iso: "A.5.15" },
      { id: "imageUpload", stage: "testing", nist: "RV.1.1", iso: "A.8.29" },
    ],
  },
  {
    id: "api",
    shelf: "tech",
    templates: ["rest-api"],
    pages: [{ id: "reference" }, { id: "examples" }, { id: "keys" }],
    features: ["endpoints", "apiKeys", "rateLimits"],
    stack: ["Node.js", "Express", "PostgreSQL"],
    checks: [
      { id: "tokenAuth", stage: "design", nist: "PW.1.2", iso: "A.8.5" },
      { id: "rateLimit", stage: "design", nist: "PW.1.1", iso: "A.8.27" },
      { id: "inputValidation", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
    ],
  },
  {
    id: "portfolio",
    shelf: "business",
    templates: ["portfolio"],
    pages: [{ id: "home" }, { id: "projects" }, { id: "contact" }],
    features: ["projects", "about", "contactForm"],
    stack: ["Next.js", "Tailwind CSS"],
    checks: [
      { id: "personalData", stage: "analysis", nist: "PO.1.2", iso: "A.5.34" },
      { id: "contactSpam", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
      { id: "embedSafety", stage: "testing", nist: "RV.1.1", iso: "A.8.29" },
    ],
  },
  {
    id: "blog",
    shelf: "community",
    templates: ["blog"],
    pages: [{ id: "home" }, { id: "post" }, { id: "archive" }],
    features: ["posts", "tags", "comments"],
    stack: ["Next.js", "PostgreSQL", "Prisma"],
    checks: [
      { id: "authorLogin", stage: "design", nist: "PW.1.2", iso: "A.8.5" },
      { id: "commentXss", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
      { id: "imageUpload", stage: "testing", nist: "RV.1.1", iso: "A.8.29" },
    ],
  },
  {
    id: "restaurant",
    shelf: "service",
    templates: ["restaurant"],
    pages: [{ id: "menu" }, { id: "reservation" }, { id: "location" }],
    features: ["menu", "reservations", "locationHours"],
    stack: ["Next.js", "PostgreSQL", "Tailwind CSS"],
    checks: [
      { id: "guestData", stage: "analysis", nist: "PO.1.2", iso: "A.5.34" },
      { id: "menuAdmin", stage: "design", nist: "PW.1.2", iso: "A.5.15" },
      { id: "reservationSpam", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
    ],
  },
  {
    id: "hotel",
    shelf: "service",
    templates: ["hotel"],
    pages: [{ id: "rooms" }, { id: "booking" }, { id: "myBookings" }],
    features: ["rooms", "availability", "booking"],
    stack: ["Next.js", "PostgreSQL", "Prisma"],
    checks: [
      { id: "guestIdData", stage: "analysis", nist: "PO.1.2", iso: "A.5.34" },
      { id: "bookingAccess", stage: "design", nist: "PW.1.2", iso: "A.5.15" },
      { id: "doubleBooking", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
    ],
  },
  {
    id: "event",
    shelf: "service",
    templates: ["event"],
    pages: [{ id: "events" }, { id: "eventDetail" }, { id: "myTickets" }],
    features: ["eventList", "ticketing", "schedule"],
    stack: ["Next.js", "PostgreSQL", "Prisma"],
    checks: [
      { id: "attendeeData", stage: "analysis", nist: "PO.1.2", iso: "A.5.34" },
      { id: "ticketForgery", stage: "design", nist: "PW.1.1", iso: "A.8.27" },
      { id: "quotaRace", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
    ],
  },
  {
    id: "nonprofit",
    shelf: "community",
    templates: ["nonprofit"],
    pages: [{ id: "programs" }, { id: "donate" }, { id: "reports" }],
    features: ["programs", "donations", "transparency"],
    stack: ["Next.js", "PostgreSQL", "Prisma"],
    checks: [
      { id: "supporterData", stage: "analysis", nist: "PO.1.2", iso: "A.5.34" },
      { id: "reportAccess", stage: "design", nist: "PW.1.2", iso: "A.5.15" },
      { id: "donationAmount", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
    ],
  },
  {
    id: "community",
    shelf: "community",
    templates: ["community"],
    pages: [{ id: "forum" }, { id: "thread" }, { id: "members" }],
    features: ["forum", "profiles", "moderation"],
    stack: ["Next.js", "PostgreSQL", "Prisma"],
    checks: [
      { id: "memberData", stage: "analysis", nist: "PO.1.2", iso: "A.5.34" },
      { id: "moderatorRole", stage: "design", nist: "PW.1.2", iso: "A.5.15" },
      { id: "postXss", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
    ],
  },
  {
    id: "jobs",
    shelf: "community",
    templates: ["jobs"],
    pages: [{ id: "jobs" }, { id: "jobDetail" }, { id: "apply" }],
    features: ["jobList", "jobSearch", "applications"],
    stack: ["Next.js", "PostgreSQL", "Prisma"],
    checks: [
      { id: "applicantData", stage: "analysis", nist: "PO.1.2", iso: "A.5.34" },
      { id: "cvAccess", stage: "design", nist: "PW.1.2", iso: "A.5.15" },
      { id: "cvFile", stage: "testing", nist: "RV.1.1", iso: "A.8.29" },
    ],
  },
  {
    id: "school",
    shelf: "learn",
    templates: ["school"],
    pages: [{ id: "home" }, { id: "admissions" }, { id: "announcements" }],
    features: ["schoolProfile", "admissions", "announcements"],
    stack: ["Next.js", "PostgreSQL", "Tailwind CSS"],
    checks: [
      { id: "studentData", stage: "analysis", nist: "PO.1.2", iso: "A.5.34" },
      { id: "committeeAccess", stage: "design", nist: "PW.1.2", iso: "A.5.15" },
      { id: "docUpload", stage: "testing", nist: "RV.1.1", iso: "A.8.29" },
    ],
  },
  {
    id: "docs",
    shelf: "tech",
    templates: ["docs"],
    pages: [{ id: "start" }, { id: "article" }, { id: "search" }],
    features: ["articles", "docSearch", "navigation"],
    stack: ["Next.js", "MDX", "Tailwind CSS"],
    checks: [
      { id: "privateDocs", stage: "design", nist: "PW.1.2", iso: "A.5.15" },
      { id: "markdownXss", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
      { id: "searchLeak", stage: "testing", nist: "RV.1.1", iso: "A.8.29" },
    ],
  },
];

/** Category for a project.template value; "custom", unknown, null and undefined have none. */
export function categoryForTemplate(template: string | null | undefined): SiteCategory | null {
  return (template && SITE_CATEGORIES.find((c) => c.templates.includes(template))) || null;
}
