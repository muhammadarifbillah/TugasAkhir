/**
 * Which options fit the site: the one set of rules for the wizard, its suggestions, Edit brief and the ready-made stacks.
 * A lock depends only on earlier steps, or on groups higher up in the same step. A custom site, which has no features,
 * knows only the locks of its platforms and of its login. A soft lock is advice: what the user chose there stays.
 */
import { DEFAULT_TARGETS, type Target } from "./platform";
import { defaultNeeds, relevantIntegrations, relevantRoles, type IntegrationId, type RoleId } from "./project-needs";
import type { CategoryId } from "./site-categories";
import { DATA_TAGS, featuresFor, isFeature, type DataTag } from "./site-features";
import { hasTransactionFeature, relevantGoals, type PrimaryGoal } from "./ux-prefs";
import type { WizardStep } from "./wizard-model";
import type { OptionContext, OptionGroup } from "./wizard-options";

export type LockCode =
  | "needsMobile" | "needsWeb" | "siteType" | "feature" | "account" | "form" | "role" | "loginRole" | "noLoginRole" | "data" | "maxChosen";

export interface OptionLock {
  code: LockCode;
  soft?: true;
  /** Where the option can be opened. */
  step: WizardStep;
  path: string;
  /** The features that open it; for "No login", the ones that lock it. */
  features?: readonly string[];
}

const FORM_DATA: readonly DataTag[] = ["contact", "account", "files"];
const SENSITIVE_DATA: readonly DataTag[] = ["payment", "health", "identity"];
const PERSONAL_DATA: readonly DataTag[] = DATA_TAGS.filter((tag) => tag !== "content" && tag !== "none");

/** What such sites usually handle or connect to, also when none of the chosen features asks for it: no reason to advise against it. */
const FILE_SITES: readonly CategoryId[] = ["clinic", "saas", "community", "ecommerce", "marketplace", "lms", "school", "jobs", "news", "blog", "company", "portfolio", "event", "hotel"];
const ID_SITES: readonly CategoryId[] = ["clinic", "marketplace", "hotel", "school", "jobs"];
function isUsual(category: CategoryId, value: string): boolean {
  if (value === "files" || value === "storage") return FILE_SITES.includes(category);
  if (value === "identity") return ID_SITES.includes(category);
  if (value === "academic") return category === "school" || category === "lms";
  if (value === "employment") return category === "jobs" || category === "company";
  if (value === "crm") return ["company", "saas", "nonprofit", "hotel", "school", "clinic"].includes(category);
  return category !== "api" && ["analytics", "email", "whatsapp", "newsletter", "calendar", "video"].includes(value);
}

export const SITE_TYPE_LOCK: OptionLock = { code: "siteType", step: 1, path: "template" };
export const platformLock = (needed: Target): OptionLock => ({ code: needed === "mobile" ? "needsMobile" : "needsWeb", step: 1, path: "targets" });

/** While no platform is chosen the options are those of the one that is suggested. */
export const platformsOf = (targets: readonly Target[]): readonly Target[] => (targets.length > 0 ? targets : DEFAULT_TARGETS);

/** The kinds of data these features of the site type handle. */
function dataOf(category: CategoryId | null, features: readonly string[]): DataTag[] {
  return category ? featuresFor(category).filter((f) => features.includes(f.id)).flatMap((f) => f.data) : [];
}

export function hasAccounts(category: CategoryId | null, features: readonly string[]): boolean {
  return dataOf(category, features).includes("account");
}

/** Without a choice the suggested roles count. */
const rolesOf = ({ category, features, roles }: OptionContext) => roles ?? defaultNeeds(category, features).roles;
const hasUsers = (ctx: OptionContext) => rolesOf(ctx).some((role) => role !== "guest");
/** Nothing tells whether a role in the user's own words logs in. */
const hasOwnRoles = ({ customRoles = [] }: OptionContext) => customRoles.length > 0;

/** A payment gateway means payment data, whatever the feature that asked for it says. */
const takesPayments = ({ features, integrations }: OptionContext) => (integrations ?? relevantIntegrations(features)).includes("payment");

/** Payments, health or identity data, of the features or chosen by the user, deserve a login even where only guests come. */
const isSensitive = (ctx: OptionContext) =>
  takesPayments(ctx) || SENSITIVE_DATA.some((tag) => ctx.data?.includes(tag) || dataOf(ctx.category, ctx.features).includes(tag));

/** Whether anyone logs in; null where that is the user's to decide. */
export function hasLogin(ctx: OptionContext): boolean | null {
  if (hasUsers(ctx) || hasAccounts(ctx.category, ctx.features)) return true;
  return rolesOf(ctx).length > 0 && !hasOwnRoles(ctx) && !isSensitive(ctx) ? false : null;
}

/** Whether a login is the better start: also where the user may do without. */
export const deservesLogin = (ctx: OptionContext): boolean => hasLogin(ctx) === true || hasOwnRoles(ctx) || isSensitive(ctx);

