import { z } from "zod";
import type { Dictionary } from "@/lib/i18n";
import { SITE_CATEGORIES, categoryForTemplate, type CategoryId } from "./site-categories";
import { COMMON_FEATURES, DATA_TAGS, SITE_FEATURES, type DataTag, type FeatureDef } from "./site-features";
import { defaultNeeds, type IntegrationId } from "./project-needs";
import { safeFreeText } from "./sanitize";

export const SECURITY_LEVELS = ["basic", "standard", "strict"] as const;
export type SecurityLevel = (typeof SECURITY_LEVELS)[number];
export const AUTH_IDS = ["none", "emailPassword", "magicLink", "social", "passkey", "otp", "sso", "mfa"] as const;
export type AuthId = (typeof AUTH_IDS)[number];
export const REGULATION_IDS = ["pdp", "gdpr", "pci", "health", "minors", "consumer", "pse"] as const;
export type RegulationId = (typeof REGULATION_IDS)[number];
export const OPS_IDS = ["auditLog", "backup", "recoveryTest", "rateLimit", "monitoring", "updates", "incidentResponse"] as const;
export type OpsId = (typeof OPS_IDS)[number];
export const RETENTION_IDS = ["30d", "6m", "1y", "3y", "5y", "untilDeleted"] as const;
export type RetentionId = (typeof RETENTION_IDS)[number];
export type SecurityDataTag = Exclude<DataTag, "none">;
export const SECURITY_DATA_TAGS = DATA_TAGS.filter((d): d is SecurityDataTag => d !== "none");

export const CONTROL_GROUPS = [
  "auth",
  "access",
  "privacy",
  "payment",
  "health",
  "minors",
  "files",
  "ugc",
  "forms",
  "api",
  "ai",
  "baseline",
] as const;
export type ControlGroup = (typeof CONTROL_GROUPS)[number];

export interface ControlTrigger {
  data?: readonly SecurityDataTag[];
  features?: readonly string[];
  checks?: readonly string[];
  categories?: readonly CategoryId[];
  roles?: readonly string[];
  integrations?: readonly IntegrationId[];
  regulations?: readonly RegulationId[];
  auth?: readonly AuthId[];
}

export interface SecurityControlDef {
  id: string;
  group: ControlGroup;
  triggers: ControlTrigger;
  level: SecurityLevel;
  nist: string;
  iso: string;
  ref?: string;
}

const c = (
  id: string,
  group: ControlGroup,
  level: SecurityLevel,
  nist: string,
  iso: string,
  triggers: ControlTrigger = {},
  ref?: string,
): SecurityControlDef => ({ id, group, level, nist, iso, triggers, ...(ref ? { ref } : {}) });

const OFFICE_ROLES = ["admin", "staff", "manager", "finance", "support"];
const ACCOUNT_ROLES = ["admin", "staff", "member", "manager", "finance", "support", "courier", "student", "parent", "employer", "organizer"];

