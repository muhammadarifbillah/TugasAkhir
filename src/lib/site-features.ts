/**
 * Features a user can pick per site type. Ids are dictionary keys
 * (wizard.features.<category>.<id>.name|desc); the category card's three
 * headline features keep their ids and are core. `checks` name SecurityCheck
 * ids of the same category in site-categories.ts or of COMMON_CHECKS.
 * Saved projects store these ids: never rename or remove one.
 */
import type { CategoryId, SecurityCheck } from "./site-categories";

/** `ai`: needs the site owner's AI key; `external`: needs the owner's own account with another provider. */
export type FeatureDef = {
  id: string;
  core: boolean;
  checks?: string[];
  ai?: true;
  external?: true;
  /**
   * Shared features only: types that already offer the same thing in their own list. Hiding an id that saved
   * projects may hold would drop it from new selections, so add a type here only together with a new id
   * (projectBrief still honours stored picks that are hidden).
   */
  notFor?: readonly CategoryId[];
};

/**
 * Checks shared by the AI and common features (dictionary: wizard.commonChecks.<id>). The first four follow the
 * OWASP Top 10 for LLM Applications 2026: LLM01 Prompt Injection, LLM02 Sensitive Information Disclosure,
 * LLM10 Improper Output Handling, LLM06 Unbounded Consumption.
 */
