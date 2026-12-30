import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { getStepResultContent, type StepResultContext } from "./step-results";

const source = (path: string) => readFileSync(path, "utf8");

describe("Stage 1 brief card and optional AI proposal UI", () => {
  const brief = source("src/components/studio/stage-one-brief.tsx") + source("src/components/studio/brief-sheet.tsx");
  const check = source("src/components/studio/use-stage-one-check.ts");
  const panel = source("src/components/studio/stage-one-findings.tsx");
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

  it("offers the AI check, per-step buttons and no-model settings link", () => {
    expect(check).toContain("csrfFetch(`/api/projects/${projectId}/analysis`");
    expect(check).toContain("JSON.stringify(step ? { step } : {})");
    expect(check).toContain("signal: controller.signal");
    expect(brief).toContain("dict.workspace.askAiForStep");
    expect(panel).toContain("s.noModel");
    expect(panel).toContain("href={`/${lang}/settings`}");
    expect(panel).toContain("motion-reduce:animate-none");
    // The prompt and every dictionary come with it.
    for (const client of [brief, panel, source("src/components/studio/stage-one-approval.tsx")]) expect(client).not.toMatch(/import (?!type )[^;]*from "@\/lib\/(?:stage-one-check|analysis-seed)"/);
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
    expect(workspace).toContain("canFill={props.briefCanFill}");
    // The AI cannot fill what only the brief can, so the bar leads to the sheet.
    expect(workspace).toContain("briefUnused || props.briefCanFill ? dict.studio.briefSheet.nextUse : dict.studio.briefSheet.nextPending");
    expect(workspace).toContain("props.analysisCoverage");
    expect(workspace).toContain("props.analysisProposal");
    expect(workspace).toContain("dict.studio.aiMade");
    expect(workspace).toContain("dict.studio.fromChoices");
    expect(workspace).toContain("dict.studio.userStackLabel");
    expect(workspace).toContain("dict.studio.aiStackLabel");
    expect(workspace).toContain("reviewRequired={analysisReviewNeeded}");
    // The palette and a refused completion open the one approval dialog; the bar leads to the part of the page with its button.
    expect(workspace.match(/setApproveSignal\(\{\}\)/g)).toHaveLength(2);
    expect(workspace).toContain("onReview={openApproval}");
    expect(workspace).toMatch(/data\?\.code === "REVIEW_REQUIRED"\) \{\s*setApproveSignal\(\{\}\)/);
    expect(workspace).toContain("check={stageOneCheck}");
    expect(workspace).toMatch(/if \(briefAiBusy\) return;\s*openFindings\(\);\s*void stageOneCheck\.run\(stepId\);/);
    expect(workspace).toContain("onBusyChange={setBriefCardBusy}");
    expect(workspace).toContain("stepContent={stepContent}");
    // Nothing completes or approves the stage before the last decision is sent.
    expect(workspace.match(/(?:completing|busy)=\{completing \|\| briefCardBusy\}/g)).toHaveLength(2);
    expect(workspace).toContain("canComplete && !briefCardBusy && !(briefFirst && props.briefWaiting)");
    // Findings and extra suggestions have one place, whatever leads there.
    expect(workspace).toContain('if (briefFirst && !briefUnused && id === "recommendations") openFindings();');
    expect(workspace).toContain("recommendationsInFindings={briefFirst}");
    // No offer of AI help for a part the brief has filled in.
    expect(workspace).toContain("(pending.length > 0 || briefFirst ? pending : stepRows)");
    // Only while there is an approval that another language would end.
    expect(workspace).toContain("briefFirst && !briefUnused && props.analysisReviewed !== false && !stageLocked ? dict.studio.outputLanguageApproved : null");
    expect(workspace).toContain('aria-describedby={languageNote ? "studioOutputLanguage-note" : undefined}');
    // A tick that is not saved says why.
    expect(workspace).toMatch(/isApplied: next[\s\S]{0,300}aiErrorText\(data \?\? \{\}, stageOneReasons\(dict\), dict\.studio\.requestFailed\)/);
    expect(workspace).not.toContain("sendPrompt(\n                              \"Run the stage analysis");
  });

  it("opens a brief-based project on its sheet, and leaves platforms and an open stack to the brief", () => {
    // Without a stack the stage used to open on the chat, with the sheet out of sight.
    expect(workspace).toContain("? briefFirst || !!props.analysisStack?.recommendedStack");
    expect(workspace).toMatch(/\{!briefFirst && \(\s*<div[\s\S]{0,400}dict\.studio\.targetsTitle/);
    // What the parts of a brief-based Stage 1 hold is not shown a second time below them.
    expect(workspace).toMatch(/\{!briefFirst && \(\s*<div[\s\S]{0,400}dict\.studio\.stackTitle/);
    for (const list of ["analysisInfo?.securityRequirements", "props.analysisDataClassification.length > 0"]) expect(workspace).toContain(`{!briefFirst && ${list}`);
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
    // The empty chat leads to the brief as well, instead of asking for a description of the site.
    expect(workspace).toContain("briefFirst ? dict.studio.briefSheet.chatEmpty : dict.studio.analysisEmpty");
    expect(id.studio.briefSheet.chatEmpty).toContain(`tab ${id.workspace.tabResultsOnly} `);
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
      "analysisAdditions={{",
      "analysisCheckedAt={",
      "analysisFingerprint={stageOneFingerprint(project)}",
      "basisNames: isBriefFirst(analysis) ? basisNames(dict, project.template, r.basis) : undefined",
      "analysisReviewed={!analysisReviewRequired(globalSpec)}",
      "briefCanFill={briefCanFill}",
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
    expect(id.studio.reviewDialogTitle).toBe("Sahkan Tahap 1 sebagai acuan");
    expect(id.studio.markReviewed).toBe("Sahkan sebagai acuan");
    expect(id.studio.reviewed).toBe("Disahkan");
    expect(id.studio.findings.restIgnored).toBe("{n} usulan dan saran tidak dipakai.");
    expect(id.studio.findings.check).toBe("Periksa dengan AI");
    expect(id.studio.findings.outdated).toBe("Brief berubah sejak pemeriksaan terakhir.");
    for (const label of [id.studio.stageSteps.recommendations, id.stages.analysis.steps.recommendations.label]) expect(label).toBe("Temuan & saran tambahan");
    // The other stages, and a Stage 1 without a brief, keep theirs.
    for (const label of [id.studio.stageOneRecommendations.label, id.stages.design.steps.recommendations.label]) expect(label).toContain("Rekomendasi");
    expect(workspace).toContain('if (isAnalysis && !briefFirst && id === "recommendations") return dict.studio.stageOneRecommendations;');
    expect(id.studio.selectedRecsHint).toBe("Centang opsional, dipakai sebagai konteks AI");
    expect(id.studio.catalogBasis).toBe("Dari katalog");
  });
});
