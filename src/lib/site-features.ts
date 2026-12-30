/**
 * Features a user can pick per site type. Ids are dictionary keys
 * (wizard.features.<category>.<id>.name|desc); the category card's three
 * headline features keep their ids and are core. `checks` name SecurityCheck
 * ids of the same category in site-categories.ts or of COMMON_CHECKS.
 * Saved projects store these ids: never rename or remove one.
 */
import type { CategoryId, SecurityCheck } from "./site-categories";

/**
 * Kinds of data a feature handles (labels: wizard-help dataTags), judged by its description, its checks and what it
 * has to store, never by its example sentence:
 * - account, contact, payment, health, identity, location: the feature stores, processes or sends that data about a
 *   person (visitor, customer, patient, applicant, seller, staff). Public information about the business, a job, a
 *   shop or an event does not count.
 * - files: it accepts uploads from visitors or staff. content: it stores or publishes text, images or records made in
 *   the site. usage: it keeps or evaluates what a person did.
 * - none: nothing of the above; it stands alone.
 */
export const DATA_TAGS = ["account", "contact", "payment", "health", "identity", "files", "location", "content", "usage", "academic", "employment", "none"] as const;
export type DataTag = (typeof DATA_TAGS)[number];

/** `ai`: needs the site owner's AI key; `external`: needs the owner's own account with another provider. */
export type FeatureDef = {
  id: string;
  core: boolean;
  checks?: string[];
  ai?: true;
  external?: true;
  data: readonly DataTag[];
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

/** The four LLM checks above; on an AI feature they are the safeguards FUSE asks the AI to build. */
export const LLM_CHECKS: readonly string[] = ["promptInjection", "llmDataLeak", "llmOutputHandling", "llmUsageLimit"];

/** Modern features offered for every type but custom; dictionary keys wizard.features.common.<id without "common.">. */
export const COMMON_FEATURES: readonly FeatureDef[] = [
  { id: "common.signIn", core: false, external: true, checks: ["oauthSignIn"], data: ["account"] },
  { id: "common.darkMode", core: false, data: ["none"] },
  { id: "common.multilingual", core: false, data: ["content"] },
  { id: "common.pwa", core: false, checks: ["offlineCache"], data: ["usage"] },
  { id: "common.notifications", core: false, external: true, checks: ["notificationOptIn"], data: ["contact"], notFor: ["saas", "community"] },
  { id: "common.whatsapp", core: false, external: true, data: ["none"] },
  { id: "common.map", core: false, external: true, data: ["content"], notFor: ["restaurant", "clinic"] },
  { id: "common.qrisPayment", core: false, external: true, checks: ["gatewayWebhook"], data: ["payment"], notFor: ["marketplace", "ecommerce", "hotel", "nonprofit", "event"] },
  { id: "common.privacyAnalytics", core: false, external: true, checks: ["cookieConsent"], data: ["usage"] },
  { id: "common.accessibility", core: false, data: ["none"] },
  { id: "common.seoSharing", core: false, data: ["content"] },
  { id: "common.contactForm", core: false, checks: ["formAbuse"], data: ["contact"], notFor: ["company", "portfolio"] },
  { id: "common.aiChatbot", core: false, ai: true, checks: ["promptInjection", "llmDataLeak", "llmUsageLimit"], data: ["content", "usage"], notFor: ["clinic"] },
  { id: "common.aiSemanticSearch", core: false, ai: true, checks: ["llmDataLeak"], data: ["content"] },
  { id: "common.aiTranslation", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"], data: ["content"] },
  { id: "common.aiAltText", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
  { id: "common.aiSummary", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"], data: ["content"], notFor: ["community"] },
  { id: "common.aiModeration", core: false, ai: true, checks: ["promptInjection"], data: ["content"] },
];

export const SITE_FEATURES: Record<CategoryId, readonly FeatureDef[]> = {
  marketplace: [
    { id: "multiSeller", core: true, data: ["account", "content"] },
    { id: "payments", core: true, external: true, checks: ["paymentWebhook"], data: ["payment"] },
    { id: "reviews", core: true, checks: ["reviewXss"], data: ["content", "account"] },
    { id: "productSearch", core: false, data: ["none"] },
    { id: "sellerDashboard", core: false, checks: ["orderAccess"], data: ["payment", "contact", "location", "account"] },
    { id: "orderTracking", core: false, checks: ["orderAccess"], data: ["payment", "location", "account"] },
    { id: "vouchers", core: false, data: ["content"] },
    { id: "aiRecommendations", core: false, ai: true, checks: ["llmDataLeak"], data: ["usage"] },
    { id: "aiListingWriter", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"], data: ["content"] },
    { id: "aiFraudFlags", core: false, ai: true, checks: ["llmDataLeak", "orderAccess"], data: ["payment", "account", "usage", "location"] },
  ],
  ecommerce: [
    { id: "catalogSearch", core: true, data: ["none"] },
    { id: "cart", core: true, checks: ["clientPrice"], data: ["usage"] },
    { id: "checkout", core: true, external: true, checks: ["checkoutCsrf", "clientPrice"], data: ["payment", "contact", "location"] },
    { id: "orders", core: true, checks: ["buyerData"], data: ["payment", "account", "location"] },
    { id: "customerAccount", core: false, checks: ["buyerData"], data: ["account", "contact", "location"] },
    { id: "productAdmin", core: false, data: ["content"] },
    { id: "shipping", core: false, external: true, data: ["location", "contact"] },
    { id: "promoCodes", core: false, checks: ["clientPrice"], data: ["content"] },
    { id: "aiRecommendations", core: false, ai: true, checks: ["llmDataLeak"], data: ["usage"] },
    { id: "aiShoppingAssistant", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling", "clientPrice"], data: ["usage"] },
    { id: "aiReviewSummary", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"], data: ["content"] },
    { id: "aiProductDescriptions", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
  ],
  lms: [
    { id: "courses", core: true, data: ["content"] },
    { id: "video", core: true, external: true, checks: ["paidContent"], data: ["content", "usage"] },
    { id: "quizzes", core: true, checks: ["quizIntegrity"], data: ["account", "usage"] },
    { id: "enrollment", core: false, external: true, checks: ["paidContent"], data: ["account", "payment"] },
    { id: "progress", core: false, data: ["account", "usage"] },
    { id: "assignments", core: false, checks: ["fileUpload"], data: ["files", "account"] },
    { id: "certificates", core: false, data: ["account", "contact"] },
    { id: "aiTutor", core: false, ai: true, checks: ["promptInjection", "paidContent", "llmUsageLimit"], data: ["content", "usage"] },
    { id: "aiQuizBuilder", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
    { id: "aiEssayFeedback", core: false, ai: true, checks: ["promptInjection", "llmDataLeak"], data: ["content", "account", "usage"] },
  ],
  saas: [
    { id: "tenants", core: true, checks: ["tenantIsolation"], data: ["account", "content"] },
    { id: "roles", core: true, checks: ["roleAccess"], data: ["account"] },
    { id: "billing", core: true, external: true, checks: ["secretsInCode"], data: ["payment", "contact"] },
    { id: "analytics", core: false, checks: ["tenantIsolation"], data: ["content"] },
    { id: "teamInvites", core: false, external: true, checks: ["roleAccess"], data: ["account", "contact"] },
    { id: "auditLog", core: false, data: ["account", "usage"] },
    { id: "notifications", core: false, external: true, data: ["contact"] },
    { id: "aiCopilot", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling", "tenantIsolation"], data: ["content", "usage"] },
    { id: "aiQuestionReports", core: false, ai: true, checks: ["llmOutputHandling", "tenantIsolation"], data: ["content"] },
    { id: "aiAnomalyAlerts", core: false, ai: true, checks: ["llmDataLeak", "tenantIsolation"], data: ["content"] },
  ],
  clinic: [
    { id: "schedule", core: true, data: ["content"] },
    { id: "appointments", core: true, checks: ["formRateLimit", "healthData"], data: ["health", "contact"] },
    { id: "records", core: true, checks: ["healthData", "recordAuth"], data: ["health", "account"] },
    { id: "services", core: false, data: ["content"] },
    { id: "locationContact", core: false, external: true, data: ["content"] },
    { id: "adminDashboard", core: false, checks: ["recordAuth"], data: ["health", "contact"] },
    { id: "reminders", core: false, external: true, checks: ["healthData"], data: ["health", "contact"] },
    { id: "aiBookingAssistant", core: false, ai: true, checks: ["promptInjection", "healthData", "llmUsageLimit"], data: ["health", "contact"] },
    { id: "aiNoticeWriter", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
    { id: "queueStatus", core: false, checks: ["healthData"], data: ["health"] },
  ],
  company: [
    { id: "profile", core: true, data: ["content"] },
    { id: "services", core: true, data: ["content"] },
    { id: "contactForm", core: true, checks: ["contactSpam"], data: ["contact"] },
    { id: "portfolio", core: false, data: ["content"] },
    { id: "team", core: false, data: ["content"] },
    { id: "testimonials", core: false, data: ["content"] },
    { id: "blog", core: false, data: ["content"] },
    { id: "aiLeadSorting", core: false, ai: true, checks: ["promptInjection", "llmDataLeak"], data: ["contact"] },
    { id: "aiReplyDrafts", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"], data: ["contact", "content"] },
    { id: "aiPageCopy", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
  ],
  news: [
    { id: "articles", core: true, checks: ["contentXss"], data: ["content"] },
    { id: "editorRoles", core: true, checks: ["editorRole"], data: ["account"] },
    { id: "media", core: true, checks: ["imageUpload"], data: ["files", "content"] },
    { id: "search", core: false, data: ["none"] },
    { id: "popular", core: false, data: ["usage"] },
    { id: "comments", core: false, checks: ["contentXss"], data: ["content", "account"] },
    { id: "newsletter", core: false, external: true, data: ["contact"] },
    { id: "aiPersonalFeed", core: false, ai: true, checks: ["llmDataLeak"], data: ["usage"] },
    { id: "aiAutoTags", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
    { id: "aiReadAloud", core: false, ai: true, checks: ["llmUsageLimit"], data: ["content"] },
  ],
  api: [
    { id: "endpoints", core: true, checks: ["inputValidation"], data: ["content"] },
    { id: "apiKeys", core: true, checks: ["tokenAuth"], data: ["account"] },
    { id: "rateLimits", core: true, checks: ["rateLimit"], data: ["usage"] },
    { id: "codeExamples", core: false, data: ["content"] },
    { id: "errorCodes", core: false, data: ["content"] },
    { id: "tryIt", core: false, checks: ["tokenAuth"], data: ["account"] },
    { id: "changelog", core: false, data: ["content"] },
    { id: "aiEmbeddings", core: false, ai: true, checks: ["llmDataLeak", "tokenAuth"], data: ["content"] },
    { id: "aiLlmGateway", core: false, ai: true, checks: ["promptInjection", "llmUsageLimit", "rateLimit"], data: ["content", "usage"] },
    { id: "aiExtraction", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"], data: ["content", "contact"] },
  ],
  portfolio: [
    { id: "projects", core: true, data: ["content"] },
    { id: "about", core: true, checks: ["personalData"], data: ["contact"] },
    { id: "contactForm", core: true, checks: ["contactSpam"], data: ["contact"] },
    { id: "caseStudies", core: false, checks: ["embedSafety"], data: ["content"] },
    { id: "resume", core: false, checks: ["personalData"], data: ["files", "contact"] },
    { id: "testimonials", core: false, data: ["content"] },
    { id: "socialLinks", core: false, data: ["content"] },
    { id: "aiBioWriter", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
    { id: "aiProjectWriter", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
    { id: "aiInquirySorting", core: false, ai: true, checks: ["promptInjection", "llmDataLeak"], data: ["contact"] },
  ],
  blog: [
    { id: "posts", core: true, checks: ["authorLogin"], data: ["content", "account"] },
    { id: "tags", core: true, data: ["content"] },
    { id: "comments", core: true, checks: ["commentXss"], data: ["content", "contact"] },
    { id: "postImages", core: false, checks: ["imageUpload"], data: ["files"] },
    { id: "authorPage", core: false, data: ["content"] },
    { id: "search", core: false, data: ["none"] },
    { id: "rssFeed", core: false, data: ["content"] },
    { id: "newsletter", core: false, external: true, data: ["contact"] },
    { id: "aiTitleTags", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
    { id: "aiWritingHelp", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
    { id: "aiRelatedPosts", core: false, ai: true, checks: ["llmDataLeak"], data: ["content"] },
  ],
  restaurant: [
    { id: "menu", core: true, checks: ["menuAdmin"], data: ["content"] },
    { id: "reservations", core: true, checks: ["reservationSpam", "guestData"], data: ["contact"] },
    { id: "locationHours", core: true, external: true, data: ["content"] },
    { id: "onlineOrder", core: false, external: true, checks: ["guestData"], data: ["contact", "location", "payment"] },
    { id: "gallery", core: false, data: ["content"] },
    { id: "reviews", core: false, data: ["content"] },
    { id: "promos", core: false, checks: ["menuAdmin"], data: ["content"] },
    { id: "aiMenuPicks", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"], data: ["content"] },
    { id: "aiReservationAssistant", core: false, ai: true, checks: ["promptInjection", "guestData", "llmUsageLimit"], data: ["contact"] },
    { id: "aiMenuWriter", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
  ],
  hotel: [
    { id: "rooms", core: true, data: ["content"] },
    { id: "availability", core: true, checks: ["doubleBooking"], data: ["content"] },
    { id: "booking", core: true, external: true, checks: ["doubleBooking", "bookingAccess"], data: ["contact"] },
    { id: "guestAccount", core: false, checks: ["bookingAccess"], data: ["account", "contact"] },
    { id: "onlineCheckIn", core: false, checks: ["guestIdData"], data: ["identity", "files", "contact"] },
    { id: "payments", core: false, external: true, data: ["payment"] },
    { id: "facilities", core: false, data: ["content"] },
    { id: "reviews", core: false, data: ["content"] },
    { id: "aiBookingAssistant", core: false, ai: true, checks: ["promptInjection", "bookingAccess", "llmUsageLimit"], data: ["contact"] },
    { id: "aiRoomMatch", core: false, ai: true, checks: ["llmDataLeak"], data: ["usage"] },
    { id: "aiReviewSummary", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"], data: ["content"] },
  ],
  event: [
    { id: "eventList", core: true, data: ["content"] },
    { id: "ticketing", core: true, external: true, checks: ["quotaRace"], data: ["payment", "contact"] },
    { id: "schedule", core: true, data: ["content"] },
    { id: "registration", core: false, external: true, checks: ["attendeeData"], data: ["contact"] },
    { id: "qrCheckIn", core: false, checks: ["ticketForgery"], data: ["contact"] },
    { id: "speakers", core: false, data: ["content"] },
    { id: "reminders", core: false, external: true, checks: ["attendeeData"], data: ["contact"] },
    { id: "aiEventPicks", core: false, ai: true, checks: ["llmDataLeak"], data: ["usage"] },
    { id: "aiPersonalAgenda", core: false, ai: true, checks: ["llmDataLeak"], data: ["usage"] },
    { id: "aiEventCopy", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
  ],
  nonprofit: [
    { id: "programs", core: true, data: ["content"] },
    { id: "donations", core: true, external: true, checks: ["donationAmount", "supporterData"], data: ["payment", "contact"] },
    { id: "transparency", core: true, checks: ["reportAccess"], data: ["content"] },
    { id: "campaigns", core: false, checks: ["donationAmount"], data: ["payment", "content"] },
    { id: "volunteers", core: false, checks: ["supporterData"], data: ["contact"] },
    { id: "donorWall", core: false, checks: ["supporterData"], data: ["contact"] },
    { id: "newsletter", core: false, external: true, data: ["contact"] },
    { id: "aiImpactSummary", core: false, ai: true, checks: ["llmOutputHandling", "reportAccess"], data: ["content"] },
    { id: "aiDonorThanks", core: false, ai: true, checks: ["llmDataLeak", "supporterData"], data: ["contact", "payment"] },
    { id: "aiCampaignCopy", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
  ],
  community: [
    { id: "forum", core: true, checks: ["postXss"], data: ["content", "account"] },
    { id: "profiles", core: true, checks: ["memberData"], data: ["account"] },
    { id: "moderation", core: true, checks: ["moderatorRole"], data: ["content", "account"] },
    { id: "reactions", core: false, data: ["usage"] },
    { id: "search", core: false, data: ["none"] },
    { id: "notifications", core: false, data: ["account"] },
    { id: "directMessages", core: false, checks: ["memberData"], data: ["content", "account"] },
    { id: "aiThreadSummary", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"], data: ["content"] },
    { id: "aiDuplicateTopics", core: false, ai: true, checks: ["llmDataLeak"], data: ["content"] },
    { id: "aiTopicTags", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"], data: ["content"] },
  ],
  jobs: [
    { id: "jobList", core: true, data: ["content"] },
    { id: "jobSearch", core: true, data: ["none"] },
    { id: "applications", core: true, checks: ["cvAccess", "applicantData"], data: ["contact", "account", "files"] },
    { id: "cvUpload", core: false, checks: ["cvFile"], data: ["files", "contact"] },
    { id: "employerDashboard", core: false, checks: ["cvAccess"], data: ["contact", "files"] },
    { id: "jobAlerts", core: false, external: true, data: ["contact"] },
    { id: "companyProfiles", core: false, data: ["content"] },
    { id: "aiCandidateMatch", core: false, ai: true, checks: ["llmDataLeak", "cvAccess"], data: ["contact", "files"] },
    { id: "aiCvSummary", core: false, ai: true, checks: ["promptInjection", "cvAccess"], data: ["files", "contact"] },
    { id: "aiJobWriter", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
  ],
  school: [
    { id: "schoolProfile", core: true, data: ["content"] },
    { id: "admissions", core: true, checks: ["studentData", "committeeAccess"], data: ["contact", "identity"] },
    { id: "announcements", core: true, data: ["content"] },
    { id: "admissionDocs", core: false, checks: ["docUpload", "studentData"], data: ["files", "identity", "contact"] },
    { id: "teachers", core: false, data: ["content"] },
    { id: "calendar", core: false, data: ["content"] },
    { id: "gallery", core: false, data: ["content"] },
    { id: "aiAdmissionsHelper", core: false, ai: true, checks: ["promptInjection", "studentData", "llmUsageLimit"], data: ["contact", "identity"] },
    { id: "aiStudyHelper", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"], data: ["content"] },
    { id: "aiAnnouncementWriter", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
  ],
  docs: [
    { id: "articles", core: true, checks: ["markdownXss"], data: ["content"] },
    { id: "docSearch", core: true, checks: ["searchLeak"], data: ["none"] },
    { id: "navigation", core: true, data: ["none"] },
    { id: "privateSpaces", core: false, checks: ["privateDocs"], data: ["account", "content"] },
    { id: "versions", core: false, data: ["content"] },
    { id: "codeBlocks", core: false, data: ["none"] },
    { id: "feedback", core: false, data: ["usage"] },
    { id: "aiWritingHelp", core: false, ai: true, checks: ["llmOutputHandling"], data: ["content"] },
    { id: "aiFeedbackInsights", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"], data: ["usage"] },
    { id: "aiCodeExplain", core: false, ai: true, checks: ["promptInjection", "llmOutputHandling"], data: ["content"] },
  ],
};

/** The type's own features followed by the shared ones it does not already have. */
export function featuresFor(category: CategoryId): FeatureDef[] {
  return [...SITE_FEATURES[category], ...COMMON_FEATURES.filter((f) => !f.notFor?.includes(category))];
}

/** Whether any site type has the feature. */
export function isFeature(id: string): boolean {
  return [...COMMON_FEATURES, ...Object.values(SITE_FEATURES).flat()].some((f) => f.id === id);
}

export function featureIdsFor(category: CategoryId): Set<string> {
  return new Set(featuresFor(category).map((f) => f.id));
}

/** The largest selection any type allows; the create-project API caps `features` at this. */
export const MAX_FEATURES = Math.max(...(Object.keys(SITE_FEATURES) as CategoryId[]).map((c) => featuresFor(c).length));