export const SECURITY_CONTROLS: readonly SecurityControlDef[] = [
  c("auth.passwordHash", "auth", "basic", "PW.5.1", "A.8.5", { auth: ["emailPassword"], data: ["account"], features: ["common.signIn"], roles: ACCOUNT_ROLES, categories: ["saas", "community", "blog", "lms", "school", "clinic"] }),
  c("auth.rateLimitLogin", "auth", "basic", "PW.5.1", "A.8.5", { auth: ["emailPassword", "otp", "magicLink", "passkey"], data: ["account"], features: ["common.signIn"], roles: ACCOUNT_ROLES, categories: ["saas", "community", "blog", "lms", "school", "clinic"] }),
  c("auth.secureSession", "auth", "basic", "PW.1.2", "A.8.5", { auth: ["emailPassword", "social", "otp", "magicLink", "passkey", "sso"], data: ["account"], features: ["common.signIn"], roles: ACCOUNT_ROLES, categories: ["saas", "community", "blog", "lms", "school", "clinic"] }),
  c("auth.passwordReset", "auth", "basic", "PW.5.1", "A.8.5", { auth: ["emailPassword"], data: ["account"], features: ["common.signIn"], roles: ACCOUNT_ROLES, categories: ["saas", "community", "blog", "lms", "school", "clinic"] }),
  c("auth.emailVerify", "auth", "standard", "PW.5.1", "A.8.5", { auth: ["emailPassword"], data: ["account"], features: ["common.signIn"], roles: ACCOUNT_ROLES }),
  c("auth.mfaAdmin", "auth", "standard", "PW.1.2", "A.8.5", { auth: ["mfa"], roles: OFFICE_ROLES, regulations: ["health"], categories: ["clinic", "school", "saas"] }),
  c("auth.oauthState", "auth", "standard", "PW.1.3", "A.8.26", { auth: ["social", "sso"], features: ["common.signIn"], checks: ["oauthSignIn"] }),

  c("access.rbac", "access", "basic", "PW.1.2", "A.5.15", { features: ["roles", "tenants", "multiSeller", "editorRoles", "moderation"], roles: ["admin", "staff", "editor", "moderator", "doctor", "teacher", "manager", "finance", "support", "courier", "student", "parent", "employer", "organizer"], categories: ["saas", "marketplace", "news", "community", "school"] }),
  c("access.ownershipCheck", "access", "basic", "PW.1.2", "A.5.15", { checks: ["orderAccess", "buyerData", "bookingAccess", "cvAccess", "privateDocs"], features: ["orders", "customerAccount", "guestAccount", "applications", "privateSpaces"] }),
  c("access.tenantIsolation", "access", "basic", "PW.1.3", "A.5.15", { categories: ["saas"], features: ["tenants"] }),
  c("access.adminArea", "access", "standard", "PW.1.2", "A.5.15", { roles: OFFICE_ROLES, features: ["productAdmin", "adminDashboard", "employerDashboard", "menuAdmin"] }),
  c("access.leastPrivilege", "access", "standard", "PW.1.2", "A.5.15", { roles: OFFICE_ROLES, categories: ["saas", "clinic", "school", "jobs"] }),
  c("access.adminAuditLog", "access", "standard", "RV.1.2", "A.8.15", { roles: OFFICE_ROLES, features: ["auditLog", "adminDashboard"] }),

  c("privacy.encryptAtRest", "privacy", "standard", "PW.4.1", "A.8.24", { data: ["account", "contact", "health", "identity", "payment", "academic", "employment"], regulations: ["pdp", "gdpr", "health", "pci"] }),
  c("privacy.dataMinimization", "privacy", "basic", "PO.1.2", "A.5.34", { data: ["contact", "identity", "health", "academic", "employment"], regulations: ["pdp", "gdpr"] }),
  c("privacy.maskSensitive", "privacy", "standard", "PW.5.1", "A.8.28", { data: ["health", "identity", "payment", "academic", "employment"], roles: OFFICE_ROLES }),
  c("privacy.pdpConsent", "privacy", "basic", "PO.1.2", "A.5.34", { regulations: ["pdp", "gdpr"], data: ["contact", "account", "academic", "employment"] }),
  c("privacy.exportDelete", "privacy", "standard", "PW.4.1", "A.5.34", { regulations: ["pdp", "gdpr", "health"], data: ["account", "health", "academic", "employment"] }),
  c("privacy.retentionAuto", "privacy", "standard", "PW.4.1", "A.5.33", { data: ["account", "health", "identity", "academic", "employment"], regulations: ["pdp", "gdpr"] }),

  c("payment.noCardStorage", "payment", "basic", "PW.5.1", "A.5.17", { data: ["payment"], features: ["checkout", "payments", "billing", "onlineOrder", "ticketing", "donations"], integrations: ["payment"], regulations: ["pci"] }, "PCI DSS SAQ-A"),
  c("payment.webhookVerify", "payment", "basic", "PW.5.1", "A.8.28", { data: ["payment"], integrations: ["payment"], checks: ["gatewayWebhook", "paymentWebhook", "donationAmount"] }),
  c("payment.serverPricing", "payment", "basic", "PW.5.1", "A.8.28", { data: ["payment"], features: ["checkout", "cart", "promoCodes", "ticketing", "onlineOrder", "donations"], checks: ["clientPrice", "quotaRace"] }),
  c("payment.stockLock", "payment", "standard", "PW.5.1", "A.8.28", { features: ["checkout", "ticketing", "onlineOrder", "availability"], checks: ["doubleBooking", "quotaRace"] }),
  c("payment.txAuditReconcile", "payment", "standard", "RV.1.2", "A.8.15", { data: ["payment"], integrations: ["payment"], regulations: ["pci"] }),
  c("payment.limitAnomaly", "payment", "strict", "PW.1.1", "A.8.27", { data: ["payment"], features: ["aiFraudFlags"], integrations: ["payment"] }),
  c("payment.txNotify", "payment", "standard", "PW.5.1", "A.8.28", { data: ["payment"], integrations: ["payment"] }),

  c("health.encryptFields", "health", "basic", "PW.4.1", "A.8.24", { data: ["health"], regulations: ["health"], categories: ["clinic"] }),
  c("health.recordAccessLog", "health", "basic", "RV.1.2", "A.8.15", { data: ["health"], regulations: ["health"], categories: ["clinic"], checks: ["recordAuth"] }),
  c("health.explicitConsent", "health", "basic", "PO.1.2", "A.5.34", { data: ["health"], regulations: ["health"], categories: ["clinic"] }),
  c("health.separateMedicalData", "health", "standard", "PW.1.3", "A.8.26", { data: ["health"], regulations: ["health"], categories: ["clinic"] }),
  c("health.noAiDiagnosis", "health", "standard", "PO.1.2", "A.5.34", { data: ["health"], categories: ["clinic"], regulations: ["health"] }),

  c("minors.parentalConsent", "minors", "basic", "PO.1.2", "A.5.34", { regulations: ["minors"], categories: ["school"] }),
  c("minors.studentDataPrivate", "minors", "basic", "PW.1.2", "A.5.34", { regulations: ["minors"], categories: ["school"], checks: ["studentData"] }),
  c("minors.committeeAccess", "minors", "standard", "PW.1.2", "A.5.15", { regulations: ["minors"], categories: ["school"], checks: ["committeeAccess"] }),

  c("files.typeSizeLimit", "files", "basic", "PW.5.1", "A.8.28", { data: ["files"], checks: ["fileUpload", "docUpload", "cvFile", "imageUpload"] }),
  c("files.malwareScan", "files", "standard", "RV.1.2", "A.8.7", { data: ["files"], checks: ["fileUpload", "docUpload", "cvFile"] }),
  c("files.privateStorage", "files", "basic", "PW.1.2", "A.5.15", { data: ["files"] }),
  c("files.randomName", "files", "basic", "PW.5.1", "A.8.28", { data: ["files"] }),
  c("files.shortLivedUrl", "files", "standard", "PW.1.2", "A.8.20", { data: ["files"] }),

  c("ugc.sanitizeHtml", "ugc", "basic", "PW.5.1", "A.8.28", { features: ["comments", "reviews", "forum", "directMessages"], checks: ["contentXss", "commentXss", "postXss", "reviewXss", "markdownXss"] }),
  c("ugc.csp", "ugc", "basic", "PW.5.1", "A.8.28", { features: ["comments", "reviews", "forum", "directMessages", "articles"] }),
  c("ugc.moderationReport", "ugc", "standard", "PO.1.2", "A.5.24", { features: ["comments", "reviews", "forum", "moderation", "directMessages"] }),
  c("ugc.antiSpam", "ugc", "standard", "PW.5.1", "A.8.28", { features: ["comments", "reviews", "forum"], checks: ["formAbuse", "reviewXss"] }),
  c("ugc.postRateLimit", "ugc", "standard", "PW.1.1", "A.8.27", { features: ["comments", "reviews", "forum", "directMessages"] }),

  c("forms.honeypotCaptcha", "forms", "basic", "PW.5.1", "A.8.28", { features: ["contactForm", "reservations", "applications", "admissions", "common.contactForm"], checks: ["contactSpam", "reservationSpam", "formRateLimit", "formAbuse"] }),
  c("forms.rateLimit", "forms", "basic", "PW.1.1", "A.8.27", { features: ["contactForm", "reservations", "applications", "admissions", "common.contactForm"], checks: ["formRateLimit", "reservationSpam", "formAbuse"] }),
  c("forms.csrf", "forms", "basic", "PW.5.1", "A.8.28", { features: ["contactForm", "checkout", "reservations", "applications", "admissions", "common.contactForm"], checks: ["checkoutCsrf", "formAbuse"] }),

  c("api.scopedTokens", "api", "basic", "PW.1.2", "A.8.5", { categories: ["api"], features: ["apiKeys", "tryIt"], checks: ["tokenAuth"] }),
  c("api.keyRotation", "api", "standard", "PW.4.1", "A.8.5", { categories: ["api"], features: ["apiKeys"] }),
  c("api.rateLimit", "api", "basic", "PW.1.1", "A.8.27", { categories: ["api"], features: ["rateLimits"], checks: ["rateLimit"] }),
  c("api.schemaValidation", "api", "basic", "PW.5.1", "A.8.28", { categories: ["api"], checks: ["inputValidation"] }),
  c("api.secretsServer", "api", "standard", "PS.1.1", "A.8.28", { categories: ["api"], features: ["aiLlmGateway"], checks: ["secretsInCode"] }),

  c("ai.promptInjection", "ai", "basic", "RV.1.2", "A.8.29", { checks: ["promptInjection"] }, "OWASP LLM01"),
  c("ai.dataLeak", "ai", "basic", "PO.1.2", "A.5.34", { checks: ["llmDataLeak"] }, "OWASP LLM02"),
  c("ai.outputHandling", "ai", "basic", "PW.5.1", "A.8.28", { checks: ["llmOutputHandling"] }, "OWASP LLM05"),
  c("ai.usageLimit", "ai", "standard", "PW.1.1", "A.8.27", { checks: ["llmUsageLimit"] }, "OWASP LLM10"),
  c("ai.humanReview", "ai", "standard", "PO.1.2", "A.5.34", { checks: ["promptInjection", "llmOutputHandling"] }, "OWASP LLM09"),

  c("baseline.httpsHeaders", "baseline", "basic", "PW.9.2", "A.8.9"),
  c("baseline.dependencyCheck", "baseline", "basic", "RV.1.1", "A.8.8"),
  c("baseline.backups", "baseline", "standard", "RV.3.1", "A.8.13"),
  c("baseline.loggingMonitoring", "baseline", "basic", "RV.1.2", "A.8.15"),
  c("baseline.incidentResponse", "baseline", "standard", "RV.2.1", "A.5.24"),
];

