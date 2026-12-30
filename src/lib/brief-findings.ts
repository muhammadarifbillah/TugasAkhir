/** What contradicts itself or is still empty in a stored brief, by the wizard's own rules and without AI. */
import { editBrief, type EditBriefProject, type SectionId } from "./brief-edit";
import { ideaDraft } from "./detail-drafts";
import { fmt } from "./format";
import type { Dictionary } from "./i18n";
import { fieldLabel, warningText } from "./wizard-detail";
import { overridesFromSaved, type WizardStep, type WizardWarningCode } from "./wizard-model";

/** A tab of the Edit brief dialog. */
export type BriefTab = "details" | SectionId;

export interface BriefFinding {
  id: WizardWarningCode | "idea.problem" | "idea.audience" | "idea.auto" | "stack";
  /** "check": filled in by the app, and nobody has said that it is right. */
  kind: "conflict" | "missing" | "check";
  /** The wizard's own sentence for a conflict, the name of the empty field for something missing. */
  text: string;
  /** Where it is solved. */
  tab: BriefTab;
}

/** Without a stack Stage 1 cannot be approved, so that comes before everything the user may leave. */
export const isBlocking = ({ id }: BriefFinding) => id === "stack" || id === "emptyStack";

export function findingText({ id, kind, text }: BriefFinding, dict: Dictionary): string {
  const f = dict.studio.findings;
  return kind !== "missing" ? text : id === "stack" ? f.missingStack : fmt(f.missing, { name: text });
}

const STEP_SECTIONS: Partial<Record<WizardStep, SectionId>> = { 3: "design", 4: "ux", 5: "needs", 6: "security" };

export function briefFindings(project: EditBriefProject, dict: Dictionary): BriefFinding[] {
  const saved = overridesFromSaved(project, [dict]);
  const conflicts = editBrief(project, saved, saved, dict).view.warnings.flatMap((warning): BriefFinding[] => {
    const tab = STEP_SECTIONS[warning.step];
    // Without stored choices the section holds suggestions, which the user never made.
    return tab && saved[tab] ? [{ id: warning.code, kind: "conflict", text: warningText(dict, warning), tab }] : [];
  });
  const idea = (["problem", "audience"] as const)
    .filter((field) => !saved.idea?.[field]?.trim())
    .map((field): BriefFinding => ({ id: `idea.${field}`, kind: "missing", text: fieldLabel(dict, `idea.${field}`), tab: "details" }));
  const draft = ideaDraft({ ...project, uxPrefs: project.uxPrefs }, dict);
  const untouched = (["problem", "audience"] as const).some((field) => draft[field] && saved.idea?.[field]?.trim() === draft[field]);
  const check: BriefFinding[] = untouched ? [{ id: "idea.auto", kind: "check", text: dict.studio.findings.ideaAuto, tab: "details" }] : [];
  // An own stack that is empty is already among the conflicts.
  const stack: BriefFinding[] =
    saved.needs?.stack?.mode === "custom" ? [] : [{ id: "stack", kind: "missing", text: dict.wizard.coverage.stack, tab: "needs" }];
  return [...conflicts, ...idea, ...check, ...stack];
}