export const COMMON_CHECKS: readonly SecurityCheck[] = [
  { id: "promptInjection", stage: "testing", nist: "RV.1.2", iso: "A.8.29" },
  { id: "llmDataLeak", stage: "analysis", nist: "PO.1.2", iso: "A.5.34" },
  { id: "llmOutputHandling", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
  { id: "llmUsageLimit", stage: "design", nist: "PW.1.1", iso: "A.8.27" },
  { id: "oauthSignIn", stage: "design", nist: "PW.1.3", iso: "A.8.26" },
  { id: "gatewayWebhook", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
  { id: "cookieConsent", stage: "analysis", nist: "PO.1.2", iso: "A.5.34" },
  { id: "notificationOptIn", stage: "analysis", nist: "PO.1.2", iso: "A.5.34" },
  { id: "offlineCache", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
  { id: "formAbuse", stage: "development", nist: "PW.5.1", iso: "A.8.28" },
];

/** Modern features offered for every type but custom; dictionary keys wizard.features.common.<id without "common.">. */
export const COMMON_FEATURES: readonly FeatureDef[] = [
  { id: "common.signIn", core: false, external: true, checks: ["oauthSignIn"] },
  { id: "common.darkMode", core: false },
  { id: "common.multilingual", core: false },
  { id: "common.pwa", core: false, checks: ["offlineCache"] },
  { id: "common.notifications", core: false, external: true, checks: ["notificationOptIn"], notFor: ["saas", "community"] },
  { id: "common.whatsapp", core: false, external: true },
  { id: "common.map", core: false, external: true, notFor: ["restaurant", "clinic"] },
  { id: "common.qrisPayment", core: false, external: true, checks: ["gatewayWebhook"], notFor: ["marketplace", "ecommerce", "hotel", "nonprofit", "event"] },
  { id: "common.privacyAnalytics", core: false, external: true, checks: ["cookieConsent"] },
  { id: "common.accessibility", core: false },
  { id: "common.seoSharing", core: false },
  { id: "common.contactForm", core: false, checks: ["formAbuse"], notFor: ["company", "portfolio"] },
  { id: "common.aiChatbot", core: false, ai: true, checks: ["promptInjection", "llmDataLeak", "llmUsageLimit"], notFor: ["clinic"] },
  { id: "common.aiSemanticSearch", core: false, ai: true, checks: ["llmDataLeak"] },
  { id: "common.aiTranslation", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"] },
  { id: "common.aiAltText", core: false, ai: true, checks: ["llmOutputHandling"] },
  { id: "common.aiSummary", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"], notFor: ["community"] },
  { id: "common.aiModeration", core: false, ai: true, checks: ["promptInjection"] },
];

export const SITE_FEATURES: Record<CategoryId, readonly FeatureDef[]> = {
  marketplace: [
    { id: "multiSeller", core: true },
    { id: "payments", core: true, external: true, checks: ["paymentWebhook"] },
    { id: "reviews", core: true, checks: ["reviewXss"] },
    { id: "productSearch", core: false },
    { id: "sellerDashboard", core: false, checks: ["orderAccess"] },
    { id: "orderTracking", core: false, checks: ["orderAccess"] },
    { id: "vouchers", core: false },
    { id: "aiRecommendations", core: false, ai: true, checks: ["llmDataLeak"] },
    { id: "aiListingWriter", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"] },
    { id: "aiFraudFlags", core: false, ai: true, checks: ["llmDataLeak", "orderAccess"] },
  ],
  ecommerce: [
    { id: "catalogSearch", core: true },
    { id: "cart", core: true, checks: ["clientPrice"] },
    { id: "checkout", core: true, external: true, checks: ["checkoutCsrf", "clientPrice"] },
    { id: "orders", core: true, checks: ["buyerData"] },
    { id: "customerAccount", core: false, checks: ["buyerData"] },
    { id: "productAdmin", core: false },
    { id: "shipping", core: false, external: true },
    { id: "promoCodes", core: false, checks: ["clientPrice"] },
    { id: "aiRecommendations", core: false, ai: true, checks: ["llmDataLeak"] },
    { id: "aiShoppingAssistant", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling", "clientPrice"] },
    { id: "aiReviewSummary", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"] },
    { id: "aiProductDescriptions", core: false, ai: true, checks: ["llmOutputHandling"] },
  ],
  lms: [
    { id: "courses", core: true },
    { id: "video", core: true, checks: ["paidContent"] },
    { id: "quizzes", core: true, checks: ["quizIntegrity"] },
    { id: "enrollment", core: false, external: true, checks: ["paidContent"] },
    { id: "progress", core: false },
    { id: "assignments", core: false, checks: ["fileUpload"] },
    { id: "certificates", core: false },
    { id: "aiTutor", core: false, ai: true, checks: ["promptInjection", "paidContent", "llmUsageLimit"] },
    { id: "aiQuizBuilder", core: false, ai: true, checks: ["llmOutputHandling"] },
    { id: "aiEssayFeedback", core: false, ai: true, checks: ["promptInjection", "llmDataLeak"] },
  ],
  saas: [
    { id: "tenants", core: true, checks: ["tenantIsolation"] },
    { id: "roles", core: true, checks: ["roleAccess"] },
    { id: "billing", core: true, external: true, checks: ["secretsInCode"] },
    { id: "analytics", core: false, checks: ["tenantIsolation"] },
    { id: "teamInvites", core: false, external: true, checks: ["roleAccess"] },
    { id: "auditLog", core: false },
    { id: "notifications", core: false, external: true },
    { id: "aiCopilot", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling", "tenantIsolation"] },
    { id: "aiQuestionReports", core: false, ai: true, checks: ["llmOutputHandling", "tenantIsolation"] },
    { id: "aiAnomalyAlerts", core: false, ai: true, checks: ["llmDataLeak", "tenantIsolation"] },
  ],
  clinic: [
    { id: "schedule", core: true },
    { id: "appointments", core: true, checks: ["formRateLimit"] },
    { id: "records", core: true, checks: ["healthData", "recordAuth"] },
    { id: "services", core: false },
    { id: "locationContact", core: false, external: true },
    { id: "adminDashboard", core: false, checks: ["recordAuth"] },
    { id: "reminders", core: false, external: true, checks: ["healthData"] },
    { id: "aiBookingAssistant", core: false, ai: true, checks: ["promptInjection", "healthData", "llmUsageLimit"] },
    { id: "aiNoticeWriter", core: false, ai: true, checks: ["llmOutputHandling"] },
    { id: "queueStatus", core: false },
  ],
  company: [
    { id: "profile", core: true },
    { id: "services", core: true },
    { id: "contactForm", core: true, checks: ["contactSpam"] },
    { id: "portfolio", core: false },
    { id: "team", core: false },
    { id: "testimonials", core: false },
    { id: "blog", core: false },
    { id: "aiLeadSorting", core: false, ai: true, checks: ["promptInjection", "llmDataLeak"] },
    { id: "aiReplyDrafts", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"] },
    { id: "aiPageCopy", core: false, ai: true, checks: ["llmOutputHandling"] },
  ],
  news: [
    { id: "articles", core: true, checks: ["contentXss"] },
    { id: "editorRoles", core: true, checks: ["editorRole"] },
    { id: "media", core: true, checks: ["imageUpload"] },
    { id: "search", core: false },
    { id: "popular", core: false },
    { id: "comments", core: false, checks: ["contentXss"] },
    { id: "newsletter", core: false, external: true },
    { id: "aiPersonalFeed", core: false, ai: true, checks: ["llmDataLeak"] },
    { id: "aiAutoTags", core: false, ai: true, checks: ["llmOutputHandling"] },
    { id: "aiReadAloud", core: false, ai: true, checks: ["llmUsageLimit"] },
  ],
  api: [
    { id: "endpoints", core: true, checks: ["inputValidation"] },
    { id: "apiKeys", core: true, checks: ["tokenAuth"] },
    { id: "rateLimits", core: true, checks: ["rateLimit"] },
    { id: "codeExamples", core: false },
    { id: "errorCodes", core: false },
    { id: "tryIt", core: false, checks: ["tokenAuth"] },
    { id: "changelog", core: false },
    { id: "aiEmbeddings", core: false, ai: true, checks: ["llmDataLeak", "tokenAuth"] },
    { id: "aiLlmGateway", core: false, ai: true, checks: ["promptInjection", "llmUsageLimit", "rateLimit"] },
    { id: "aiExtraction", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"] },
  ],
  portfolio: [
    { id: "projects", core: true },
    { id: "about", core: true, checks: ["personalData"] },
    { id: "contactForm", core: true, checks: ["contactSpam"] },
    { id: "caseStudies", core: false, checks: ["embedSafety"] },
    { id: "resume", core: false, checks: ["personalData"] },
    { id: "testimonials", core: false },
    { id: "socialLinks", core: false },
    { id: "aiBioWriter", core: false, ai: true, checks: ["llmOutputHandling"] },
    { id: "aiProjectWriter", core: false, ai: true, checks: ["llmOutputHandling"] },
    { id: "aiInquirySorting", core: false, ai: true, checks: ["promptInjection", "llmDataLeak"] },
  ],
  blog: [
    { id: "posts", core: true, checks: ["authorLogin"] },
    { id: "tags", core: true },
    { id: "comments", core: true, checks: ["commentXss"] },
    { id: "postImages", core: false, checks: ["imageUpload"] },
    { id: "authorPage", core: false },
    { id: "search", core: false },
    { id: "rssFeed", core: false },
    { id: "newsletter", core: false, external: true },
    { id: "aiTitleTags", core: false, ai: true, checks: ["llmOutputHandling"] },
    { id: "aiWritingHelp", core: false, ai: true, checks: ["llmOutputHandling"] },
    { id: "aiRelatedPosts", core: false, ai: true, checks: ["llmDataLeak"] },
  ],
  restaurant: [
    { id: "menu", core: true, checks: ["menuAdmin"] },
    { id: "reservations", core: true, checks: ["reservationSpam", "guestData"] },
    { id: "locationHours", core: true, external: true },
    { id: "onlineOrder", core: false, external: true, checks: ["guestData"] },
    { id: "gallery", core: false },
    { id: "reviews", core: false },
    { id: "promos", core: false, checks: ["menuAdmin"] },
    { id: "aiMenuPicks", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"] },
    { id: "aiReservationAssistant", core: false, ai: true, checks: ["promptInjection", "guestData", "llmUsageLimit"] },
    { id: "aiMenuWriter", core: false, ai: true, checks: ["llmOutputHandling"] },
  ],
  hotel: [
    { id: "rooms", core: true },
    { id: "availability", core: true, checks: ["doubleBooking"] },
    { id: "booking", core: true, external: true, checks: ["doubleBooking", "bookingAccess"] },
    { id: "guestAccount", core: false, checks: ["bookingAccess"] },
    { id: "onlineCheckIn", core: false, checks: ["guestIdData"] },
    { id: "payments", core: false, external: true },
    { id: "facilities", core: false },
    { id: "reviews", core: false },
    { id: "aiBookingAssistant", core: false, ai: true, checks: ["promptInjection", "bookingAccess", "llmUsageLimit"] },
    { id: "aiRoomMatch", core: false, ai: true, checks: ["llmDataLeak"] },
    { id: "aiReviewSummary", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"] },
  ],
  event: [
    { id: "eventList", core: true },
    { id: "ticketing", core: true, external: true, checks: ["quotaRace"] },
    { id: "schedule", core: true },
    { id: "registration", core: false, external: true, checks: ["attendeeData"] },
    { id: "qrCheckIn", core: false, checks: ["ticketForgery"] },
    { id: "speakers", core: false },
    { id: "reminders", core: false, external: true, checks: ["attendeeData"] },
    { id: "aiEventPicks", core: false, ai: true, checks: ["llmDataLeak"] },
    { id: "aiPersonalAgenda", core: false, ai: true, checks: ["llmDataLeak"] },
    { id: "aiEventCopy", core: false, ai: true, checks: ["llmOutputHandling"] },
  ],
  nonprofit: [
    { id: "programs", core: true },
    { id: "donations", core: true, external: true, checks: ["donationAmount", "supporterData"] },
    { id: "transparency", core: true, checks: ["reportAccess"] },
    { id: "campaigns", core: false, checks: ["donationAmount"] },
    { id: "volunteers", core: false, checks: ["supporterData"] },
    { id: "donorWall", core: false, checks: ["supporterData"] },
    { id: "newsletter", core: false, external: true },
    { id: "aiImpactSummary", core: false, ai: true, checks: ["llmOutputHandling", "reportAccess"] },
    { id: "aiDonorThanks", core: false, ai: true, checks: ["llmDataLeak", "supporterData"] },
    { id: "aiCampaignCopy", core: false, ai: true, checks: ["llmOutputHandling"] },
  ],
  community: [
    { id: "forum", core: true, checks: ["postXss"] },
    { id: "profiles", core: true, checks: ["memberData"] },
    { id: "moderation", core: true, checks: ["moderatorRole"] },
    { id: "reactions", core: false },
    { id: "search", core: false },
    { id: "notifications", core: false },
    { id: "directMessages", core: false, checks: ["memberData"] },
    { id: "aiThreadSummary", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"] },
    { id: "aiDuplicateTopics", core: false, ai: true, checks: ["llmDataLeak"] },
    { id: "aiTopicTags", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"] },
  ],
  jobs: [
    { id: "jobList", core: true },
    { id: "jobSearch", core: true },
    { id: "applications", core: true, checks: ["cvAccess", "applicantData"] },
    { id: "cvUpload", core: false, checks: ["cvFile"] },
    { id: "employerDashboard", core: false, checks: ["cvAccess"] },
    { id: "jobAlerts", core: false, external: true },
    { id: "companyProfiles", core: false },
    { id: "aiCandidateMatch", core: false, ai: true, checks: ["llmDataLeak", "cvAccess"] },
    { id: "aiCvSummary", core: false, ai: true, checks: ["promptInjection", "cvAccess"] },
    { id: "aiJobWriter", core: false, ai: true, checks: ["llmOutputHandling"] },
  ],
  school: [
    { id: "schoolProfile", core: true },
    { id: "admissions", core: true, checks: ["studentData", "committeeAccess"] },
    { id: "announcements", core: true },
    { id: "admissionDocs", core: false, checks: ["docUpload", "studentData"] },
    { id: "teachers", core: false },
    { id: "calendar", core: false },
    { id: "gallery", core: false },
    { id: "aiAdmissionsHelper", core: false, ai: true, checks: ["promptInjection", "studentData", "llmUsageLimit"] },
    { id: "aiStudyHelper", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"] },
    { id: "aiAnnouncementWriter", core: false, ai: true, checks: ["llmOutputHandling"] },
  ],
  docs: [
    { id: "articles", core: true, checks: ["markdownXss"] },
    { id: "docSearch", core: true, checks: ["searchLeak"] },
    { id: "navigation", core: true },
    { id: "privateSpaces", core: false, checks: ["privateDocs"] },
    { id: "versions", core: false },
    { id: "codeBlocks", core: false },
    { id: "feedback", core: false },
    { id: "aiWritingHelp", core: false, ai: true, checks: ["llmOutputHandling"] },
    { id: "aiFeedbackInsights", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"] },
    { id: "aiCodeExplain", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"] },
  ],
};

/** The type's own features followed by the shared ones it does not already have. */
export function featuresFor(category: CategoryId): FeatureDef[] {
  return [...SITE_FEATURES[category], ...COMMON_FEATURES.filter((f) => !f.notFor?.includes(category))];
}

export function featureIdsFor(category: CategoryId): Set<string> {
  return new Set(featuresFor(category).map((f) => f.id));
}

/** The largest selection any type allows; the create-project API caps `features` at this. */
export const MAX_FEATURES = Math.max(...(Object.keys(SITE_FEATURES) as CategoryId[]).map((c) => featuresFor(c).length));
