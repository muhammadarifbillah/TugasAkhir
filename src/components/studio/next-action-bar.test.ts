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

  it("says Tahap, never Stage, in Indonesian", () => {
    expect(id.workspace.nextActionDone).toBe("Tahap ini sudah selesai.");
    for (const key of NEW_KEYS) {
      expect(id.workspace[key]).toBeTruthy();
      expect(en.workspace[key]).toBeTruthy();
      expect(id.workspace[key]).not.toMatch(/\bStage\b/);
    }
  });
});
