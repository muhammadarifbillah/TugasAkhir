import type { AnalysisProposal } from "./gap-prompt";

export interface AppliedProposal {
  analysis: Record<string, unknown>;
  accepted: string[];
  addedRequirements: string[];
  stackAccepted: boolean;
}

function addUniqueStrings(base: unknown, extra: string[]): string[] {
  const out = Array.isArray(base) ? base.filter((v): v is string => typeof v === "string") : [];
  const seen = new Set(out.map((v) => v.trim().toLowerCase()));
  for (const value of extra) {
    const text = value.trim();
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }
  return out;
}

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string").map((v) => v.trim()).filter(Boolean);
}

/**
 * Merges the accepted proposal items into the Stage 1 analysis without touching
 * the brief items the user wrote. Pure so the accept/ignore rules are testable.
 */
export function applyProposal(
  analysis: Record<string, unknown>,
  proposal: AnalysisProposal,
  acceptIds: readonly string[],
): AppliedProposal {
  const next: Record<string, unknown> = { ...analysis };
  const acceptedSet = new Set(acceptIds);
  const items = proposal.items.filter((item) => acceptedSet.has(item.id));
  const briefItems = Array.isArray(analysis.briefItems)
    ? (analysis.briefItems as unknown[]).filter((v): v is string => typeof v === "string")
    : [];
  const mark = (_id: string, aiKey: string) => {
    const marker = `ai:${aiKey}`;
    if (!briefItems.includes(marker)) briefItems.push(marker);
  };
  const accepted: string[] = [];
  const addedRequirements: string[] = [];
  let stackAccepted = false;
  let reviewChanged = false;

  for (const item of items) {
    accepted.push(item.id);
    if (item.step === "scope") {
      if (typeof item.value === "string") {
        next.summary = item.value;
        mark("summary", "scope");
        reviewChanged = true;
      } else if (Array.isArray(item.value)) {
        next.roles = addUniqueStrings(next.roles, strings(item.value));
        mark("roles", "scope");
        reviewChanged = true;
      } else {
        continue;
      }
    } else if (item.step === "stack") {
      if (!item.value || typeof item.value !== "object" || Array.isArray(item.value)) continue;
      next.recommendedStack = item.value;
      mark("stack", "stack");
      stackAccepted = true;
      reviewChanged = true;
    } else if (item.step === "security") {
      const added = strings(item.value);
      if (added.length === 0) continue;
      const merged = addUniqueStrings(next.securityRequirements, added);
      const previousCount = Array.isArray(next.securityRequirements) ? next.securityRequirements.length : 0;
      next.securityRequirements = merged;
      addedRequirements.push(...merged.slice(previousCount));
      mark("security", "security");
      reviewChanged = true;
    } else if (item.step === "data") {
      const added = strings(item.value);
      if (added.length === 0) continue;
      next.dataClassification = addUniqueStrings(next.dataClassification, added);
      mark("data", "data");
      reviewChanged = true;
    } else {
      accepted.pop();
      continue;
    }
  }

  if (reviewChanged) {
    next.reviewed = false;
    next.briefItems = briefItems;
  }
  delete next.proposal;
  return { analysis: next, accepted, addedRequirements, stackAccepted };
}

export function proposalSummary(proposal: AnalysisProposal): { step: string; kind: string }[] {
  return proposal.items.map((item) => ({ step: item.step, kind: item.kind }));
}
