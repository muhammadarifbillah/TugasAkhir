import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import type { StageRow } from "@/lib/reopen";
import { finishedAction } from "./finished-state";
import { NextActionBar } from "./next-action-bar";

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
    expect(ws).toMatch(/<div\s+ref=\{noticesRef\}\s+role="region"\s+aria-label=\{w\.noticesLabel\}\s+tabIndex=\{0\}\s+className="[^"]*md:max-h-\[30dvh\] md:overflow-y-auto[^"]*empty:hidden/);
    const effect = ws.slice(ws.indexOf("if (!errors.stage) return;") - 80, ws.indexOf("if (!errors.stage) return;") + 300);
    expect(effect).toContain("noticesRef.current?.scrollIntoView({");
    expect(effect).toContain('block: "nearest"');
    expect(effect).toContain('matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"');
    expect(effect).not.toContain("focus(");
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
