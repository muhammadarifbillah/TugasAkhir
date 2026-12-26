export const DRAFT_VERSION = 1;
export const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface WizardDraftTouched {
  design?: boolean;
  ux?: boolean;
  needs?: boolean;
  security?: boolean;
  requirements?: boolean;
  uiPreferences?: boolean;
  targets?: boolean;
}

export interface WizardDraft {
  v: typeof DRAFT_VERSION;
  savedAt: number;
  step: number;
  template: string | null;
  features: string[] | null;
  theme: { themeId: string; paletteId: string } | null;
  layoutId: string;
  targets: string[];
  designPrefs?: unknown;
  uxPrefs?: unknown;
  needs?: unknown;
  security?: unknown;
  idea?: unknown;
  name?: string;
  description?: string;
  requirements?: string;
  uiPreferences?: string;
  outputLanguage?: string;
  touched?: WizardDraftTouched;
  themePicked?: boolean;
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

export function saveDraft(userId: string, draft: DraftInput, storage: DraftStorage | null = defaultStorage()): void {
  if (!storage || !userId) return;
  // Whitelist keys so a PAT/token passed by mistake can never reach storage.
  const payload: WizardDraft = {
    v: DRAFT_VERSION,
    savedAt: Date.now(),
    step: draft.step,
    template: draft.template,
    features: draft.features,
    theme: draft.theme,
    layoutId: draft.layoutId,
    targets: draft.targets,
    ...(draft.designPrefs !== undefined ? { designPrefs: draft.designPrefs } : {}),
    ...(draft.uxPrefs !== undefined ? { uxPrefs: draft.uxPrefs } : {}),
    ...(draft.needs !== undefined ? { needs: draft.needs } : {}),
    ...(draft.security !== undefined ? { security: draft.security } : {}),
    ...(draft.idea !== undefined ? { idea: draft.idea } : {}),
    ...(draft.name !== undefined ? { name: draft.name } : {}),
    ...(draft.description !== undefined ? { description: draft.description } : {}),
    ...(draft.requirements !== undefined ? { requirements: draft.requirements } : {}),
    ...(draft.uiPreferences !== undefined ? { uiPreferences: draft.uiPreferences } : {}),
    ...(draft.outputLanguage !== undefined ? { outputLanguage: draft.outputLanguage } : {}),
    ...(draft.touched !== undefined ? { touched: draft.touched } : {}),
    ...(draft.themePicked !== undefined ? { themePicked: draft.themePicked } : {}),
    ...(draft.visited !== undefined ? { visited: draft.visited } : {}),
  };
  try {
    storage.setItem(draftKey(userId), JSON.stringify(payload));
  } catch {
    // Quota or privacy mode: a missing draft must never block the wizard.
  }
}

const str = (v: unknown, max: number): string | undefined => (typeof v === "string" ? v.slice(0, max) : undefined);
const bool = (v: unknown): boolean | undefined => (typeof v === "boolean" ? v : undefined);

export function loadDraft(
  userId: string,
  now: number = Date.now(),
  storage: DraftStorage | null = defaultStorage(),
): WizardDraft | null {
  if (!storage || !userId) return null;
  let raw: string | null;
  try {
    raw = storage.getItem(draftKey(userId));
  } catch {
    return null;
  }
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const d = parsed as Record<string, unknown>;
  if (d.v !== DRAFT_VERSION) return null;
  if (typeof d.savedAt !== "number" || !Number.isFinite(d.savedAt)) return null;
  if (now - d.savedAt > DRAFT_TTL_MS || d.savedAt > now + 60_000) return null;
  if (typeof d.step !== "number" || d.step < 1 || d.step > 7) return null;
  const theme =
    d.theme && typeof d.theme === "object" && typeof (d.theme as Record<string, unknown>).themeId === "string" && typeof (d.theme as Record<string, unknown>).paletteId === "string"
      ? { themeId: String((d.theme as Record<string, unknown>).themeId), paletteId: String((d.theme as Record<string, unknown>).paletteId) }
      : null;
  const features = Array.isArray(d.features) ? d.features.filter((x): x is string => typeof x === "string") : null;
  const targets = Array.isArray(d.targets) ? d.targets.filter((x): x is string => typeof x === "string") : [];
  const visited = Array.isArray(d.visited) ? d.visited.filter((x): x is number => typeof x === "number" && x >= 1 && x <= 7) : [];
  const touchedRaw = d.touched && typeof d.touched === "object" ? (d.touched as Record<string, unknown>) : {};
  const touched: WizardDraftTouched = {
    design: bool(touchedRaw.design),
    ux: bool(touchedRaw.ux),
    needs: bool(touchedRaw.needs),
    security: bool(touchedRaw.security),
    requirements: bool(touchedRaw.requirements),
    uiPreferences: bool(touchedRaw.uiPreferences),
    targets: bool(touchedRaw.targets),
  };
  return {
    v: DRAFT_VERSION,
    savedAt: d.savedAt,
    step: d.step,
    template: str(d.template, 60) ?? null,
    features,
    theme,
    layoutId: str(d.layoutId, 30) ?? "auto",
    targets,
    designPrefs: d.designPrefs,
    uxPrefs: d.uxPrefs,
    needs: d.needs,
    security: d.security,
    idea: d.idea,
    name: str(d.name, 120),
    description: str(d.description, 2000),
    requirements: str(d.requirements, 10000),
    uiPreferences: str(d.uiPreferences, 10000),
    outputLanguage: str(d.outputLanguage, 10),
    touched,
    themePicked: bool(d.themePicked),
    visited,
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
