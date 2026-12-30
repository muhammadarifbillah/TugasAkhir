import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { NextActionBar } from "./next-action-bar";

const noop = () => {};
const render = (dict: Dictionary, projectCompleted: boolean) =>
  renderToStaticMarkup(
    createElement(NextActionBar, {
      dict,
      stageCompleted: true,
      projectCompleted,
      isHandover: false,
      gaps: [],
      currentStep: null,
      nextStage: null,
      completing: false,
      onComplete: noop,
      onReopen: noop,
      onAskAi: noop,
      onViewResult: noop,
    }),
  );

const NEW_KEYS = [
  "reopenStage",
  "projectLocked",
  "stageReadOnly",
  "reopenDialogTitle",
  "reopenDialogBody",
  "reopenDialogLater",
  "reopenDialogKeep",
  "reopenDialogVersion",
  "reopenCancel",
  "reopenConfirm",
  "reopenFailed",
] as const;

describe("NextActionBar on a completed stage", () => {
  it("offers to go back while the project is still open", () => {
    const html = render(id as unknown as Dictionary, false);
    expect(html).toContain(id.workspace.reopenStage);
    expect(id.workspace.reopenStage).toBe("Kembali ke tahap ini");
  });

  it("shows no way back once the project is finished", () => {
    const html = render(id as unknown as Dictionary, true);
    expect(html).not.toContain(id.workspace.reopenStage);
    expect(html).toContain(id.workspace.projectLocked);
  });

  it("is not green while a problem notice shows below it (FW-B3)", () => {
    const html = renderToStaticMarkup(
      createElement(NextActionBar, {
        dict: id as unknown as Dictionary,
        stageCompleted: true,
        projectCompleted: false,
        problems: true,
        isHandover: false,
        gaps: [],
        currentStep: null,
        nextStage: null,
        completing: false,
        onComplete: noop,
        onReopen: noop,
        onAskAi: noop,
        onViewResult: noop,
      }),
    );
    expect(html).toContain(id.workspace.nextActionDone);
    expect(html).not.toMatch(/success/);
    expect(render(id as unknown as Dictionary, false)).toMatch(/bg-success/);
  });

  it("the ready row clips the one-time ping ring, which stays scaled up and widened <main> by ~60 px (FW-B1)", () => {
    const html = renderToStaticMarkup(
      createElement(NextActionBar, {
        dict: id as unknown as Dictionary,
        stageCompleted: false,
        projectCompleted: false,
        isHandover: true,
        gaps: [],
        currentStep: null,
        nextStage: null,
        completing: false,
        onComplete: noop,
        onAskAi: noop,
        onViewResult: noop,
      }),
    );
    expect(html).toContain("animate-[ping");
    expect(html.match(/^<div class="([^"]*)"/)?.[1].split(" ")).toContain("overflow-x-clip");
  });

  it("offers the approval instead of Complete while Stage 1 is not approved", () => {
    let reviewed = 0;
    const html = renderToStaticMarkup(
      createElement(NextActionBar, {
        dict: id as unknown as Dictionary,
        stageCompleted: false,
        projectCompleted: false,
        isHandover: false,
        gaps: [],
        currentStep: null,
        nextStage: null,
        completing: false,
        onComplete: noop,
        onAskAi: noop,
        onViewResult: noop,
        reviewRequired: true,
        onReview: () => {
          reviewed += 1;
        },
      }),
    );
    expect(id.studio.markReviewed).toBe("Sahkan sebagai acuan");
    // The bar leads to the approval; the button that approves is there and nowhere else.
    expect(html).toContain(id.studio.parts.openApproval);
    expect(html).not.toContain(id.studio.markReviewed);
    expect(html).toContain(id.studio.findings.approveBar);
    // Completing is refused until then, so it is not announced as the next thing.
    expect(html).not.toContain(id.workspace.nextActionReady);
    expect(html).not.toContain(id.studio.completeStage);
    expect(reviewed).toBe(0);
  });

  it("holds the approval and the completion back while something still has to be sent", () => {
    for (const reviewRequired of [true, false]) {
      const html = (busy: boolean) =>
        renderToStaticMarkup(
          createElement(NextActionBar, {
            dict: id as unknown as Dictionary, stageCompleted: false, projectCompleted: false, isHandover: false, gaps: [], currentStep: null, nextStage: null, completing: busy,
            onComplete: noop, onAskAi: noop, onViewResult: noop, reviewRequired, onReview: noop,
          }),
        );
      expect(html(true)).toContain('disabled=""');
      expect(html(true)).toContain("motion-reduce:animate-none");
      expect(html(false)).not.toContain('disabled=""');
    }
  });

  it("points to the brief before anything else in Stage 1, also when nothing is empty", () => {
    for (const gaps of [[], [{ id: "scope", label: "Ruang lingkup" }]]) {
      const html = renderToStaticMarkup(
        createElement(NextActionBar, {
          dict: id as unknown as Dictionary,
          stageCompleted: false,
          projectCompleted: false,
          isHandover: false,
          gaps,
          currentStep: gaps[0] ?? null,
          nextStage: null,
          completing: false,
          onComplete: noop,
          onAskAi: noop,
          onViewResult: noop,
          reviewRequired: true,
          onReview: noop,
          briefStep: { text: id.studio.briefSheet.nextUse, onOpen: noop },
        }),
      );
      expect(html).toContain(id.studio.briefSheet.nextUse);
      expect(html.match(/<button/g)).toHaveLength(1);
      expect(html).toContain(id.studio.briefSheet.open);
    }
  });

  it("keeps the height of the line it replaces when the brief of an approved Stage 1 changes, and only then", () => {
    const bar = (approved?: boolean) =>
      renderToStaticMarkup(
        createElement(NextActionBar, {
          dict: id as unknown as Dictionary,
          stageCompleted: false,
          projectCompleted: false,
          isHandover: false,
          gaps: [],
          currentStep: null,
          nextStage: null,
          completing: false,
          onComplete: noop,
          onAskAi: noop,
          onViewResult: noop,
          briefStep: { text: id.studio.briefSheet.nextPending, onOpen: noop, approved },
        }),
      );
    expect(bar()).not.toContain(id.workspace.nextActionReady);
    const [, copy] = bar(true).match(/<div aria-hidden="true" class="[^"]*\binvisible\b[^"]*">(.*?)<\/div>/) ?? [];
    expect(copy).toContain(id.workspace.nextActionReady);
    expect(copy).toContain(id.studio.completeStage);
    // It cannot take focus or be pressed.
    expect(bar(true).match(/<button/g)).toHaveLength(1);
    expect(copy).not.toContain("<button");
  });

  it("offers the way without AI instead of a disabled button", () => {
    const step = { id: "stack", label: "Stack" };
    const html = renderToStaticMarkup(
      createElement(NextActionBar, {
        dict: id as unknown as Dictionary, stageCompleted: false, projectCompleted: false, isHandover: false, gaps: [step], currentStep: step, nextStage: null, completing: false,
        onComplete: noop, onAskAi: noop, onViewResult: noop, aiDisabled: true, stepAction: { label: id.studio.briefSheet.ownStack, onClick: noop },
      }),
    );
    expect(html).toContain(id.studio.briefSheet.ownStack);
    expect(html).not.toContain(id.workspace.askAiForStep);
    expect(html).not.toContain('disabled=""');
  });

  it("disables per-step AI buttons and shows progress on the busy step", () => {
    const html = renderToStaticMarkup(
      createElement(NextActionBar, {
        dict: id as unknown as Dictionary,
        stageCompleted: false,
        projectCompleted: false,
        isHandover: false,
        gaps: [
          { id: "scope", label: "Ruang lingkup" },
          { id: "stack", label: "Stack" },
        ],
        currentStep: { id: "scope", label: "Ruang lingkup" },
        nextStage: null,
        completing: false,
        onComplete: noop,
        onAskAi: noop,
        onViewResult: noop,
        aiDisabled: true,
        aiBusyStep: "scope",
      }),
    );
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("disabled=\"\"");
    expect(html).toContain("motion-reduce:animate-none");
  });

  it("says Tahap, never Stage, in Indonesian", () => {
    expect(id.workspace.nextActionDone).toBe("Tahap ini sudah selesai.");
    for (const key of NEW_KEYS) {
      expect(id.workspace[key]).toBeTruthy();
      expect(en.workspace[key]).toBeTruthy();
      expect(id.workspace[key]).not.toMatch(/\bStage\b/);
    }
  });
});