export const CONTROL_IDS: ReadonlySet<string> = new Set(SECURITY_CONTROLS.map((x) => x.id));
export const CONTROL_BY_ID: ReadonlyMap<string, SecurityControlDef> = new Map(SECURITY_CONTROLS.map((x) => [x.id, x]));

export interface ProjectSecurity {
  level: SecurityLevel;
  auth: AuthId[];
  data: SecurityDataTag[];
  regulations: RegulationId[];
  ops: OpsId[];
  retention: RetentionId;
  controls: string[];
  waived: string[];
  /**
   * The controls the user switched off, required ones aside. Only there, if empty, when the controls were worked out with
   * what the features and integrations handle: such a project is always read that way (savedProfile).
   */
  off?: string[];
  aiNotes: string[];
}

export type ControlStatus = "required" | "recommended" | "optional";
export interface ControlReason {
  kind: "data" | "feature" | "check" | "category" | "role" | "integration" | "regulation" | "login" | "baseline";
  id: string;
}
export interface ProfileControl {
  id: string;
  group: ControlGroup;
  status: ControlStatus;
  reasons: ControlReason[];
}
export interface SecurityProfile {
  level: SecurityLevel;
  controls: ProfileControl[];
}

export interface SecurityChoices {
  category?: CategoryId | null;
  template?: string | null;
  features?: unknown;
  roles?: readonly string[];
  integrations?: readonly IntegrationId[];
  /** Data chosen by the user: suggestions go by them as by those of the features. */
  data?: readonly string[];
  security?: Partial<Pick<ProjectSecurity, "level" | "auth" | "data" | "regulations" | "off">>;
}

