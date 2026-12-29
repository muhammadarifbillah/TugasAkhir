export const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
/** The filled-in texts of a list, or of a single value. */
export const strings = (value: unknown): string[] => (Array.isArray(value) ? value : [value]).filter((v): v is string => typeof v === "string" && v !== "");

/** Whether Stage 1 belongs to a wizard brief; projects from before the brief have no source. */
export function isBriefFirst(analysis: unknown): boolean {
  return typeof record(analysis).source === "string";
}

/** Whether that brief fills Stage 1. Projects from before the "use brief" button never stored it, and count as used. */
export function briefIsUsed(analysis: unknown): boolean {
  return isBriefFirst(analysis) && record(analysis).briefUsed !== false;
}

/** Why the chat of a Stage 1 with a brief refuses a message: it has no plans or builds, and nothing to talk about before the brief is used. */
export function briefChatError(brief: "used" | "unused" | undefined, turn?: "plan" | "build"): { error: string; code: string } | null {
  if (brief && turn) return { error: "Stage 1 has no plans or builds. Its chat answers and suggests.", code: "NO_PLAN_IN_STAGE_ONE" };
  return brief === "unused" ? { error: "Use the brief first.", code: "BRIEF_NOT_USED" } : null;
}

/** What Stage 1 consists of: the approval dialog shows all of it, and the approval is for exactly this. */
export interface StageOneContent {
  summary: string;
  roles: string[];
  recommendedStack: Record<string, unknown> | null;
  securityRequirements: string[];
  dataClassification: string[];
}

export interface BriefChange {
  step: "scope" | "stack" | "security" | "data";
  /**
   * The field it is about, by its path in ResolvedWizard.meta; `added` and `removed` then hold ids where it has options.
   * "summary" is the whole text of the scope. Without a part they are texts.
   */
  part?: string;
  /** The code of the language in which texts of this sub-step are written again without saying anything else. */
  rewritten?: string;
  added: string[];
  removed: string[];
}

/** A changed brief that Stage 1 does not follow yet. */
export interface WaitingBrief {
  /** Whether the Stage 1 it waits beside was approved; one that a brief nobody could read left behind was not. */
  approved: boolean;
  /** What applying it would change now; null when the brief cannot be read. */
  changes: BriefChange[] | null;
}

const SHOWN: [BriefChange["step"], (analysis: Record<string, unknown>) => string[]][] = [
  ["scope", (a) => [...strings(a.summary), ...strings(a.roles)]],
  ["stack", (a) => Object.entries(record(a.recommendedStack)).flatMap(([field, value]) => strings(value).map((v) => `${field}: ${v}`))],
  ["security", (a) => strings(a.securityRequirements)],
  ["data", (a) => strings(a.dataClassification)],
];

/** What differs between two Stage 1 results per sub-step; the order of a list is not a change. */
export function briefChanges(before: Record<string, unknown>, after: Record<string, unknown>): BriefChange[] {
  return SHOWN.flatMap(([step, shown]) => {
    const [from, to] = [shown(before), shown(after)];
    const added = to.filter((v) => !from.includes(v));
    const removed = from.filter((v) => !to.includes(v));
    return added.length + removed.length > 0 ? [{ step, added, removed }] : [];
  });
}
