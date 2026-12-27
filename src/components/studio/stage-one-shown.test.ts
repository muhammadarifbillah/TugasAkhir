/** The approval names its content by a fingerprint. What the fingerprint covers and what the dialog shows must be the same. */
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { stageOneContent, stageOneFingerprint } from "@/lib/brief-patch";
import type { Dictionary } from "@/lib/i18n";
import type { StageOneContent } from "@/lib/stage-one";
import { StageOneApproval } from "./stage-one-approval";
import { PROPOSAL_STEPS } from "./stage-one-findings";
import { getStepResultContent, type StepResultContext } from "./step-results";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/components/ui/dialog", () => {
  const pass = ({ children }: { children?: ReactNode }) => createElement("div", null, children);
  return { Dialog: pass, DialogContent: pass, DialogHeader: pass, DialogFooter: pass, DialogTitle: pass, DialogDescription: pass };
});

type Stored = Parameters<typeof stageOneContent>[0];
const base = { summary: "Shop", roles: ["guest"], recommendedStack: { framework: "Laravel" }, securityRequirements: ["Hash"], dataClassification: ["Account"] };
const stored = (change: object = {}) => ({ languagePlan: null, globalSpec: { analysis: { source: "brief", ...base, ...change } } }) as unknown as Stored;
/** As the page hands it on. */
const context = (dict: Dictionary, { dataClassification, ...analysisInfo }: StageOneContent) =>
  ({ dict, stageCode: "analysis", label: "x", analysisInfo, dataClassification, recommendations: [] }) as unknown as StepResultContext;

function dialog(project: Stored, dict = id as unknown as Dictionary) {
  const ctx = context(dict, stageOneContent(project));
  const noop = () => {};
  return renderToStaticMarkup(
    createElement(StageOneApproval, {
      dict, projectId: "p", nextStage: "Desain", approved: false, missing: [], waiting: false, rest: { findings: 0, changes: 0, ticked: 0, serious: 0, extra: 0 },
      fingerprint: "f", coverage: { scope: "brief", stack: "brief", security: "brief", data: "brief", recommendations: "needsAi", missing: [] },
      stepContent: (step) => getStepResultContent(step, ctx), pending: false, open: true,
      onOpenChange: noop, onRefresh: noop, onShowFindings: noop, onOpenBrief: noop, onComplete: noop,
    }),
  );
}

describe("what is approved", () => {
  // The type asks for a line here for every field that is added to the content.
  const changed: Record<keyof StageOneContent, unknown> = {
    summary: "MARK", roles: ["guest", "MARK"], recommendedStack: { framework: "MARK" }, securityRequirements: ["Hash", "MARK"], dataClassification: ["Account", "MARK"],
  };

  it("covers every field, and shows every field it covers", () => {
    expect(Object.keys(stageOneContent(stored())).sort()).toEqual(Object.keys(changed).sort());
    expect(dialog(stored())).not.toContain("MARK");
    for (const [field, value] of Object.entries(changed)) {
      const other = stored({ [field]: value });
      expect(stageOneFingerprint(other), field).not.toBe(stageOneFingerprint(stored()));
      expect(dialog(other), field).toContain("MARK");
    }
  });

  it("shows nothing of Stage 1 that it does not cover", () => {
    const read = new Set<string>();
    const watch = <T extends object>(value: T, prefix = ""): T => new Proxy(value, { get: (target, key) => (read.add(prefix + String(key)), Reflect.get(target, key)) });
    const ctx = context(id as unknown as Dictionary, stageOneContent(stored()));
    for (const step of PROPOSAL_STEPS) getStepResultContent(step, watch({ ...ctx, analysisInfo: watch(ctx.analysisInfo!, "content.") }));
    const general = ["dict", "stageCode", "label", "emptyText", "recommendations", "analysisInfo"];
    const shown = [...read].filter((key) => !general.includes(key)).map((key) => key.replace("content.", ""));
    expect(shown.sort()).toEqual(Object.keys(changed).sort());
  });

  it.each([["id", id], ["en", en]])("names the roles as the wizard does (%s), in the sub-step result too, and says when there are none", (_, d) => {
    const dict = d as unknown as Dictionary;
    const { items, label } = d.wizard.needs.roles;
    const html = dialog(stored({ roles: ["guest", "admin", "Kasir"] }), dict);
    expect(html).toContain(label);
    expect(html).toContain([items.guest.name, items.admin.name, "Kasir"].join(", "));
    const scope = (roles?: string[]) => getStepResultContent("scope", { ...context(dict, stageOneContent(stored())), analysisInfo: { ...base, roles } } as StepResultContext);
    for (const part of [scope(["admin"]).overview, scope(["admin"]).visual]) expect(renderToStaticMarkup(part)).toContain(items.admin.name);
    expect(renderToStaticMarkup(scope([]).visual)).toContain(d.wizard.notFilled);
    // A project from before the brief shows what it showed.
    expect(renderToStaticMarkup(scope().visual)).not.toContain(label);
  });
});
