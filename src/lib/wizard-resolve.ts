/** What the parts of the resolver share. The types come from wizard-model.ts; importing its code here would be a cycle. */
import { cutText } from "./format";
import { lockFor, type OptionLock } from "./option-fit";
import type { CategoryId } from "./site-categories";
import { featuresFor } from "./site-features";
import type { DroppedChoice, FieldMeta, UnusualChoice, WizardAdjustment, WizardDefaults } from "./wizard-model";
import { isOption, optionsFor, recommendedValue, suggestionReason, type OptionContext, type OptionGroup, type ReasonCode } from "./wizard-options";

export type Keep = NonNullable<WizardDefaults["keep"]>;

/** Why a chosen value cannot be used: its lock, or "unavailable" when there is no such option. Null when it can, as with a soft lock. */
export function misfit(group: OptionGroup, value: string, ctx: OptionContext): OptionLock | "unavailable" | null {
  const known = isOption(group, value, ctx);
  // A feature that is not chosen is no option for later, but it has a reason.
  const lock = known || group === "laterFeatures" ? lockFor(group, value, ctx) : null;
  if (lock) return lock.soft ? null : lock;
  return known ? null : "unavailable";
}

/** Records where each value came from while the steps are resolved. */
export class Trail {
  readonly meta: Record<string, FieldMeta> = {};
  readonly adjustments: WizardAdjustment[] = [];
  readonly unusual: UnusualChoice[] = [];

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

  /** Choices that no longer fit; the reason is that of the first lock, unless an option among them is gone. */
  dropped<T>(path: string, from: unknown, to: T, misfits: readonly [value: string, why: OptionLock | "unavailable"][]): T {
    const dropped = misfits.map(([value, why]): DroppedChoice => (why === "unavailable" ? { value } : { value, lock: why }));
    const [first] = dropped;
    const reason = dropped.every(({ lock }) => lock) ? first.lock!.code : "unavailable";
    this.meta[path] = { source: "adjusted", reason };
    this.adjustments.push({ path, from: String(from), to: String(to), reason, ...(dropped.some(({ lock }) => lock) ? { dropped } : {}) });
    return to;
  }
}

/** A radio group: the user's option while it fits, else the suggestion (or `instead`). */
export function pickOne<T extends string>(
  trail: Trail,
  ctx: OptionContext,
  path: string,
  group: OptionGroup,
  chosen: T | undefined,
  keep: Keep = {},
  instead?: T,
): T {
  const suggested = recommendedValue(group, ctx) as T;
  if (chosen === undefined) return trail.auto(path, suggested, suggestionReason(group, ctx));
  const why = keep[group]?.includes(chosen) ? null : misfit(group, chosen, ctx);
  return why ? trail.dropped(path, chosen, instead ?? suggested, [[chosen, why]]) : trail.user(path, chosen);
}

/** A checkbox group: the user's options that fit, in their order; never refilled with the suggestion. */
export function pickMany<T extends string>(
  trail: Trail,
  ctx: OptionContext,
  path: string,
  group: OptionGroup,
  chosen: readonly T[] | undefined,
  keep: Keep = {},
): T[] {
  if (!chosen) return trail.auto(path, optionsFor(group, ctx).filter((o) => o.recommended).map((o) => o.value as T), suggestionReason(group, ctx));
  const given = [...new Set(chosen)];
  const misfits = given.flatMap((value): [T, OptionLock | "unavailable"][] => {
    const why = keep[group]?.includes(value) ? null : misfit(group, value, ctx);
    return why ? [[value, why]] : [];
  });
  // For the login a soft lock is about the roles, not about the site.
  const unusual = group === "auth" ? [] : given.filter((value) => lockFor(group, value, ctx)?.soft);
  if (unusual.length > 0) trail.unusual.push({ path, values: unusual });
  if (misfits.length === 0) return trail.user(path, given);
  return trail.dropped(path, given, given.filter((value) => !misfits.some(([out]) => out === value)), misfits);
}

/** Free text as typed, cut only where the API would refuse or cut it. */
export function text(trail: Trail, path: string, typed: string | undefined, max: number, fallback = "", reason?: ReasonCode): string {
  if (typed === undefined) return trail.auto(path, fallback, reason);
  return typed.length > max ? trail.adjusted(path, typed, cutText(typed, max), "unavailable") : trail.user(path, typed);
}

export function coreFeatures(category: CategoryId | null): string[] {
  return category ? featuresFor(category).filter((f) => f.core).map((f) => f.id) : [];
}
