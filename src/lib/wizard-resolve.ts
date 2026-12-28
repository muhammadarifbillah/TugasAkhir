/** What the parts of the resolver share. The types come from wizard-model.ts; importing its code here would be a cycle. */
import { cutText } from "./format";
import type { CategoryId } from "./site-categories";
import { featuresFor } from "./site-features";
import type { FieldMeta, WizardAdjustment, WizardDefaults } from "./wizard-model";
import { optionExists, optionsFor, recommendedValue, suggestionReason, type OptionContext, type OptionGroup, type ReasonCode } from "./wizard-options";

export type Keep = NonNullable<WizardDefaults["keep"]>;

/** Why a choice of the group can stop fitting; every other group always offers all its options. */
const UNFIT_REASONS: Partial<Record<OptionGroup, ReasonCode>> = {
  navigation: "targets",
  devicePriority: "targets",
  primaryGoal: "siteType",
  roles: "siteType",
  integrations: "features",
  flows: "features",
  laterFeatures: "features",
};

const unfitReason = (group: OptionGroup, ctx: OptionContext, dropped: readonly string[]): ReasonCode =>
  (dropped.every((value) => optionExists(group, value, ctx)) && UNFIT_REASONS[group]) || "unavailable";

/** Records where each value came from while the steps are resolved. */
export class Trail {
  readonly meta: Record<string, FieldMeta> = {};
  readonly adjustments: WizardAdjustment[] = [];

  auto<T>(path: string, value: T, reason?: ReasonCode): T {
    this.meta[path] = { source: "auto", ...(reason ? { reason } : {}) };
    return value;
  }

  user<T>(path: string, value: T): T {
    this.meta[path] = { source: "user" };
    return value;
  }

  adjusted<T>(path: string, from: unknown, to: T, reason: ReasonCode): T {
    this.meta[path] = { source: "adjusted", reason };
    this.adjustments.push({ path, from: String(from), to: String(to), reason });
    return to;
  }
}

/** A radio group: the user's option while it is offered, else the suggestion (or `instead`). */
export function pickOne<T extends string>(
  trail: Trail,
  ctx: OptionContext,
  path: string,
  group: OptionGroup,
  chosen: T | undefined,
  { keep, instead }: { keep?: T; instead?: T } = {},
): T {
  const suggested = recommendedValue(group, ctx) as T;
  if (chosen === undefined) return trail.auto(path, suggested, suggestionReason(group, ctx));
  if (chosen === keep || optionsFor(group, ctx).some((o) => o.value === chosen && !o.disabled)) return trail.user(path, chosen);
  return trail.adjusted(path, chosen, instead ?? suggested, unfitReason(group, ctx, [chosen]));
}

/** A checkbox group: the user's options that are offered, in their order; never refilled with the suggestion. */
export function pickMany<T extends string>(
  trail: Trail,
  ctx: OptionContext,
  path: string,
  group: OptionGroup,
  chosen: readonly T[] | undefined,
  keep: readonly string[] = [],
): T[] {
  const options = optionsFor(group, ctx);
  if (!chosen) return trail.auto(path, options.filter((o) => o.recommended).map((o) => o.value as T), suggestionReason(group, ctx));
  const given = [...new Set(chosen)];
  const fitting = given.filter((v) => keep.includes(v) || options.some((o) => o.value === v));
  if (fitting.length === given.length) return trail.user(path, fitting);
  return trail.adjusted(path, given, fitting, unfitReason(group, ctx, given.filter((v) => !fitting.includes(v))));
}

/** Free text as typed, cut only where the API would refuse or cut it. */
export function text(trail: Trail, path: string, typed: string | undefined, max: number, fallback = "", reason?: ReasonCode): string {
  if (typed === undefined) return trail.auto(path, fallback, reason);
  return typed.length > max ? trail.adjusted(path, typed, cutText(typed, max), "unavailable") : trail.user(path, typed);
}

export function coreFeatures(category: CategoryId | null): string[] {
  return category ? featuresFor(category).filter((f) => f.core).map((f) => f.id) : [];
}
