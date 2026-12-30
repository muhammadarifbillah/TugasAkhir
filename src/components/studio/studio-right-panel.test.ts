import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import id from "@/dictionaries/id.json";
import { ToastProvider } from "@/components/ui/toast";
import type { Dictionary } from "@/lib/i18n";
import { TestingResults } from "./stage-results";
import { StudioRightPanel, type StudioRightPanelProps } from "./studio-right-panel";

const dict = id as unknown as Dictionary;
const noop = () => {};

const recs: StudioRightPanelProps["recommendations"] = [
  { id: "r1", category: "c", severity: "high", title: "Rec open", content: "Body open", suggestedCode: null, filePath: null, isApplied: false, nistControl: null },
  { id: "r2", category: "c", severity: "low", title: "Rec done", content: "Body done", suggestedCode: null, filePath: null, isApplied: true, nistControl: null },
];

const render = (
  tab: StudioRightPanelProps["tab"],
  readOnlyNote: string | null,
  stageCode = "testing",
  recommendations: StudioRightPanelProps["recommendations"] = [],
) =>
  renderToStaticMarkup(
    createElement(
      ToastProvider,
      // children arrive as the third argument; the cast only satisfies the required prop type.
      { dismissLabel: "x" } as ComponentProps<typeof ToastProvider>,
      createElement(StudioRightPanel, {
        dict,
        lang: "id",
        projectId: "p1",
        projectStageId: "ps1",
        stage: { code: stageCode, nistGroups: [], nistTasks: [], isoControls: [] },
        secureParams: [],
        scoreInfo: {} as StudioRightPanelProps["scoreInfo"],
        recommendations,
        hasCode: true,
        isCodeStage: true,
        tab,
        onTabChange: noop,
        error: null,
        onDismissError: noop,
        onToggleApplied: noop,
        onApplyRecommendation: async () => true,
        onAutoFix: noop,
        onEditRecommendation: noop,
        onFixAll: noop,
        fixingAll: false,
        fixProgress: null,
        onOpenFile: noop,
        findingsCount: 3,
        onOpenFindings: noop,
        onClose: noop,
        readOnlyNote,
        onStageLocked: noop,
      }),
    ),
  );

const results = (readOnlyNote: string | null, audit: Record<string, unknown>[] = []) =>
  renderToStaticMarkup(
    createElement(
      ToastProvider,
      { dismissLabel: "x" } as ComponentProps<typeof ToastProvider>,
      createElement(TestingResults, {
        dict, projectId: "p1", hasCode: true, findingsCount: 3, audit, fixed: null, readOnlyNote,
        onOpenFile: noop, onFixFinding: noop, onFixAllWithAi: noop, onScanComplete: noop, onFindingsCountChange: noop, onStageLocked: noop,
      }),
    ),
  );

describe("the findings of Testing", () => {
  it("are in the middle, with the scan, also on a completed stage (the scan route accepts a rescan)", () => {
    expect(results(null)).toContain(dict.studio.scanRun);
    const html = results(id.workspace.stageReadOnly);
    expect(html).toContain(dict.studio.scanRun);
    expect(html).toContain(id.workspace.stageReadOnly.replace(/"/g, "&quot;"));
  });

  it("say how many hold the stage, and list those of the AI audit", () => {
    const html = results(null, [{ title: "Kunci di kode", severity: "critical", description: "d", file: "a.ts" }, { title: "Teks pucat", severity: "low", description: "d" }]);
    expect([...html.matchAll(/<dd[^>]*>(\d+)<\/dd>/g)].map((m) => m[1])).toEqual(["3", "2", "1"]);
    expect(html).toContain("Kunci di kode");
    expect(html).toContain(dict.workspace.findingHolds);
    expect(results(null)).toContain(dict.studio.results.noAudit);
  });

  it("are only counted in the panel, which leads to them and shows the score once", () => {
    const html = render("findings", null);
    expect(html).not.toContain(dict.studio.scanRun);
    expect(html).toContain(dict.studio.results.openFindings);
    expect(html).toContain("Temuan pemindai: 3.");
  });
});

describe("StudioRightPanel recommendations", () => {
  it("offers the applied toggle and edit control while the stage is open", () => {
    const html = render("recommendations", null, "testing", recs);
    expect(html).toContain("aria-pressed");
    expect(html).toContain(`aria-label="${dict.studio.editRecommendation}"`);
  });

  it("keeps the text and the applied state but drops the controls on a completed stage", () => {
    const html = render("recommendations", id.workspace.stageReadOnly, "testing", recs);
    expect(html).not.toContain("aria-pressed");
    expect(html).not.toContain(`aria-label="${dict.studio.editRecommendation}"`);
    expect(html).not.toContain(dict.studio.applyFix);
    expect(html).toContain("Rec open");
    expect(html).toContain("Body done");
    expect(html).toContain(dict.workspace.applied);
  });

  it("marks an unapplied recommendation as not applied, without an applied badge, on a completed stage", () => {
    const html = render("recommendations", id.workspace.stageReadOnly, "testing", [recs[0]]);
    expect(html).toContain(dict.workspace.notApplied);
    expect(html).not.toContain("success-surface");
  });
});

describe("StudioRightPanel outside Pengujian", () => {
  it("never offers the scan or fix actions and says where they live", () => {
    for (const code of ["analysis", "design", "development", "handover"]) {
      const html = render("findings", null, code);
      expect(html).not.toContain(dict.studio.scanRun);
      expect(html).not.toContain(dict.workspace.fixAllWithAi);
      expect(html).toContain(id.workspace.scanOnlyTesting.replace("{stage}", id.stages.testing.name).replace(/&/g, "&amp;"));
    }
  });
});
