import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import id from "@/dictionaries/id.json";
import en from "@/dictionaries/en.json";
import { getWizardHelp, type Dictionary } from "@/lib/i18n";
import { analysisCoverage } from "@/lib/analysis-coverage";
import { fmt } from "@/lib/format";
import type { AnalysisProposal, ProposalItem } from "@/lib/stage-one-check";
import { StageOneBrief } from "./stage-one-brief";
import { proposalText } from "@/lib/proposal-text";

const dictId = id as unknown as Dictionary;
const dictEn = en as unknown as Dictionary;
const sheet = dictId.studio.briefSheet;
const findings = dictId.studio.findings;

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
      used: true,
      waiting: null,
      coverage: analysisCoverage(null, 0),
      proposal: null,
      additions: { requirements: [], data: [] },
      recommendations: [],
      recommendationError: null,
      checkedAt: null,
      fingerprint: "f1",
      check: { running: null, outcome: null, run: async () => {}, cancel: null, clear: () => {} },
      analysisReviewed: false,
      brief,
      nextStage: "Desain",
      stepContent: (step) => ({ title: step, overview: null, visual: null, raw: null }),
      onRefresh: () => {},
      onSaved: () => {},
      onOpenStep: () => {},
      onToggleRecommendation: () => {},
      onComplete: () => {},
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
    expect(html).toContain(findings.check);
    // Stage 1 can be finished without AI, so an empty part does not "need" it.
    expect(html).not.toContain(dictId.wizard.coverage.status.needsAi);
    expect(html).toContain(dictId.wizard.notFilled);
  });

  it("shows only the sheet for a new project whose brief is not used yet", async () => {
    const analysis = { source: "brief", briefUsed: false, reviewed: false, briefItems: [] };
    const html = await render({ used: false, proposal, hasModel: false, coverage: analysisCoverage({ analysis }, 0) });
    expect(html).toContain(sheet.use);
    expect(html).toContain(dictId.studio.editBrief);
    for (const hidden of [sheet.stageTitle, dictId.studio.stageSteps.data, dictId.studio.stageSteps.recommendations.replace("&", "&amp;"), findings.changes, findings.check, findings.noAttention, dictId.studio.markReviewed, dictId.studio.noModel, dictId.studio.notReviewed]) {
      expect(html, hidden).not.toContain(hidden);
    }
  });

  it("fills the empty parts of a used brief with the same button, only where that helps", async () => {
    const analysis = { source: "brief", reviewed: false, briefItems: ["stack", "security"], recommendedStack: {}, securityRequirements: ["A"] };
    const page = { coverage: analysisCoverage({ analysis }, 0) };
    const html = await render({ ...page, canFill: true });
    expect(html).toMatch(new RegExp(`<button[^>]* id="use-brief"(?:(?!</button>).)*${sheet.use}`));
    expect(html).toContain(sheet.useHint);
    expect(html.match(/id="use-brief"/g)).toHaveLength(1);
    for (const none of [page, { ...page, canFill: true, readOnly: true }]) expect(await render(none)).not.toContain('id="use-brief"');
  });

  it("never asks for recommendations: they are optional", async () => {
    const analysis = { source: "brief", briefUsed: true, briefItems: ["summary", "stack", "security", "data"], summary: "S", recommendedStack: {}, securityRequirements: ["A"], dataClassification: ["B"] };
    const html = await render({ coverage: analysisCoverage({ analysis }, 0) });
    expect(html).toContain(dictId.wizard.coverage.allSet);
    expect(html).toContain(dictId.wizard.choice.optional);
    // With a part from the AI it is not all from the brief.
    const mixed = await render({ coverage: analysisCoverage({ analysis: { ...analysis, briefItems: [...analysis.briefItems, "ai:stack"] } }, 0) });
    expect(mixed).toContain(sheet.allFilled);
    expect(mixed).not.toContain(dictId.wizard.coverage.allSet);
  });

  it("gives a stack nobody chose a way forward, with and without an AI model", async () => {
    const withModel = await render();
    expect(withModel).toContain(sheet.stackOpen);
    expect(withModel).toContain(sheet.ownStack);
    expect(withModel).toContain(`aria-label="${sheet.askStack}: ${dictId.studio.stageSteps.stack}"`);
    const without = await render({ hasModel: false });
    expect(without).toContain(sheet.stackOpenNoAi);
    expect(without).toContain(sheet.aiOptional);
    const button = (label: string) => new RegExp(`<button[^>]*>(?:(?!</button>).)*${label}</button>`).exec(without)![0];
    expect(button(sheet.ownStack)).not.toContain('disabled=""');
    expect(button(sheet.askStack)).toContain('disabled=""');
  });

  it("says which content is the old one while a change waits", async () => {
    const changes = [{ step: "stack" as const, part: "needs.stack.framework", added: ["Django"], removed: [] }];
    const approved = await render({ waiting: { approved: true, changes } });
    for (const shown of [sheet.changedTitle, sheet.newBrief, sheet.stageTitleApproved, sheet.stageOldHint]) expect(approved).toContain(shown);
    // What is empty in the old content may be filled in the new brief.
    expect(approved).not.toContain(sheet.ownStack);
    const unread = await render({ waiting: { approved: false, changes: null } });
    for (const shown of [sheet.waitingTitle, sheet.unreadableHint, sheet.stageTitleOld]) expect(unread).toContain(shown);
    for (const wrong of [sheet.changedTitle, sheet.stageTitleApproved]) expect(unread).not.toContain(wrong);
  });

  it("offers nothing to change on a finished stage", async () => {
    const html = await render({ readOnly: true, hasModel: false, analysisReviewed: true, proposal });
    expect(html).not.toContain("<button");
    expect(html).toContain(sheet.stageTitle);
  });

  it("has three parts in order, with every card inside one of them", async () => {
    const parts = dictId.studio.parts;
    const html = await render();
    expect([...html.matchAll(/data-stage-section="([^"]+)" aria-label="([^"]+)"/g)].map((m) => [m[1], m[2]])).toEqual([
      ["stage-one-brief", dictId.studio.briefCardTitle], ["stage-one-content", parts.checkTitle], ["stage-one-approval", parts.approvalTitle],
    ]);
    expect(html.match(/card-elevated/g)).toHaveLength(3);
    // The comparison is open until the brief is used.
    expect(html).toContain("group/compare");
    const unused = await render({ used: false });
    expect(unused).not.toContain("group/compare");
    for (const row of dictId.studio.compare.rows) expect(unused).toContain(row.stage);
  });

  it("says of each part what the brief has, what is to be checked and how it stands, and leads to what still needs a look", async () => {
    const analysis = { source: "brief", briefUsed: true, briefItems: ["summary", "stack", "security", "data"], summary: "S", recommendedStack: {}, securityRequirements: ["A"], dataClassification: ["B"] };
    const coverage = analysisCoverage({ analysis }, 0);
    const states = (html: string) => Object.fromEntries([...html.matchAll(/data-row="(\w+)" data-state="(\w+)"/g)].map((m) => [m[1], m[2]]));
    const { parts } = dictId.studio;
    const stepContent = (step: string) => ({ title: step, summary: `isi ${step}`, overview: null, visual: `rincian ${step}`, raw: null });
    const html = await render({ coverage, stepContent });
    // The target users are not filled in, which belongs to the scope.
    expect(states(html)).toEqual({ scope: "look", stack: "fits", security: "fits", data: "fits" });
    for (const text of ["Marketplace", "isi stack", "rincian data", fmt(parts.toSee, { n: 1 })]) expect(html).toContain(text);
    expect(states(await render())).toEqual({ scope: "empty", stack: "empty", security: "empty", data: "empty" });
    expect(Object.values(states(await render({ coverage, waiting: { approved: true, changes: [] } })))).toEqual(Array(4).fill("look"));
  });

  it("points to Settings and disables AI when no model is configured", async () => {
    const html = await render({ hasModel: false });
    expect(html).toContain(dictId.studio.noModel);
    expect(html).toContain(dictId.studio.addApiKey);
    expect(html).toContain("/id/settings");
    expect(html).toContain(findings.check);
    expect(html).toContain('disabled=""');
  });

  it("shows open suggestions beside an approval, and what taking one does to it", async () => {
    const html = await render({ proposal, analysisReviewed: true });
    expect(html).toContain("Belanja lebih cepat");
    expect(html).toContain(findings.changesApproved);
    expect(html).toContain(`>${dictId.studio.reviewed}<`);
    expect(dictId.studio.reviewed).toBe("Disahkan");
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
    expect(html).toContain(dictEn.studio.findings.check);
  });
});