/** Why an option of the group does not fit the choices; null when it does. The value has to be one the group knows. */
export function lockFor(group: OptionGroup, value: string, ctx: OptionContext): OptionLock | null {
  const { category, features } = ctx;
  const platforms = platformsOf(ctx.targets);
  const [web, mobile] = [platforms.includes("web"), platforms.includes("mobile")];

  if (group === "navigation") {
    if (value === "bottomNav") return mobile ? null : platformLock("mobile");
    return web || value === "hamburger" || value === "topTabs" ? null : platformLock("web");
  }
  if (group === "devicePriority") {
    if ((value === "mobileFirst" || value === "equal") && !mobile) return platformLock("mobile");
    return value !== "mobileFirst" && !web ? platformLock("web") : null;
  }
  if (group === "auth") {
    const login = hasLogin(ctx);
    if (value !== "none") return login === false ? { code: "noLoginRole", step: 5, path: "needs.roles" } : null;
    if (!login) return hasOwnRoles(ctx) ? { code: "loginRole", soft: true, step: 5, path: "needs.customRoles" } : null;
    return hasUsers(ctx)
      ? { code: "loginRole", step: 5, path: "needs.roles" }
      : { code: "loginRole", step: 1, path: "features", features: category ? featuresFor(category).map((f) => f.id).filter((id) => features.includes(id) && hasAccounts(category, [id])) : [] };
  }
  if (group === "laterFeatures") {
    const feature = category && featuresFor(category).find((f) => f.id === value);
    // One of another site type; a core feature is part of the first release.
    if (!feature) return isFeature(value) ? SITE_TYPE_LOCK : null;
    if (feature.core) return SITE_TYPE_LOCK;
    return features.includes(value) ? null : { code: "feature", step: 1, path: "features", features: [value] };
  }
  if (!category) return null;

  /** Those of the type itself first, as they stand in its list. */
  const openersOf = (opens: (features: readonly string[]) => boolean) => featuresFor(category).map((f) => f.id).filter((id) => opens([id]));
  /** Locked until one of the features that open it is chosen; a site type without any of them never has it. */
  const openedBy = (code: LockCode, opens: (features: readonly string[]) => boolean): OptionLock | null => {
    if (opens(features)) return null;
    const openers = openersOf(opens);
    // The plainest example of a form.
    if (code === "form") openers.sort((a, b) => Number(b.endsWith("ontactForm")) - Number(a.endsWith("ontactForm")));
    return openers.length > 0 ? { code, step: 1, path: "features", features: openers } : SITE_TYPE_LOCK;
  };
  /** Only advice: none of the chosen features uses it. */
  const usedBy = (uses: (features: readonly string[]) => boolean): OptionLock | null =>
    isUsual(category, value) || uses(features) ? null : { code: "feature", soft: true, step: 1, path: "features", features: openersOf(uses) };
  const handles = (tags: readonly string[]) => (ids: readonly string[]) => dataOf(category, ids).some((tag) => tags.includes(tag));
  const paid = takesPayments(ctx);

  switch (group) {
    case "targets":
      return category === "api" && value === "mobile" ? SITE_TYPE_LOCK : null;
    case "imagery":
      return category === "api" && ["photo", "illustration", "video", "threeD"].includes(value) ? SITE_TYPE_LOCK : null;
    case "motionLevel":
      return category === "api" && (value === "expressive" || value === "scroll") ? SITE_TYPE_LOCK : null;
    case "primaryGoal":
      return openedBy("feature", (ids) => relevantGoals(category, ids).includes(value as PrimaryGoal));
    case "flows":
      if (value === "guestCheckout" || value === "quickReorder") return openedBy("feature", hasTransactionFeature);
      if (value !== "saveProgress" && value !== "multiStepForms" && value !== "inlineValidation") return null;
      return value === "saveProgress" ? openedBy("account", (ids) => hasAccounts(category, ids)) : openedBy("form", (ids) => ids.includes("campaigns") || handles(FORM_DATA)(ids));
    case "help":
      if (value !== "onboardingTour") return null;
      return category === "api" ? SITE_TYPE_LOCK : openedBy("account", (ids) => hasAccounts(category, ids));
    case "roles":
      return relevantRoles(category).includes(value as RoleId) ? null : { code: "role", step: 5, path: "needs.customRoles" };
    case "integrations":
      return usedBy((ids) => relevantIntegrations(ids).includes(value as IntegrationId));
    case "data":
      return value === "payment" && paid ? null : usedBy(handles([value]));
    case "regulations": {
      if (value === "minors") return category === "school" || category === "lms" ? null : { ...SITE_TYPE_LOCK, soft: true };
      // What the features handle counts beside what is ticked: unticking it must not take the rule and its controls away.
      const data: readonly string[] = [...(ctx.data ?? []), ...dataOf(category, features), ...(paid ? ["payment"] : [])];
      if (value === "pse") return null;
      const wanted: readonly string[] = value === "pdp" || value === "gdpr" ? PERSONAL_DATA : [value === "pci" || value === "consumer" ? "payment" : value];
      return wanted.some((tag) => data.includes(tag)) ? null : { code: "data", soft: true, step: 6, path: "security.data" };
    }
    default:
      return null;
  }
}
