/**
 * Features a user can pick per site type. Ids are dictionary keys
 * (wizard.features.<category>.<id>.name|desc); the category card's three
 * headline features keep their ids and are core. `checks` name SecurityCheck
 * ids of the same category in site-categories.ts.
 */
import type { CategoryId } from "./site-categories";

export type FeatureDef = { id: string; core: boolean; checks?: string[] };

export const SITE_FEATURES: Record<CategoryId, readonly FeatureDef[]> = {
  marketplace: [
    { id: "multiSeller", core: true },
    { id: "payments", core: true, checks: ["paymentWebhook"] },
    { id: "reviews", core: true, checks: ["reviewXss"] },
    { id: "productSearch", core: false },
    { id: "sellerDashboard", core: false, checks: ["orderAccess"] },
    { id: "orderTracking", core: false, checks: ["orderAccess"] },
    { id: "vouchers", core: false },
  ],
  ecommerce: [
    { id: "catalogSearch", core: true },
    { id: "cart", core: true, checks: ["clientPrice"] },
    { id: "checkout", core: true, checks: ["checkoutCsrf", "clientPrice"] },
    { id: "orders", core: true, checks: ["buyerData"] },
    { id: "customerAccount", core: false, checks: ["buyerData"] },
    { id: "productAdmin", core: false },
    { id: "shipping", core: false },
    { id: "promoCodes", core: false, checks: ["clientPrice"] },
  ],
  lms: [
    { id: "courses", core: true },
    { id: "video", core: true, checks: ["paidContent"] },
    { id: "quizzes", core: true, checks: ["quizIntegrity"] },
    { id: "enrollment", core: false, checks: ["paidContent"] },
    { id: "progress", core: false },
    { id: "assignments", core: false, checks: ["fileUpload"] },
    { id: "certificates", core: false },
  ],
  saas: [
    { id: "tenants", core: true, checks: ["tenantIsolation"] },
    { id: "roles", core: true, checks: ["roleAccess"] },
    { id: "billing", core: true, checks: ["secretsInCode"] },
    { id: "analytics", core: false, checks: ["tenantIsolation"] },
    { id: "teamInvites", core: false, checks: ["roleAccess"] },
    { id: "auditLog", core: false },
    { id: "notifications", core: false },
  ],
  clinic: [
    { id: "schedule", core: true },
    { id: "appointments", core: true, checks: ["formRateLimit"] },
    { id: "records", core: true, checks: ["healthData", "recordAuth"] },
    { id: "services", core: false },
    { id: "locationContact", core: false },
    { id: "adminDashboard", core: false, checks: ["recordAuth"] },
    { id: "reminders", core: false, checks: ["healthData"] },
  ],
  company: [
    { id: "profile", core: true },
    { id: "services", core: true },
    { id: "contactForm", core: true, checks: ["contactSpam"] },
    { id: "portfolio", core: false },
    { id: "team", core: false },
    { id: "testimonials", core: false },
    { id: "blog", core: false },
  ],
  news: [
    { id: "articles", core: true, checks: ["contentXss"] },
    { id: "editorRoles", core: true, checks: ["editorRole"] },
    { id: "media", core: true, checks: ["imageUpload"] },
    { id: "search", core: false },
    { id: "popular", core: false },
    { id: "comments", core: false, checks: ["contentXss"] },
    { id: "newsletter", core: false },
  ],
  api: [
    { id: "endpoints", core: true, checks: ["inputValidation"] },
    { id: "apiKeys", core: true, checks: ["tokenAuth"] },
    { id: "rateLimits", core: true, checks: ["rateLimit"] },
    { id: "codeExamples", core: false },
    { id: "errorCodes", core: false },
    { id: "tryIt", core: false, checks: ["tokenAuth"] },
    { id: "changelog", core: false },
  ],
};

export function featureIdsFor(category: CategoryId): Set<string> {
  return new Set(SITE_FEATURES[category].map((f) => f.id));
}