function resolvedCategory(choices: SecurityChoices): CategoryId | null {
  if (choices.category !== undefined) return choices.category;
  return categoryForTemplate(choices.template)?.id ?? null;
}

function selectedFeatureIds(features: unknown): string[] {
  return Array.isArray(features) ? features.filter((f): f is string => typeof f === "string") : [];
}

function selectedFeatureDefs(category: CategoryId | null, features: readonly string[]): FeatureDef[] {
  const all = new Map<string, FeatureDef>();
  for (const f of COMMON_FEATURES) all.set(f.id, f);
  if (category) for (const f of SITE_FEATURES[category]) all.set(f.id, f);
  return features.map((id) => all.get(id)).filter((f): f is FeatureDef => Boolean(f));
}

function selectedChecks(category: CategoryId | null, defs: readonly FeatureDef[]): string[] {
  const out = new Set<string>();
  if (category) {
    const cat = SITE_CATEGORIES.find((x) => x.id === category);
    for (const ch of cat?.checks ?? []) out.add(ch.id);
  }
  for (const f of defs) for (const ch of f.checks ?? []) out.add(ch);
  return [...out];
}

function derivedData(category: CategoryId | null, features: readonly string[]): SecurityDataTag[] {
  const out = new Set<SecurityDataTag>();
  for (const def of selectedFeatureDefs(category, features)) {
    for (const tag of def.data) if (tag !== "none") out.add(tag);
  }
  return SECURITY_DATA_TAGS.filter((t) => out.has(t));
}

