import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { getStepResultContent, type StepResultContext } from "./step-results";

const source = (path: string) => readFileSync(path, "utf8");

describe("Stage 1 brief card and optional AI proposal UI", () => {
  const brief = source("src/components/studio/stage-one-brief.tsx") + source("src/components/studio/brief-sheet.tsx");
  const edit = source("src/components/studio/stage-one-edit-brief.tsx") + source("src/lib/brief-edit.ts");
  const workspace = source("src/components/studio/studio-workspace.tsx");
  const page = source("src/app/[lang]/studio/[projectId]/[stage]/page.tsx");

  it("renders the brief as a structured dl with edit button, coverage text/icons and review state", () => {
    expect(brief).toContain("s.briefCardTitle");
    expect(brief).toContain("<dl");
    expect(brief).toContain("<dt");
    expect(brief).toContain("s.editBrief");
    expect(brief).toContain("dict.wizard.coverage.status");
    expect(brief).toContain("<StatusIcon");
    expect(brief).toContain("analysisReviewed");
    expect(brief).not.toContain("aiMade");
  });

  it("offers the AI gap button, per-step buttons and no-model settings link", () => {
    expect(brief).toContain("s.aiGapButton");
    expect(brief).toContain("csrfFetch(`/api/projects/${projectId}/analysis`");
    expect(brief).toContain("JSON.stringify(step ? { step } : {})");
    expect(brief).toContain("dict.workspace.askAiForStep");
    expect(brief).toContain("s.noModel");
    expect(brief).toContain("s.addApiKey");
    expect(brief).toContain("href={`/${lang}/settings`}");
    expect(brief).toContain('aria-live="polite"');
    expect(brief).toContain('aria-busy={running !== null}');
    expect(brief).toContain("motion-reduce:animate-none");
    expect(brief).toContain("dict.errors.tryAgain");
    expect(brief).toContain("openProposalSignal");
    expect(brief).toContain("setProposalOpen(true)");
  });

  it("shows the pending proposal banner and a checkbox proposal dialog with nothing ticked", () => {
    expect(brief).toContain("s.pendingProposal");
    expect(brief).toContain("s.openProposal");
    expect(brief).toContain("s.proposalTitle");
    expect(brief).toContain("s.proposalHint");
    expect(brief).toContain("s.proposalFromBrief");
    expect(brief).toContain("new Set<string>()");
    // What was accepted before stays in the draft of the same proposal, but is no longer open.
    expect(brief).toContain("proposal.items.filter((i) => selectedDraft.ids.has(i.id))");
    expect(brief).toContain("s.proposalSave");
    expect(brief).toContain("s.proposalIgnore");
    expect(brief).toContain("/analysis/proposal");
    expect(brief).toContain("JSON.stringify({ proposalId: proposal.id, accept: [...selected] })");
  });

  it("edits the brief through a tabbed dialog reusing wizard steps", () => {
    for (const marker of [
      "DesignStep",
      "UxStep",
      "NeedsStep",
      "SecurityStep",
      "FeaturePickerDialog",
      "IDEA_FIELDS",
      "dict.studio.editBriefHint",
      "csrfFetch(`/api/projects/${projectId}`",
      "description",
      "scopeRequirements",
      "uiPreferences",
      "designPrefs",
      "uxPrefs",
      "security",
      "idea",
    ]) {
      expect(edit, marker).toContain(marker);
    }
    expect(edit.match(/role="tab"/g)?.length).toBe(1);
    expect(edit).toContain("w.stepDesign");
    expect(edit).toContain("w.stepUx");
    expect(edit).toContain("w.stepNeeds");
    expect(edit).toContain("w.stepSecurity");
  });

  it("wires the brief card, review dialog and stack choice labels into the workspace", () => {
    expect(workspace).toContain("<StageOneBrief");
    expect(workspace).toContain("used={!briefUnused}");
    expect(workspace).toContain("waiting={props.briefWaiting ?? null}");
    expect(workspace).toContain("props.analysisCoverage");
    expect(workspace).toContain("props.analysisProposal");
    expect(workspace).toContain("dict.studio.aiMade");
    expect(workspace).toContain("dict.studio.fromChoices");
    expect(workspace).toContain("dict.studio.userStackLabel");
    expect(workspace).toContain("dict.studio.aiStackLabel");
    expect(workspace).toContain("dict.studio.reviewDialogTitle");
    expect(workspace).toContain("dict.studio.markReviewed");
    expect(workspace).toContain("JSON.stringify({ analysisReviewed: true })");
    expect(workspace).toContain("reviewRequired={analysisReviewNeeded}");
    expect(workspace).toContain("externalBusy={analysisStepBusy !== null}");
    expect(workspace).toContain("onBusyChange={setBriefCardBusy}");
    expect(workspace).toContain('data.code === "REVIEW_REQUIRED"');
    expect(workspace).toContain("getStepResultContent(s.id");
    expect(workspace).not.toContain("sendPrompt(\n                              \"Run the stage analysis");
  });

  it("opens a brief-based project on its sheet, and leaves platforms and an open stack to the brief", () => {
    // Without a stack the stage used to open on the chat, with the sheet out of sight.
    expect(workspace).toContain("? briefFirst || !!props.analysisStack?.recommendedStack");
    expect(workspace).toMatch(/\{!briefFirst && \(\s*<div[\s\S]{0,400}dict\.studio\.targetsTitle/);
    expect(workspace).toMatch(/\{\(!briefFirst \|\| \(!briefUnused && analysisInfo\?\.recommendedStack\)\) && \(\s*<div[\s\S]{0,400}dict\.studio\.stackTitle/);
    // Without an AI model the bar leads to the same question as the card; the eye of an empty step leads to the brief.
    expect(workspace).toContain('briefFirst && props.hasModel === false && currentStep?.id === "stack"');
    expect(workspace).toContain("onClick: openStackChoice }");
    // On the tab the dialog belongs to, as the review dialog does.
    expect(workspace).toMatch(/function openStackChoice\(\) \{\s*setCenterTab\("workspace"\);\s*setMobileTab\("chat"\);\s*setEditBriefSignal\(\{ tab: "needs", field: STACK_FIELD \}\);/);
    expect(workspace).toContain("briefUnused ? { analysisInfo: null, emptyText: dict.studio.briefSheet.noResult }");
    expect(workspace).toContain("onOpenStep={openStepResult}");
    // A field that only appears with the same update is focused after React has drawn it, not a frame later.
    expect(workspace).toMatch(/function focusAfter\([^)]*\) => void, id: string\) \{\s*flushSync\(show\);\s*document\.getElementById\(id\)\?\.focus\(\);/);
    for (const field of ["chat-input", "use-brief"]) expect(workspace).toContain(`}, "${field}");`);
    // The AI routes refuse an unused brief.
    expect(workspace).toContain("props.hasModel === false || briefUnused)");
  });

  it("says what to do first in the result of every empty sub-step", () => {
    const context = (emptyText?: string) => ({ dict: id as unknown as Dictionary, stageCode: "analysis", label: "x", analysisInfo: null, dataClassification: [], recommendations: [], emptyText }) as unknown as StepResultContext;
    for (const step of ["scope", "stack", "security", "data", "recommendations"]) {
      const { overview, visual } = getStepResultContent(step, context(id.studio.briefSheet.noResult));
      for (const part of [overview, visual]) expect(renderToStaticMarkup(part), step).toContain("Gunakan brief");
    }
    expect(renderToStaticMarkup(getStepResultContent("scope", context()).overview)).toContain(id.workspace.noResult);
  });

  it("passes brief, coverage, proposal, review state, model availability and help from the server page", () => {
    for (const marker of [
      // Both only when a change waits: it needs every dictionary.
      'stage === "analysis" && analysis?.briefPending === true ? waitingBrief(',
      "analysisCoverage(",
      "hasUsableModel(",
      "getWizardHelp(",
      "briefUsed={briefIsUsed(analysis)}",
      "briefWaiting={briefWaiting}",
      "analysisCoverage={coverage}",
      "analysisProposal={analysisProposal}",
      "analysisReviewed={analysis?.reviewed !== false}",
      "hasModel={hasModel}",
      "wizardHelp={wizardHelp}",
      "decidedByUser",
      "aiStack",
      "basis: r.basis",
    ]) {
      expect(page, marker).toContain(marker);
    }
  });

  it("uses localized Indonesian labels for review, proposal and catalog states", () => {
    expect(id.studio.reviewStage1).toBe("Tinjau hasil Tahap 1");
    expect(id.studio.markReviewed).toBe("Sudah saya tinjau");
    expect(id.studio.proposalSave).toBe("Simpan pilihan");
    expect(id.studio.proposalIgnore).toBe("Abaikan semua");
    expect(id.studio.aiGapButton).toBe("Lengkapi kekurangan dengan AI");
    expect(id.studio.selectedRecsHint).toBe("Centang opsional, dipakai sebagai konteks AI");
    expect(id.studio.catalogBasis).toBe("Dari katalog");
  });
});
