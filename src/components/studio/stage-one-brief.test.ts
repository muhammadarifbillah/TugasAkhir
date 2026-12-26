import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import id from "@/dictionaries/id.json";
import en from "@/dictionaries/en.json";
import { getWizardHelp, type Dictionary } from "@/lib/i18n";
import { analysisCoverage } from "@/lib/analysis-coverage";
import type { AnalysisProposal } from "@/lib/gap-prompt";
import { StageOneBrief } from "./stage-one-brief";

const dictId = id as unknown as Dictionary;
const dictEn = en as unknown as Dictionary;

const brief = {
  template: "marketplace",
  features: ["cartCheckout"],
  theme: null,
  targets: ["web"],
  needs: null,
  designPrefs: null,
  uxPrefs: null,
  security: null,
  idea: { problem: "Sulit berbelanja" },
  name: "Toko Uji",
  description: "Toko online untuk komunitas lokal.",
  scopeRequirements: "Pembeli bisa checkout.",
  uiPreferences: "",
  outputLanguage: "id",
};

const briefView = [
  { id: "general", title: "Umum", rows: [{ key: "name", label: "Nama", value: "Toko Uji" }] },
];

const proposal: AnalysisProposal = {
  id: "p1",
  createdAt: "2026-01-01T00:00:00.000Z",
  items: [{ id: "i1", step: "scope", kind: "fill", value: "Ringkasan usulan AI" }],
};

async function render(
  overrides: Partial<Parameters<typeof StageOneBrief>[0]> = {},
  dict: Dictionary = dictId,
) {
  const help = await getWizardHelp("id");
  return renderToStaticMarkup(
    createElement(StageOneBrief, {
      lang: "id",
      dict,
      help,
      projectId: "p1",
      readOnly: false,
      hasModel: true,
      briefView,
      coverage: analysisCoverage(null, 0),
      proposal: null,
      analysisReviewed: false,
      brief,
      onRefresh: () => {},
      onSaved: () => {},
      ...overrides,
    }),
  );
}

describe("StageOneBrief rendered card", () => {
  it("shows the brief card, review state, missing coverage and AI actions", async () => {
    const html = await render();
    expect(html).toContain(dictId.studio.briefCardTitle);
    expect(html).toContain(dictId.studio.notReviewed);
    expect(html).toContain("<dl");
    expect(html).toContain("Toko Uji");
    expect(html).toContain(dictId.studio.editBrief);
    expect(html).toContain(dictId.studio.aiGapButton);
    expect(html).toContain(dictId.studio.catalogReco);
    expect(html).toContain(dictId.studio.catalogStack);
    expect(html).toContain(dictId.wizard.coverage.status.needsAi);
  });

  it("opens for a new project whose brief is not used yet, with nothing filled in", async () => {
    const analysis = { source: "brief", briefUsed: false, reviewed: false, briefItems: [] };
    const html = await render({ coverage: analysisCoverage({ analysis }, 0) });
    expect(html).toContain(dictId.studio.editBrief);
    expect(html.split(dictId.wizard.coverage.status.needsAi)).toHaveLength(6);
  });

  it("points to Settings and disables AI when no model is configured", async () => {
    const html = await render({ hasModel: false });
    expect(html).toContain(dictId.studio.noModel);
    expect(html).toContain(dictId.studio.addApiKey);
    expect(html).toContain("/id/settings");
    expect(html).toContain(dictId.studio.aiGapButton);
    expect(html).toContain('disabled=""');
  });

  it("shows a pending proposal banner and reviewed state", async () => {
    const html = await render({ proposal, analysisReviewed: true });
    expect(html).toContain(dictId.studio.pendingProposal);
    expect(html).toContain(dictId.studio.openProposal);
    expect(html).toContain(dictId.studio.reviewed);
  });

  it("renders English labels when given the English dictionary", async () => {
    const html = await render({}, dictEn);
    expect(html).toContain(dictEn.studio.briefCardTitle);
    expect(html).toContain(dictEn.studio.aiGapButton);
  });
});