function matchReason(
  trigger: ControlTrigger,
  ctx: {
    data: readonly string[];
    regulations: readonly string[];
    features: readonly string[];
    checks: readonly string[];
    categories: readonly string[];
    roles: readonly string[];
    integrations: readonly string[];
    auth: readonly string[];
  },
): ControlReason[] {
  const out: ControlReason[] = [];
  for (const id of trigger.data ?? []) if (ctx.data.includes(id)) out.push({ kind: "data", id });
  for (const id of trigger.features ?? []) if (ctx.features.includes(id)) out.push({ kind: "feature", id });
  for (const id of trigger.checks ?? []) if (ctx.checks.includes(id)) out.push({ kind: "check", id });
  for (const id of trigger.categories ?? []) if (ctx.categories.includes(id)) out.push({ kind: "category", id });
  for (const id of trigger.roles ?? []) if (ctx.roles.includes(id)) out.push({ kind: "role", id });
  for (const id of trigger.integrations ?? []) if (ctx.integrations.includes(id)) out.push({ kind: "integration", id });
  for (const id of trigger.regulations ?? []) if (ctx.regulations.includes(id)) out.push({ kind: "regulation", id });
  for (const id of trigger.auth ?? []) if (ctx.auth.includes(id)) out.push({ kind: "login", id });
  return out;
}

/** The data of the features. A payment gateway means payment data, even when the feature itself (hotel booking) only lists contact data. */
function handledData(category: CategoryId | null, features: readonly string[], integrations: readonly IntegrationId[]): SecurityDataTag[] {
  const derived = derivedData(category, features);
  return SECURITY_DATA_TAGS.filter((d) => derived.includes(d) || (d === "payment" && integrations.includes("payment")));
}

/**
 * The controls for choices that are being made: what the features and integrations handle counts beside the data that are
 * ticked, so that no data answer switches off what they need.
 */
export function protectedProfile(choices: SecurityChoices): SecurityProfile {
  const category = resolvedCategory(choices);
  const features = selectedFeatureIds(choices.features);
  const handled = handledData(category, features, choices.integrations ?? defaultNeeds(category, features).integrations);
  return securityProfile({ ...choices, security: { ...choices.security, data: [...new Set([...(choices.security?.data ?? []), ...handled])] } });
}

/** The controls of a saved project, read the way they were worked out: older ones went by the data as given alone. */
export const savedProfile = (choices: SecurityChoices): SecurityProfile => (choices.security?.off ? protectedProfile : securityProfile)(choices);

