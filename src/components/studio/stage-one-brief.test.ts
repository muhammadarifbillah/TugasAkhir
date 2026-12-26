import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import id from "@/dictionaries/id.json";
import en from "@/dictionaries/en.json";
import { getWizardHelp, type Dictionary } from "@/lib/i18n";
import { analysisCoverage } from "@/lib/analysis-coverage";
import type { AnalysisProposal, ProposalItem } from "@/lib/stage-one-check";
import { StageOneBrief, proposalText } from "./stage-one-brief";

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
  items: [{ id: "i1", step: "scope", target: "idea.value", value: "Belanja lebih cepat" }],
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

  it.each<[ProposalItem["target"], ProposalItem["value"], string]>([
    ["idea.value", "Belanja lebih cepat", `${id.wizard.idea.value.label}: Belanja lebih cepat`],
    ["roles", "doctor", "Dokter"],
    ["roles", "Kasir", "Kasir"],
    ["dataTags", ["payment", "files"], "Data pembayaran, Berkas unggahan"],
    ["stack", { framework: "Gin" }, `${id.wizard.needs.stack.fields.framework.label}: Gin`],
    ["requirements", "Rotate keys", "Rotate keys"],
  ])("words a suggestion for %s in the interface language", (target, value, text) => {
    expect(proposalText({ id: "i", step: "scope", target, value }, dictId)).toBe(text);
  });

  it("renders English labels when given the English dictionary", async () => {
    const html = await render({}, dictEn);
    expect(html).toContain(dictEn.studio.briefCardTitle);
    expect(html).toContain(dictEn.studio.aiGapButton);
  });
});
