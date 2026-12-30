import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import type { StageRow } from "@/lib/reopen";
import { finishedAction } from "./finished-state";
import { NextActionBar } from "./next-action-bar";

vi.mock("@/components/ui/dialog", () => {
  const pass = ({ children }: { children?: ReactNode }) => createElement("div", null, children);
  return {
    Dialog: ({ open, children }: { open: boolean; children?: ReactNode }) => (open ? createElement("div", null, children) : null),
    DialogContent: pass,
    DialogHeader: pass,
    DialogFooter: pass,
    DialogTitle: pass,
    DialogDescription: pass,
  };
});

const CODES = ["analysis", "design", "development", "testing", "handover"];
const rows: StageRow[] = CODES.map((code, orderIndex) => ({ id: code, code, orderIndex, status: "completed" }));

describe("finishedAction: what a finished project offers on each stage (Fix round 1, item 3)", () => {
  it("nothing while the project is in progress or has no problems", () => {
    expect(finishedAction("in_progress", rows, "testing", { earliest: "testing", staleScan: false })).toEqual({ kind: "none" });
    expect(finishedAction("completed", rows, "testing", { earliest: null, staleScan: false })).toEqual({ kind: "none" });
  });

  it("reopen on the earliest stage with gaps and on every stage before it, as the server accepts", () => {
    const gaps = { earliest: "testing", staleScan: false };
    for (const code of ["analysis", "design", "development", "testing"])
      expect(finishedAction("completed", rows, code, gaps), code).toEqual({ kind: "reopen", problemStage: "testing" });
  });

  it("a later stage names the stage to open instead", () => {
    expect(finishedAction("completed", rows, "handover", { earliest: "testing", staleScan: false })).toEqual({ kind: "goTo", stage: "testing" });
  });

  it("only a stale scan: rescan, not reopen", () => {
    for (const code of CODES) expect(finishedAction("completed", rows, code, { earliest: null, staleScan: true }), code).toEqual({ kind: "rescan" });
  });
});