/** What Edit brief lists of an older project while nothing that decides its controls is edited: also those of its features it already has. */
export function uneditedProfile(choices: SecurityChoices, has: Pick<ProjectSecurity, "controls" | "waived">): SecurityProfile {
  const listed = new Set([...securityProfile(choices).controls.map((c) => c.id), ...has.controls, ...has.waived]);
  const { level, controls } = protectedProfile(choices);
  return { level, controls: controls.filter((c) => listed.has(c.id)) };
}

/** The controls the choices call for, by the data exactly as given. */
export function securityProfile(choices: SecurityChoices): SecurityProfile {
  const category = resolvedCategory(choices);
  const features = selectedFeatureIds(choices.features);
  const defs = selectedFeatureDefs(category, features);
  const checks = selectedChecks(category, defs);
  const security = choices.security ?? {};
  const level: SecurityLevel = security.level ?? "standard";
  const data = security.data ?? derivedData(category, features);
  const regulations = security.regulations ?? [];
  const roles = choices.roles ?? defaultNeeds(category, features).roles;
  const integrations = choices.integrations ?? defaultNeeds(category, features).integrations;
  const ctx = {
    data,
    regulations,
    features,
    checks,
    categories: category ? [category] : [],
    roles,
    integrations,
    auth: security.auth ?? [],
  };

  const controls: ProfileControl[] = [];
  for (const def of SECURITY_CONTROLS) {
    const hasTrigger = Object.values(def.triggers).some((v) => Array.isArray(v) && v.length > 0);
    const reasons = hasTrigger ? matchReason(def.triggers, ctx) : [{ kind: "baseline" as const, id: "baseline" }];
    if (reasons.length === 0) continue;
    let status: ControlStatus;
    if (level === "strict") status = "required";
    else if (def.level === "basic") status = "required";
    else if (level === "standard" && def.level === "standard") status = "recommended";
    else status = "optional";
    controls.push({ id: def.id, group: def.group, status, reasons });
  }
  return { level, controls };
}

/** Site types that always have accounts: the same ones that trigger the login controls above. */
const LOGIN_CATEGORIES: readonly CategoryId[] = ["saas", "community", "blog", "lms", "school", "clinic"];
const LOGIN_DATA: readonly SecurityDataTag[] = ["account", "payment", "health", "identity", "academic", "employment"];
const LOGIN_ROLES: readonly string[] = ["member", "seller", "staff", "admin", "editor", "doctor", "teacher", "moderator", "manager", "finance", "support", "courier", "student", "parent", "employer", "organizer"];

/** A custom site (null) counts as needing a login: nothing says it is static. */
export function needsLoginAccount(
  category: CategoryId | null,
  features: readonly string[],
  data: readonly SecurityDataTag[],
  roles: readonly string[] = [],
): boolean {
  return (
    !category ||
    LOGIN_CATEGORIES.includes(category) ||
    features.includes("common.signIn") ||
    data.some((d) => LOGIN_DATA.includes(d)) ||
    roles.some((r) => LOGIN_ROLES.includes(r))
  );
}

/** What the choices imply; the single source for the suggested level, login methods and full default. */
function impliedSecurity(choices: SecurityChoices) {
  const category = resolvedCategory(choices);
  const features = selectedFeatureIds(choices.features);
  const needs = defaultNeeds(category, features);
  const roles = choices.roles ?? needs.roles;
  const integrations = choices.integrations ?? needs.integrations;
  const handled = handledData(category, features, integrations);
  const data = SECURITY_DATA_TAGS.filter((d) => handled.includes(d) || choices.data?.includes(d));
  const regulations: RegulationId[] = [];
  if (data.includes("health")) regulations.push("health");
  if (["account", "contact", "identity", "academic", "employment"].some((tag) => data.includes(tag as SecurityDataTag))) regulations.push("pdp");
  if (data.includes("payment")) regulations.push("pci");
  if (category === "school") regulations.push("minors");
  const login = needsLoginAccount(category, features, data, roles);
  const level: SecurityLevel =
    data.includes("payment") || data.includes("health") || regulations.includes("minors") ? "strict" : login ? "standard" : "basic";
  const wantsMfa =
    roles.includes("admin") || roles.includes("staff") || regulations.includes("health") || category === "clinic" || category === "school";
  const auth: AuthId[] = [login ? "emailPassword" : "none"];
  if (login && features.includes("common.signIn")) auth.push("social");
  if (login && wantsMfa) auth.push("mfa");
  return { category, features, roles, integrations, data, regulations, level, auth };
}

