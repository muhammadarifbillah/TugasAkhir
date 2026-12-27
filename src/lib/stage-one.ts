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

/** How Stage 1 describes each type of data in the brief, as "type: description". */
export const DATA_LABELS: Record<string, string> = {
  account: "account data (personal data / PII)",
  contact: "contact details (personal data / PII)",
  payment: "payment data (sensitive financial data)",
  health: "health data (sensitive personal data)",
  identity: "identity documents (sensitive personal data)",
  files: "uploaded files (may contain personal data)",
  location: "location data (personal data)",
  content: "published content (public unless marked private)",
  usage: "usage history (behavioural data)",
};
export const NO_PERSONAL_DATA = "none: no personal data is handled (public)";

export interface BriefChange {
  step: "scope" | "stack" | "security" | "data";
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
