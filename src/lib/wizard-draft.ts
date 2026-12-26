import { isLayoutId } from "./layout-styles";
import { IDEA_FIELDS } from "./project-idea";
import { CONTROL_BY_ID } from "./security-controls";
import {
  overridesFromSaved,
  type DesignOverrides,
  type NeedsOverrides,
  type SecurityOverrides,
  type UxOverrides,
  type WizardOverrides,
} from "./wizard-model";

export const DRAFT_VERSION = 2;
export const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Only the user's own choices; everything else is worked out again on resume. */
export interface WizardDraft {
  v: typeof DRAFT_VERSION;
  savedAt: number;
  step: number;
  overrides: WizardOverrides;
  visited?: number[];
}

export type DraftInput = Omit<WizardDraft, "v" | "savedAt">;
type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): DraftStorage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function draftKey(userId: string): string {
  return `fuse.projectDraft.${userId}`;
}

/** The value if it may stay, else undefined. */
type Clean = (value: unknown) => unknown;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text: Clean = (v) => (typeof v === "string" ? v : undefined);
const texts: Clean = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : undefined);
const controls: Clean = (v) =>
  isRecord(v)
    ? Object.fromEntries(Object.entries(v).filter(([id, choice]) => CONTROL_BY_ID.has(id) && (typeof choice === "boolean" || choice === "waived")))
    : undefined;
/** Copies the listed fields only, so a token passed by mistake can never reach storage. */
const fields =
  (spec: Record<string, Clean>): Clean =>
  (v) => {
    if (!isRecord(v)) return undefined;
    const cleaned = Object.entries(spec).map(([key, clean]) => [key, Object.hasOwn(v, key) ? clean(v[key]) : undefined] as const);
    return Object.fromEntries(cleaned.filter(([, value]) => value !== undefined));
  };

const design = fields({
  colorMode: text,
  navigation: text,
  imagery: text,
  iconStyle: text,
  density: text,
  textScale: text,
  motionLevel: text,
  brand: fields({ name: text, tagline: text, logo: text }),
  content: fields({ source: text, initialItems: (v) => (typeof v === "number" ? v : undefined), references: texts }),
} satisfies Record<keyof DesignOverrides, Clean>);
const ux = fields({
  primaryGoal: text,
  devicePriority: text,
  accessibility: fields({ level: text, extras: texts }),
  contentLanguages: texts,
  tone: text,
  flows: texts,
  help: texts,
  connection: text,
} satisfies Record<keyof UxOverrides, Clean>);
const needs = fields({
  roles: texts,
  customRoles: texts,
  integrations: texts,
  stack: fields({ mode: text, language: text, framework: text, database: text }),
  laterFeatures: texts,
  scale: fields({ users: text, release: text }),
} satisfies Record<keyof NeedsOverrides, Clean>);
const security = fields({
  level: text,
  auth: texts,
  data: texts,
  regulations: texts,
  ops: texts,
  retention: text,
  controls,
  aiNotes: texts,
} satisfies Record<keyof SecurityOverrides, Clean>);
const wizard = fields({
  template: text,
  features: texts,
  targets: texts,
  theme: (v) => (isRecord(v) && text(v.themeId) && text(v.paletteId) !== undefined ? { themeId: v.themeId, paletteId: v.paletteId } : undefined),
  layoutId: (v) => (isLayoutId(v) ? v : undefined),
  design,
  ux,
  needs,
  security,
  idea: fields(Object.fromEntries(IDEA_FIELDS.map((field) => [field, text]))),
  // An emptied name is no choice; kept, the field would open as invalid.
  name: (v) => (typeof v === "string" && v.trim() ? v : undefined),
  description: text,
  outputLanguage: text,
  requirements: text,
  uiPreferences: text,
} satisfies Record<keyof WizardOverrides, Clean>);

/** Only known fields of the right type. An option that does not exist is left to the resolver, which replaces it and says so. */
export function sanitizeOverrides(raw: unknown): WizardOverrides {
  return (wizard(raw) ?? {}) as WizardOverrides;
}

export function saveDraft(userId: string, draft: DraftInput, storage: DraftStorage | null = defaultStorage()): void {
  if (!storage || !userId) return;
  const payload: WizardDraft = {
    v: DRAFT_VERSION,
    savedAt: Date.now(),
    step: draft.step,
    overrides: sanitizeOverrides(draft.overrides),
    ...(draft.visited ? { visited: draft.visited } : {}),
  };
  try {
    storage.setItem(draftKey(userId), JSON.stringify(payload));
  } catch {
    // Quota or privacy mode: a missing draft must never block the wizard.
  }
}

/** A v1 draft stored every value, with flags for the ones the user had touched; only those are choices. */
function migrateV1(d: Record<string, unknown>): WizardOverrides {
  const touched = isRecord(d.touched) ? d.touched : {};
  const own = (flag: unknown, value: unknown) => (flag === true ? value : undefined);
  const words = (value: unknown) => (typeof value === "string" ? value : undefined);
  const overrides = overridesFromSaved({
    template: words(d.template),
    features: d.features,
    theme: own(d.themePicked, d.theme),
    targets: own(touched.targets, d.targets),
    designPrefs: own(touched.design, d.designPrefs),
    uxPrefs: own(touched.ux, d.uxPrefs),
    needs: own(touched.needs, d.needs),
    security: own(touched.security, d.security),
    name: words(d.name),
    // v1 always stored one, so an empty text says nothing about what the user wants.
    description: words(d.description)?.trim() ? words(d.description) : undefined,
    scopeRequirements: words(own(touched.requirements, d.requirements)),
    uiPreferences: words(own(touched.uiPreferences, d.uiPreferences)),
    outputLanguage: words(d.outputLanguage),
  });
  // The idea as typed: parsing it for storage would drop all of it over one refused field.
  return sanitizeOverrides({ ...overrides, idea: d.idea, layoutId: d.layoutId === "auto" ? undefined : d.layoutId });
}

export function loadDraft(
  userId: string,
  now: number = Date.now(),
  storage: DraftStorage | null = defaultStorage(),
): WizardDraft | null {
  if (!storage || !userId) return null;
  let d: unknown;
  try {
    d = JSON.parse(storage.getItem(draftKey(userId)) ?? "null");
  } catch {
    return null;
  }
  if (!isRecord(d)) return null;
  if (d.v !== 1 && !(d.v === DRAFT_VERSION && isRecord(d.overrides))) return null;
  if (typeof d.savedAt !== "number" || now - d.savedAt > DRAFT_TTL_MS || d.savedAt > now + 60_000) return null;
  const isStep = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 7;
  if (!isStep(d.step)) return null;
  return {
    v: DRAFT_VERSION,
    savedAt: d.savedAt,
    step: d.step,
    overrides: d.v === 1 ? migrateV1(d) : sanitizeOverrides(d.overrides),
    visited: Array.isArray(d.visited) ? d.visited.filter(isStep) : [],
  };
}

export function clearDraft(userId: string, storage: DraftStorage | null = defaultStorage()): void {
  if (!storage || !userId) return;
  try {
    storage.removeItem(draftKey(userId));
  } catch {
    // ignore
  }
}
