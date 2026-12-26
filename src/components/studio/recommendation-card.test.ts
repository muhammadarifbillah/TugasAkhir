import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { RecommendationCard, type RecommendationRow } from "./studio-views";

const dict = id as unknown as Dictionary;
const noop = () => {};

const rec: RecommendationRow = {
  id: "r1",
  category: "c",
  severity: "high",
  title: "Rec title",
  content: "Rec body",
  suggestedCode: null,
  filePath: null,
  isApplied: false,
  nistControl: null,
};

const render = (props: Partial<Parameters<typeof RecommendationCard>[0]> = {}) =>
  renderToStaticMarkup(createElement(RecommendationCard, { rec, dict, ...props }));

describe("RecommendationCard edit form", () => {
  it("shows the form while editing is allowed", () => {
    expect(render({ defaultEditing: true, onEdit: noop })).toContain('id="rec-content-r1"');
  });

  it("hides the form and shows the readable text once editing is no longer allowed", () => {
    const html = render({ defaultEditing: true });
    expect(html).not.toContain('id="rec-content-r1"');
    expect(html).toContain("Rec body");
  });
});

describe("RecommendationCard Stage 1 optional checkbox", () => {
  it("renders an optional checkbox with step, innovation and catalog badges, and strips the innovation prefix", () => {
    const html = render({
      rec: {
        ...rec,
        title: "[innovation] Smart checkout",
        basis: ["catalog"],
        nistControl: { taskCode: "PO.1.2", iso27001Mapping: [] },
      },
      stageCode: "analysis",
      optionalCheck: true,
      onToggleApplied: noop,
    });
    expect(html.match(/type="checkbox"/g)).toHaveLength(1);
    expect(html).not.toContain(">Terapkan<");
    expect(html).toContain(dict.studio.stageSteps.security);
    expect(html).toContain(dict.studio.stageSteps.data);
    expect(html).toContain(dict.studio.innovationBadge);
    expect(html).toContain(dict.studio.catalogBasis);
    expect(html).not.toContain("[innovation] Smart checkout");
    expect(html).toContain("Smart checkout");
  });

  it("disables the Stage 1 checkbox when read-only", () => {
    const html = render({ stageCode: "analysis", optionalCheck: true });
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("disabled");
  });
});

describe("RecommendationCard read-only applied state", () => {
  it("labels an unapplied recommendation only when asked, with no applied badge", () => {
    const html = render({ showNotApplied: true });
    expect(html).toContain(dict.workspace.notApplied);
    expect(html).not.toContain("success-surface");
    expect(render()).not.toContain(dict.workspace.notApplied);
  });

  it("keeps the applied badge for an applied recommendation", () => {
    const html = render({ rec: { ...rec, isApplied: true }, showNotApplied: true });
    expect(html).toContain("success-surface");
    expect(html).not.toContain(dict.workspace.notApplied);
  });
});