export function recommendedSecurityLevel(choices: SecurityChoices): SecurityLevel {
  return impliedSecurity(choices).level;
}

export function defaultAuth(choices: SecurityChoices): AuthId[] {
  return impliedSecurity(choices).auth;
}

export function defaultSecurity(choices: SecurityChoices): ProjectSecurity {
  const { category, features, roles, integrations, data, regulations, level, auth } = impliedSecurity(choices);
  const ops: OpsId[] = [];
  if (roles.includes("admin") || roles.includes("staff")) {
    ops.push("auditLog");
    ops.push("rateLimit");
  }
  if (data.includes("account") || data.includes("payment") || data.includes("health")) ops.push("backup");
  const base = { level, auth, data, regulations, ops, retention: "1y" as const };
  const profile = securityProfile({ category, features, roles, integrations, security: base });
  const controls = profile.controls.filter((x) => x.status === "required" || x.status === "recommended").map((x) => x.id);
  return { ...base, controls, waived: [], aiNotes: [] };
}

const securitySchema = z.object({
  level: z.enum(SECURITY_LEVELS),
  auth: z.array(z.enum(AUTH_IDS)).max(AUTH_IDS.length).default([]),
  data: z.array(z.enum(SECURITY_DATA_TAGS as [SecurityDataTag, ...SecurityDataTag[]])).default([]),
  regulations: z.array(z.enum(REGULATION_IDS)).default([]),
  ops: z.array(z.enum(OPS_IDS)).default([]),
  retention: z.enum(RETENTION_IDS),
  controls: z.array(z.string().max(80)).default([]),
  waived: z.array(z.string().max(80)).default([]),
  off: z.array(z.string().max(80)).optional(),
  aiNotes: z.array(z.string().max(300)).max(3).default([]),
});

export function parseSecurity(raw: unknown, choices?: SecurityChoices): ProjectSecurity | null {
  if (raw === null || raw === undefined) return null;
  const p = securitySchema.parse(raw);
  for (const id of [...p.controls, ...p.waived]) {
    if (!CONTROL_IDS.has(id)) throw new Error(`Unknown security control: ${id}`);
  }
  const controls = [...new Set(p.controls)];
  const waived = [...new Set(p.waived)];
  if (waived.some((id) => controls.includes(id))) throw new Error("A waived control cannot also be active.");
  let off = p.off && [...new Set(p.off)].filter((id) => CONTROL_IDS.has(id) && !controls.includes(id) && !waived.includes(id));
  if (choices && (waived.length > 0 || off?.length)) {
    // The wizard and Edit brief also list what the features call for, so a risk can be accepted there too.
    const profile = protectedProfile({ ...choices, security: { level: p.level, auth: p.auth, data: p.data, regulations: p.regulations } });
    const required = new Set(profile.controls.filter((x) => x.status === "required").map((x) => x.id));
    if (waived.some((id) => !required.has(id))) throw new Error("Only required inactive controls can be waived.");
    // One of these is off only by accepting its risk; without that it counts as missing.
    off = off?.filter((id) => !required.has(id));
  }
  const aiNotes = p.aiNotes.map(safeFreeText).filter((n) => n.length > 0);
  return {
    level: p.level,
    auth: [...new Set(p.auth)],
    data: [...new Set(p.data)],
    regulations: [...new Set(p.regulations)],
    ops: [...new Set(p.ops)],
    retention: p.retention,
    controls,
    waived,
    ...(off ? { off } : {}),
    aiNotes,
  };
}

export interface SecurityWarnings {
  requiredOff: string[];
  sensitiveNoLogin: boolean;
  suggestMfa: boolean;
  /** A second step at login without a first one. */
  mfaAlone: boolean;
  paymentMismatch: boolean;
}

