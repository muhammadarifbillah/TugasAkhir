import { sanitizePrompt } from "./sanitize";
import { severityRank } from "./severity";

const STEP_BY_TASK: Record<string, Partial<Record<string, string[]>>> = {
  analysis: {
    "PO.1.1": ["scope"],
    "PO.1.2": ["security", "data"],
    "PO.3.1": ["stack"],
    "PO.4.1": ["recommendations"],
    "PW.1.1": ["stack"],
    "PW.4.1": ["security"],
    "PW.5.1": ["security"],
    "PS.1.1": ["security"],
  },
  design: {
    "PW.1.1": ["ui", "diagram"],
    "PW.1.2": ["schema"],
    "PW.1.3": ["architecture", "stride"],
    "PW.2.1": ["schema"],
  },
  development: {
    "PW.4.1": ["frontend", "scaffold"],
    "PW.4.2": ["recommendations"],
    "PW.5.1": ["antiInjection"],
    "PW.6.1": ["scaffold"],
    "PW.6.2": ["scaffold"],
    "PS.1.1": ["secrets", "auth"],
  },
  testing: {
    "PW.7.1": ["recommendations"],
    "PW.7.2": ["recommendations"],
    "PW.8.1": ["remediation"],
    "PW.8.2": ["remediation"],
    "RV.1.1": ["owasp"],
    "RV.1.2": ["owasp"],
    "RV.2.1": ["score"],
    "RV.2.2": ["score"],
  },
  handover: {
    "PW.9.1": ["manual"],
    "PW.9.2": ["checklist"],
    "PS.2.1": ["recommendations"],
    "PS.3.1": ["checklist"],
    "PS.3.2": ["export"],
    "RV.3.1": ["compliance"],
    "RV.3.4": ["compliance"],
  },
};

/** Sub-step ids a NIST task belongs to for a stage; unknown tasks map to none. */
export function recommendationStep(nistTask: string | null | undefined, stageCode: string): string[] {
  if (!nistTask) return [];
  return STEP_BY_TASK[stageCode]?.[nistTask] ?? [];
}

const INNOVATION_PREFIX = "[innovation]";

export function splitInnovation(title: string): { innovation: boolean; title: string } {
  const trimmed = title.trim();
  if (trimmed.toLowerCase().startsWith(INNOVATION_PREFIX)) {
    return { innovation: true, title: trimmed.slice(INNOVATION_PREFIX.length).trim() };
  }
  return { innovation: false, title };
}

/** A finding of the AI check that weighs too much to stand among the ideas. Rows of the former catalog are not from the AI. */
export function isSeriousFinding(rec: { title: string; severity: string; basis?: readonly string[] }): boolean {
  return severityRank(rec.severity) <= severityRank("high") && !splitInnovation(rec.title).innovation && !rec.basis?.includes("catalog");
}

export interface AppliedRec {
  title: string;
  content: string;
  isApplied: boolean;
  severity?: string;
  stageCode?: string;
}

/** How many checked Stage 1 recommendations the later stages take into account. */
export const MAX_APPLIED_RECS = 20;

/** Checked Stage 1 recommendations only, the most serious first (300 chars each), sanitized for the prompt. */
export function appliedRecommendationsContext(recs: readonly AppliedRec[]): string {
  const chosen = recs
    .filter((r) => r.isApplied && r.stageCode === "analysis")
    .sort((a, b) => severityRank(a.severity) - severityRank(b.severity))
    .slice(0, MAX_APPLIED_RECS)
    .map((r) => `- ${r.title}: ${r.content.slice(0, 300)}`);
  if (chosen.length === 0) return "";
  return `User-selected recommendations (optional, treat as preferences):\n${sanitizePrompt(chosen.join("\n"))}`;
}
