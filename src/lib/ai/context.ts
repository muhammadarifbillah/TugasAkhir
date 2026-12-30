import { storedRequirementItems, type RequirementItem } from "@/lib/requirement-id";
import { isBriefFirst, record, strings } from "@/lib/stage-one";

/**
 * Builds the `{{PROJECT_CONTEXT}}` payload from the project's accumulated spec.
 *
 * `globalSpec` is that of a project after `withStackInForce`. Three blobs already reach the model another way and must not be
 * repeated here:
 * - `codeArtifacts` is injected via `{{LATEST_CODE}}` (summarised separately),
 * - `design.designScreens` is injected via the approved-design reference,
 * - `analysis.scopeValues` says what `analysis.summary` says.
 *
 * Leaving them in would duplicate large HTML/code strings and truncate the rest
 * of the context mid-document, reducing fidelity for every other field.
 *
 * Stage 1 comes first: the prompt cuts a long context at its end, and every later stage builds on what was approved there.
 *
 * Suggestions for Stage 1 that nobody took are no part of the project either, and `named` are the requirements the same
 * prompt lists by itself (see approvedRequirements).
 */
export function projectContext(globalSpec: unknown, named: readonly RequirementItem[] = []): unknown {
  if (!globalSpec || typeof globalSpec !== "object" || Array.isArray(globalSpec)) {
    return globalSpec ?? null;
  }
  const spec = { ...(globalSpec as Record<string, unknown>) };
  delete spec.codeArtifacts;
  if (spec.design && typeof spec.design === "object" && !Array.isArray(spec.design)) {
    const design = { ...(spec.design as Record<string, unknown>) };
    delete design.designScreens;
    spec.design = design;
  }
  if (spec.analysis && typeof spec.analysis === "object" && !Array.isArray(spec.analysis)) {
    const analysis = { ...(spec.analysis as Record<string, unknown>) };
    delete analysis.scopeValues;
    if (isBriefFirst(analysis)) delete analysis.proposal;
    if (named.length > 0) {
      const without = (texts: unknown, said: readonly string[]) => strings(texts).filter((text) => !said.includes(text));
      const said = named.map((it) => it.text);
      const added = record(analysis.additions);
      const left = {
        securityRequirements: without(analysis.securityRequirements, said),
        requirementItems: storedRequirementItems(analysis).filter((it) => !said.includes(it.text)),
        additions: [...without(added.requirements, said), ...without(added.data, strings(analysis.dataClassification))],
      };
      for (const [key, rest] of Object.entries(left)) {
        if (rest.length > 0) analysis[key] = rest;
        else delete analysis[key];
      }
    }
    delete spec.analysis;
    return { analysis, ...spec };
  }
  return spec;
}

/** Max characters of the approved requirements in a prompt; every control and check of the catalog takes about 7,000. */
const MAX_REQUIREMENT_CHARS = 20000;
const MAX_ROLE_AND_DATA_CHARS = 6000;
const MAX_CUT_IDS = 100;

/** The entries whose lines fit, and the others. Quoted, so that a text cannot pass for a part of the prompt. */
function fitting<T>(entries: readonly T[], lineOf: (entry: T) => string, max: number) {
  const lines: string[] = [];
  const shown: T[] = [];
  const left: T[] = [];
  let used = 0;
  for (const entry of entries) {
    const line = lineOf(entry);
    if (used + line.length > max) {
      left.push(entry);
      continue;
    }
    lines.push(line);
    shown.push(entry);
    used += line.length;
  }
  return { lines, shown, left };
}

/** The requirements of a brief-based Stage 1 with their ids, for a prompt that must not lose one to a long design. */
export function approvedRequirements(analysis: unknown): { lines: string[]; shown: RequirementItem[] } {
  const items = isBriefFirst(analysis) ? storedRequirementItems(record(analysis)) : [];
  const { lines, shown, left } = fitting(items, ({ id, text }) => `- ${id}: ${JSON.stringify(text)}`, MAX_REQUIREMENT_CHARS);
  if (left.length > 0) {
    const ids = left.slice(0, MAX_CUT_IDS).map((it) => it.id);
    if (left.length > MAX_CUT_IDS) ids.push(`and ${left.length - MAX_CUT_IDS} more`);
    lines.push(`=== REQUIREMENTS CUT HERE ===\n${left.length} more requirement(s) exist whose text is not shown: ${ids.join(", ")}.`);
  }
  return { lines, shown };
}

/** The roles and the types of data of a brief-based Stage 1, for a prompt without the project context or where it can be cut. */
export function approvedRolesAndData(analysis: unknown): string[] {
  const { roles, dataClassification } = isBriefFirst(analysis) ? record(analysis) : {};
  const entries = [...strings(roles).map((text) => ["User role", text]), ...strings(dataClassification).map((text) => ["Data", text])];
  const { lines, left } = fitting(entries, ([kind, text]) => `- ${kind}: ${JSON.stringify(text)}`, MAX_ROLE_AND_DATA_CHARS);
  if (left.length > 0) lines.push(`${left.length} more exist that are not shown.`);
  return lines;
}
