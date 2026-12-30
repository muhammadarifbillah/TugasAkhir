import { z } from "zod";
import type { Dictionary } from "@/lib/i18n";
import type { CategoryId } from "./site-categories";
import { safeFreeText } from "./sanitize";

export const ROLE_IDS = [
  "guest",
  "member",
  "customer",
  "seller",
  "staff",
  "admin",
  "editor",
  "doctor",
  "teacher",
  "applicant",
  "volunteer",
  "moderator",
  "manager",
  "finance",
  "support",
  "courier",
  "student",
  "parent",
  "employer",
  "organizer",
] as const;
export type RoleId = (typeof ROLE_IDS)[number];

export const INTEGRATION_IDS = ["payment", "email", "whatsapp", "maps", "storage", "analytics", "calendar", "shipping", "newsletter", "video", "crm", "push"] as const;
export type IntegrationId = (typeof INTEGRATION_IDS)[number];

export const SCALE_USERS = ["tiny", "small", "medium", "large", "huge"] as const;
export const SCALE_RELEASES = ["2w", "1m", "1to3m", "3to6m", "later"] as const;
export const MAX_CUSTOM_ROLES = 5;

export interface ProjectNeeds {
  roles: RoleId[];
  customRoles: string[];
  integrations: IntegrationId[];
  stack:
    | { mode: "ai" }
    | { mode: "custom"; language?: string; framework?: string; database?: string; hosting?: string };
  laterFeatures: string[];
  scale: { users: (typeof SCALE_USERS)[number]; release: (typeof SCALE_RELEASES)[number] };
}

const EMAIL_FEATURES = new Set([
  "newsletter",
  "campaigns",
  "notifications",
  "reminders",
  "common.notifications",
  "common.contactForm",
  "contactForm",
  "booking",
  "jobAlerts",
  "teamInvites",
]);
const PAYMENT_FEATURES = new Set([
  "checkout",
  "payments",
  "billing",
  "orders",
  "enrollment",
  "booking",
  "onlineOrder",
  "ticketing",
  "donations",
  "campaigns",
  "common.qrisPayment",
]);
const MAP_FEATURES = new Set(["common.map", "locationHours", "locationContact"]);
const STORAGE_FEATURES = new Set([
  "assignments",
  "admissionDocs",
  "applications",
  "cvUpload",
  "onlineCheckIn",
  "media",
  "postImages",
  "resume",
]);

const CALENDAR_FEATURES = new Set(["schedule", "appointments", "reservations", "booking", "calendar"]);

function rolesFor(category: CategoryId | null): RoleId[] {
  switch (category) {
    case "ecommerce":
      return ["guest", "customer", "admin"];
    case "marketplace":
      return ["guest", "customer", "seller", "admin"];
    case "saas":
      return ["member", "admin"];
    case "lms":
      return ["member", "staff", "admin"];
    case "school":
      return ["guest", "member", "staff", "admin"];
    case "clinic":
      return ["guest", "customer", "doctor", "admin"];
    case "community":
      return ["member", "moderator", "admin"];
    case "blog":
    case "news":
      return ["member", "editor", "admin"];
    case "jobs":
      return ["guest", "applicant", "admin"];
    case "nonprofit":
      return ["guest", "volunteer", "admin"];
    case "event":
      return ["guest", "staff", "admin"];
    case "company":
    case "portfolio":
    case "docs":
      return ["guest"];
    default:
      return ["guest", "admin"];
  }
}

/** Roles worth offering beside the suggested ones. */
const EXTRA_ROLES: Partial<Record<CategoryId, readonly RoleId[]>> = {
  ecommerce: ["staff", "manager", "finance", "support", "courier"],
  marketplace: ["staff", "manager", "finance", "support", "courier"],
  saas: ["guest", "staff", "finance", "support"],
  lms: ["guest", "teacher", "student", "parent"],
  school: ["teacher", "student", "parent", "finance"],
  clinic: ["staff", "manager"],
  community: ["guest", "organizer"],
  blog: ["guest"],
  news: ["guest"],
  jobs: ["staff", "employer"],
  nonprofit: ["staff", "finance"],
  event: ["customer", "volunteer", "organizer"],
  restaurant: ["customer", "staff", "manager", "courier"],
  hotel: ["customer", "staff", "manager", "support"],
  company: ["admin", "manager"],
  portfolio: ["admin"],
  docs: ["member", "editor", "admin"],
  api: ["member"],
};

/** Roles offered for the site type; a custom site (null) may pick any. */
export function relevantRoles(category: CategoryId | null): RoleId[] {
  if (!category) return [...ROLE_IDS];
  const offered = [...rolesFor(category), ...(EXTRA_ROLES[category] ?? [])];
  return ROLE_IDS.filter((id) => offered.includes(id));
}

export function relevantIntegrations(features: readonly string[]): IntegrationId[] {
  const out = new Set<IntegrationId>();
  for (const f of features) {
    if (PAYMENT_FEATURES.has(f)) out.add("payment");
    if (EMAIL_FEATURES.has(f)) out.add("email");
    if (f === "common.whatsapp") out.add("whatsapp");
    if (MAP_FEATURES.has(f)) out.add("maps");
    if (f === "common.privacyAnalytics") out.add("analytics");
    if (STORAGE_FEATURES.has(f)) out.add("storage");
    if (f === "shipping") out.add("shipping");
    if (f === "newsletter") out.add("newsletter");
    if (f === "video") out.add("video");
    if (f === "common.notifications") out.add("push");
    if (CALENDAR_FEATURES.has(f)) out.add("calendar");
  }
  return INTEGRATION_IDS.filter((id) => out.has(id));
}