export function securityWarnings(
  security: ProjectSecurity,
  profile: SecurityProfile,
  choices?: SecurityChoices,
): SecurityWarnings {
  const requiredOff = profile.controls
    .filter((x) => x.status === "required" && !security.controls.includes(x.id) && !security.waived.includes(x.id))
    .map((x) => x.id);
  const noLogin = security.auth.length === 0 || (security.auth.length === 1 && security.auth[0] === "none");
  const sensitiveNoLogin =
    noLogin && ["health", "payment", "identity"].some((d) => (security.data as readonly string[]).includes(d));
  const category = choices ? resolvedCategory(choices) : null;
  const features = choices ? selectedFeatureIds(choices.features) : [];
  const defaults = defaultNeeds(category, features);
  const roles = choices?.roles ?? defaults.roles;
  const suggestMfa =
    (roles.includes("admin") || roles.includes("staff") || security.regulations.includes("health") || category === "clinic" || category === "school") &&
    !security.auth.includes("mfa");
  const integrations = choices?.integrations ?? defaults.integrations;
  const paymentMismatch =
    integrations.includes("payment") !== (security.data as readonly string[]).includes("payment");
  const mfaAlone = security.auth.length === 1 && security.auth[0] === "mfa";
  return { requiredOff, sensitiveNoLogin, suggestMfa, mfaAlone, paymentMismatch };
}

/** English prompt lines for active security controls, accepted risks, and extra AI notes. */
export function securityBrief(
  security: ProjectSecurity | null | undefined,
  profile: SecurityProfile | null | undefined,
  dictEn: Dictionary,
  choices?: SecurityChoices,
): string {
  if (!security) return "";
  const w = dictEn.wizard as unknown as {
    security: {
      level?: { items?: Record<string, { name?: string }> };
      auth?: { items?: Record<string, { name?: string }> };
      data?: { items?: Record<string, { name?: string }> };
      regulations?: { items?: Record<string, { name?: string }> };
      ops?: { items?: Record<string, { name?: string }> };
      retention?: { items?: Record<string, { name?: string }> };
      controls?: Record<string, { name?: string; desc?: string }>;
    };
  };
  const title = (id: string) => w.security.controls?.[id]?.name ?? id;
  const authName = (id: string) => w.security.auth?.items?.[id]?.name ?? id;
  const lines: string[] = [];
  const levelName = w.security.level?.items?.[security.level]?.name ?? security.level;
  lines.push(`Security protection level: ${levelName}.`);
  lines.push(`- Login methods: ${security.auth.length ? security.auth.map(authName).join(", ") : "none"}.`);
  lines.push(`- Data handled: ${security.data.length ? security.data.join(", ") : "none"}.`);
  lines.push(`- Regulations: ${security.regulations.join(", ") || "none"}.`);
  if (security.regulations.some((id) => id === "pse" || id === "consumer"))
    lines.push("- pse (registration as an electronic system operator) and consumer (consumer protection law) are duties of the owner: name them in the analysis, they are no controls to build and no certification.");
  lines.push(`- Operations: ${security.ops.join(", ") || "none"}; data retention: ${security.retention}.`);

  if (security.controls.length > 0) {
    lines.push("Promised security controls (implement all of these):");
    for (const id of security.controls) {
      const def = CONTROL_BY_ID.get(id);
      if (!def) continue;
      const desc = w.security.controls?.[id]?.desc ?? "";
      lines.push(`- ${title(id)}${desc ? `: ${desc}` : ""} (${def.nist}, ${def.iso}${def.ref ? `, ${def.ref}` : ""})`);
    }
  }
  if (security.waived.length > 0) {
    lines.push(
      `Accepted risk — the user chose not to implement (mention these in the testing summary, do not silently add them): ${security.waived.map(title).join(", ")}.`,
    );
  }
  const active = new Set(security.controls);
  const waived = new Set(security.waived);
  if (profile) {
    const missing = profile.controls.filter((x) => x.status === "required" && !active.has(x.id) && !waived.has(x.id));
    if (missing.length > 0) lines.push(`Required but not yet selected: ${missing.map((x) => title(x.id)).join(", ")}.`);
  }
  if (security.aiNotes.length > 0) lines.push(`Additional security notes: ${security.aiNotes.join("; ")}.`);
  void choices;
  return lines.join("\n");
}