describe("studio notices (FW-B3, FW-B4)", () => {
  const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
  const stickyStart = ws.indexOf('className="sticky top-0');
  const noticesAt = ws.indexOf("{/* Notices", stickyStart);
  const sticky = ws.slice(stickyStart, noticesAt);

  it("the sticky bar holds only the top row, stepper, next-step line and the phone tabs; notices scroll with the content", () => {
    expect(noticesAt).toBeGreaterThan(stickyStart);
    expect(noticesAt).toBeLessThan(ws.indexOf("{/* Body:", stickyStart));
    expect(sticky).toContain("<NextActionBar");
    expect(sticky).toContain('role="tablist"');
    for (const notice of ["<InlineAlert", "<GithubSyncStatus", "w.reopenPendingNotice", "w.scanStaleGap"]) expect(sticky, notice).not.toContain(notice);
  });

  it("notices are ordered most important first: error, problems, stale scan, reopen info, auto-save", () => {
    const at = (needle: string) => ws.indexOf(needle, ws.indexOf("{/* Notices"));
    const order = ["message={errors.stage}", "w.testingFinishedProblems", "w.scanStaleGap", "w.reopenPendingNotice", "<GithubSyncStatus"].map(at);
    for (const i of order) expect(i).toBeGreaterThan(-1);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("the next-step line knows when a problem notice shows below it", () => {
    expect(ws).toMatch(/<NextActionBar[\s\S]{0,1600}problems=\{\s*Boolean\(errors\.stage\)/);
  });

  it("a finished project with new problems gets the reopen dialog; without them it stays closed", () => {
    // Fix round 1: the rule is the server's (finishedAction / reopenPlan), see finished-state.test.ts.
    expect(ws).toMatch(/open=\{confirmReopen && canReopenHere && !showDesignCanvas\}/);
    const notice = ws.slice(ws.indexOf("{testingProblems && ("), ws.indexOf("{testingProblems && (") + 500);
    expect(notice).toContain("onClick={openReopenDialog}");
  });

  it("no text says a stage can never be reopened; the v1.1 branch claim is gone (FW-B4)", () => {
    const guide = readFileSync("src/lib/guide.ts", "utf8");
    for (const text of [JSON.stringify(id), guide]) expect(text).not.toMatch(/tidak bisa dibuka lagi/);
    for (const text of [JSON.stringify(en), guide]) expect(text).not.toMatch(/can no longer be reopened/);
    expect(guide).not.toContain("v1.1");
  });
});