export function defaultNeeds(category: CategoryId | null, features: readonly string[]): ProjectNeeds {
  return {
    roles: rolesFor(category),
    customRoles: [],
    integrations: relevantIntegrations(features),
    stack: { mode: "ai" },
    laterFeatures: [],
    scale: { users: "small", release: "1to3m" },
  };
}

const stackSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("ai") }),
  z.object({
    mode: z.literal("custom"),
    language: z.string().max(60).optional(),
    framework: z.string().max(60).optional(),
    database: z.string().max(60).optional(),
    hosting: z.string().max(60).optional(),
  }),
]);

const needsSchema = z.object({
  roles: z.array(z.enum(ROLE_IDS)).max(ROLE_IDS.length).default([]),
  customRoles: z.array(z.string().trim().max(40)).max(MAX_CUSTOM_ROLES).default([]),
  integrations: z.array(z.enum(INTEGRATION_IDS)).default([]),
  stack: stackSchema,
  laterFeatures: z.array(z.string().max(60)).default([]),
  scale: z
    .object({ users: z.enum(SCALE_USERS), release: z.enum(SCALE_RELEASES) })
    .default({ users: "small", release: "1to3m" }),
});

export function parseNeeds(raw: unknown): ProjectNeeds | null {
  if (raw === null || raw === undefined) return null;
  const p = needsSchema.parse(raw);
  const customRoles = [...new Set(p.customRoles.map(safeFreeText).filter((r) => r.length > 0))];
  const stack =
    p.stack.mode === "custom"
      ? {
          mode: "custom" as const,
          ...(p.stack.language !== undefined ? { language: safeFreeText(p.stack.language) } : {}),
          ...(p.stack.framework !== undefined ? { framework: safeFreeText(p.stack.framework) } : {}),
          ...(p.stack.database !== undefined ? { database: safeFreeText(p.stack.database) } : {}),
          ...(p.stack.hosting !== undefined ? { hosting: safeFreeText(p.stack.hosting) } : {}),
        }
      : p.stack;
  return {
    roles: [...new Set(p.roles)],
    customRoles,
    integrations: [...new Set(p.integrations)],
    stack,
    laterFeatures: [...new Set(p.laterFeatures)],
    scale: p.scale,
  };
}

export function isCustomStackEmpty(stack: Extract<ProjectNeeds["stack"], { mode: "custom" }>): boolean {
  return !["language", "framework", "database", "hosting"].some((k) => (stack as Record<string, unknown>)[k]);
}

export type NeedsWarning = "emptyStack" | "bigScopeShortRelease";

export function needsWarnings(
  needs: ProjectNeeds | null | undefined,
  features: readonly string[],
): NeedsWarning[] {
  if (!needs) return [];
  const out: NeedsWarning[] = [];
  if (needs.stack.mode === "custom" && isCustomStackEmpty(needs.stack)) out.push("emptyStack");
  const mvpCount = features.filter((f) => !needs.laterFeatures.includes(f)).length;
  if (mvpCount > 8 && needs.scale.release === "2w") out.push("bigScopeShortRelease");
  return out;
}

/** English prompt lines for Needs; "" when absent. Without `withStack` nothing is said about the stack. */
export function needsBrief(needs: ProjectNeeds | null | undefined, dictEn: Dictionary, withStack = true): string {
  if (!needs) return "";
  const w = dictEn.wizard as unknown as {
    needs: Record<string, { items?: Record<string, { name?: string }> }>;
  };
  const item = (group: string, id: string) => w.needs?.[group]?.items?.[id]?.name ?? id;
  const lines: string[] = ["User needs:"];
  const roles = [...needs.roles.map((r) => item("roles", r)), ...needs.customRoles];
  lines.push(`- User roles: ${roles.join(", ") || "none"}.`);
  if (needs.integrations.length > 0) {
    lines.push(`- Integrations: ${needs.integrations.map((i) => item("integrations", i)).join(", ")}.`);
  }
  if (!withStack) {
    // Named elsewhere.
  } else if (needs.stack.mode === "custom") {
    const parts = [needs.stack.language, needs.stack.framework, needs.stack.database, needs.stack.hosting].filter(Boolean);
    lines.push(
      `- User stack preference (honor unless insecure; explain): ${parts.join(", ") || "no specific technology given"}.`,
    );
  } else {
    lines.push("- Stack: let the AI choose a suitable modern stack.");
  }
  if (needs.laterFeatures.length > 0) {
    lines.push(`- Features deferred to a later phase: ${needs.laterFeatures.join(", ")}.`);
  }
  const users: Record<ProjectNeeds["scale"]["users"], string> = { tiny: "< 100", huge: "> 1,000,000", small: "< 1,000", medium: "1,000–50,000", large: "> 50,000" };
  const release: Record<ProjectNeeds["scale"]["release"], string> = { "1m": "1 month", "3to6m": "3 to 6 months", "2w": "2 weeks", "1to3m": "1–3 months", later: "later" };
  lines.push(`- Expected scale: ${users[needs.scale.users]} users; target release: ${release[needs.scale.release]}.`);
  return lines.join("\n");
}