describe("studio wiring (Fix round 1, items 1 to 5)", () => {
  const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
  const page = readFileSync("src/app/[lang]/studio/[projectId]/[stage]/page.tsx", "utf8");

  it("the page computes the finished gaps with the server's rule and passes them on", () => {
    expect(page).toMatch(/finishedGaps=\{\s*project\.status === "completed"\s*\?\s*finishedGaps\(/);
    expect(ws).toMatch(/finishedAction\(\s*project\.status,/);
  });

  it("the reopen dialog and the bar's reopen follow the server rule", () => {
    expect(ws).toMatch(/open=\{confirmReopen && canReopenHere && !showDesignCanvas\}/);
    expect(ws).toContain("const canReopenHere = !projectCompleted || finished.kind === \"reopen\";");
  });

  it("a stored completed stage (or a finished project) is read-only: no Ask AI as main action, composer replaced by a note", () => {
    expect(ws).toContain('const stageLocked = storedStatus === "completed" || projectCompleted;');
    expect(ws).toMatch(/<NextActionBar[\s\S]{0,120}stageCompleted=\{stageLocked\}/);
    expect(ws).toMatch(/\{stageLocked \? \(\s*<p[^>]*>\s*\{lockedNote\}/);
    expect(ws).toMatch(/readOnlyNote=\{stageLocked \? lockedNote : null\}/);
  });

  it("a 409 on a chat turn refreshes the page data, also when the project was finished meanwhile", () => {
    const send = ws.slice(ws.indexOf("const data = (await res.json()) as ChatResponse;"), ws.indexOf("const data = (await res.json()) as ChatResponse;") + 600);
    expect(send).toContain("if (res.status === 409) router.refresh();");
  });

  it("from md up the notices are capped with their own keyboard-reachable scroll; on phones a stage error is scrolled into view", () => {
    expect(ws).toMatch(/<div\s+ref=\{noticesRef\}\s+role="region"\s+aria-label=\{w\.noticesLabel\}\s+className="[^"]*md:max-h-\[30dvh\] md:overflow-y-auto[^"]*empty:hidden/);
    const effect = ws.slice(ws.indexOf("if (!errors.stage) return;") - 80, ws.indexOf("if (!errors.stage) return;") + 500);
    expect(effect).toContain("el.scrollIntoView({");
    expect(effect).toContain('block: "nearest"');
    expect(effect).toContain('matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"');
    expect(effect).not.toContain("focus(");
  });
});

describe("re-review minors", () => {
  const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");

  it("1: 'go to next stage' only when that stage is really reachable", () => {
    expect(ws).toContain("nextStage={stageAlreadyCompleted || projectCompleted ? nextStage : null}");
  });

  it("2: the notice's reopen button only on the stage with the problem; elsewhere only the link", () => {
    expect(ws).toContain('{finished.kind === "reopen" && problemStage === stage.code && (');
  });

  it("3: the lock reason names the open problem on a finished project; the Testing reopen dialog says a new scan is needed", () => {
    expect(id.studio.finalizeNeedsFixing).toContain("{stage}");
    expect(en.studio.finalizeNeedsFixing).toContain("{stage}");
    expect(ws).toMatch(/const finalizeReason =\s*projectCompleted && problemStage\s*\?\s*fmt\(dict\.studio\.finalizeNeedsFixing, \{ stage: problemStageName \}\)/);
    expect(ws).toContain("{finalizeReason}");
    expect(ws).toContain('needsRescan={stage.code === "testing"}');
  });

  it("4: the Design Studio buttons follow the lock", () => {
    expect(ws).toContain("{isDesign && !stageLocked && (");
    expect(ws).not.toMatch(/isDesign && !stageAlreadyCompleted/);
    expect(ws).toMatch(/<DesignResults[\s\S]{0,600}locked=\{stageLocked\}/);
    expect(readFileSync("src/components/studio/stage-results.tsx", "utf8")).toMatch(/action=\{!locked && \(\s*<Button[^>]*onClick=\{onOpenCanvas\}/);
  });

  it("5: the notices start at their top when scrolled into view, are shorter on short screens, and are a tab stop only when they scroll", () => {
    const effect = ws.slice(ws.indexOf("if (!errors.stage) return;"), ws.indexOf("if (!errors.stage) return;") + 400);
    expect(effect.indexOf("scrollTop = 0")).toBeGreaterThan(-1);
    expect(effect.indexOf("scrollTop = 0")).toBeLessThan(effect.indexOf("scrollIntoView"));
    // The bar is 210-244 px at 375 px (measured), so the margin is its real height, not a fixed scroll-mt.
    expect(effect).toContain("el.style.scrollMarginTop = `${(topBarRef.current?.offsetHeight ?? 0) + 8}px`;");
    expect(ws).not.toContain("scroll-mt-28");
    expect(ws).toMatch(/className="[^"]*md:max-h-\[30dvh\][^"]*short:max-h-\[20dvh\]/);
    expect(ws).not.toMatch(/aria-label=\{w\.noticesLabel\}\s+tabIndex=\{0\}/);
    expect(ws).toContain("el.tabIndex = el.scrollHeight > el.clientHeight ? 0 : -1;");
  });
});

describe("ReopenStageDialog for Testing (re-review 3)", () => {
  it("says that completing Testing again needs a new scan", async () => {
    const { ReopenStageDialog } = await import("./reopen-stage-dialog");
    const html = (needsRescan: boolean) =>
      renderToStaticMarkup(
        createElement(ReopenStageDialog, {
          dict: id as unknown as Dictionary,
          stageName: "Pengujian",
          laterStageNames: [],
          version: "v1.0",
          open: true,
          needsRescan,
          onOpenChange: () => {},
          onConfirm: () => {},
          busy: false,
        }),
      );
    expect(id.workspace.reopenDialogRescan).toBeTruthy();
    expect(en.workspace.reopenDialogRescan).toBeTruthy();
    expect(html(true)).toContain(id.workspace.reopenDialogRescan);
    expect(html(false)).not.toContain(id.workspace.reopenDialogRescan);
  });
});

describe("NextActionBar for a finished stage with problems (item 4)", () => {
  const render = (dict: Dictionary, extra: Record<string, unknown>) =>
    renderToStaticMarkup(
      createElement(NextActionBar, {
        dict,
        stageCompleted: true,
        projectCompleted: true,
        problems: true,
        isHandover: false,
        gaps: [{ id: "score", label: "Skor" }],
        currentStep: { id: "score", label: "Skor" },
        nextStage: null,
        completing: false,
        onComplete: () => {},
        onReopen: () => {},
        onAskAi: () => {},
        onViewResult: () => {},
        ...extra,
      }),
    );

  it("offers the rescan as the main action and no Ask AI", () => {
    const d = id as unknown as Dictionary;
    const html = render(d, { onRescan: () => {}, lockedText: d.workspace.reopenRescanFirst });
    expect(html).toContain(d.studio.scanRun);
    expect(html).not.toContain(d.workspace.askAiForStep);
    expect(html).toContain(d.workspace.reopenRescanFirst);
  });

  it("names the given locked note instead of the generic one", () => {
    const d = en as unknown as Dictionary;
    expect(render(d, { lockedText: "X note" })).toContain("X note");
  });
});
