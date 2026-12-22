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
