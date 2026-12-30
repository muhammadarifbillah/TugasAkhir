/** The approval names its content by a fingerprint. What the fingerprint covers and what the dialog shows must be the same. */
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { stageOneContent, stageOneFingerprint } from "@/lib/brief-patch";
import { fmt } from "@/lib/format";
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
const stored = (change: object = {}, languagePlan: object | null = null) => ({ languagePlan, globalSpec: { analysis: { source: "brief", ...base, ...change } } }) as unknown as Stored;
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
      stepContent: (step) => getStepResultContent(step, ctx), switchedOff: [], pending: false, open: true,
      onOpenChange: noop, onRefresh: noop, toSee: 0, onShowRow: () => {}, onShowFindings: noop, onOpenBrief: noop, onComplete: noop,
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

  it("shows and covers the stack in force when another one is stored beside it", () => {
    const plan = (framework: string) => ({ recommendedStack: { framework }, securityRequirements: [], decidedByUser: false });
    const both = stored({}, plan("Gin"));
    expect(dialog(both)).toContain("Gin");
    expect(dialog(both)).not.toContain("Laravel");
    expect(stageOneFingerprint(stored({}, plan("MARK")))).not.toBe(stageOneFingerprint(both));
    expect(dialog(stored({}, plan("MARK")))).toContain("MARK");
    // What is not shown cannot be the reason for a refusal.
    const hidden = stored({ recommendedStack: { framework: "MARK" } }, plan("Gin"));
    expect([stageOneFingerprint(hidden), dialog(hidden)]).toEqual([stageOneFingerprint(both), dialog(both)]);
  });

  it.each([["id", id, "Tamu"], ["en", en, "Guest"]])("shows a difference for every other list of roles (%s)", (_, d, guest) => {
    const dict = d as unknown as Dictionary;
    const own = (name: string) => fmt(d.studio.findings.ownRole, { name });
    const lists = [["guest"], [guest], [guest.toUpperCase()], ["guest", guest], ["A, B"], ["A", "B"], ["B", "A"], []];
    const shown = lists.map((roles) => dialog(stored({ roles }), dict));
    expect(new Set(lists.map((roles) => stageOneFingerprint(stored({ roles })))).size).toBe(lists.length);
    expect(new Set(shown).size).toBe(lists.length);
    // Marked only where the name alone would not tell.
    expect(shown[1]).toContain(own(guest));
    expect(shown[3]).toContain(`<li>${guest}</li><li>${own(guest)}</li>`);
    expect(shown[4]).toContain("<li>A, B</li>");
    for (const html of [shown[0], dialog(stored({ roles: ["guest", "Kasir"] }), dict)]) expect(html).not.toContain(own("").trim());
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
    expect(html).toContain([items.guest.name, items.admin.name, "Kasir"].map((name) => `<li>${name}</li>`).join(""));
    const scope = (roles?: string[]) => getStepResultContent("scope", { ...context(dict, stageOneContent(stored())), analysisInfo: { ...base, roles } } as StepResultContext);
    for (const part of [scope(["admin"]).overview, scope(["admin"]).visual]) expect(renderToStaticMarkup(part)).toContain(items.admin.name);
    expect(renderToStaticMarkup(scope([]).visual)).toContain(d.wizard.notFilled);
    // A project from before the brief shows what it showed.
    expect(renderToStaticMarkup(scope().visual)).not.toContain(label);
  });

  it("still shows the stack of an old project that was stored as a list", () => {
    const old = { languagePlan: null, globalSpec: { analysis: { recommendedStack: ["Laravel", "MySQL"] } } } as unknown as Stored;
    const { visual } = getStepResultContent("stack", context(id as unknown as Dictionary, stageOneContent(old)));
    for (const part of ["Laravel", "MySQL"]) expect(renderToStaticMarkup(visual)).toContain(part);
  });
});
