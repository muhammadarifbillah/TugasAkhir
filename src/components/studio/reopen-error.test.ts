import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { reopenErrorText } from "./reopen-error";
import { ReopenStageDialog } from "./reopen-stage-dialog";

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

const ENGLISH = "An earlier stage has problems. Reopen that stage (or one before it) instead.";

describe("reopen refusals are localized by code (FW-B follow-up)", () => {
  it("uses the approved texts, naming the earlier stage", () => {
    expect(id.workspace.reopenEarlierGaps).toBe("Tahap {stage} lebih dulu bermasalah. Buka tahap itu, bukan tahap ini.");
    expect(en.workspace.reopenEarlierGaps).toBe("The {stage} stage has the earlier problem. Reopen that stage instead.");
    expect(id.workspace.reopenRescanFirst).toBe(
      "Kode berubah setelah pindai terakhir. Pindai ulang dulu di Tahap Pengujian; tahap baru perlu dibuka kalau masih ada masalah. Kalau pemindai tidak tersedia, hubungi pengelola server.",
    );
    expect(en.workspace.reopenRescanFirst).toBe(
      "The code changed after the last scan. Scan again in the Testing stage first; reopen a stage only if problems remain. If the scanner is not available, contact the server administrator.",
    );
  });

  for (const [lang, d] of [["id", id], ["en", en]] as const) {
    const dict = d as unknown as Dictionary;
    it(`${lang}: maps every code, never the server sentence`, () => {
      expect(reopenErrorText(409, { error: "EARLIER_STAGE_HAS_GAPS", stage: "design", message: ENGLISH }, dict)).toBe(
        dict.workspace.reopenEarlierGaps.replace("{stage}", dict.stages.design.name),
      );
      expect(reopenErrorText(409, { error: "EARLIER_STAGE_HAS_GAPS", message: ENGLISH }, dict)).toBe(dict.workspace.reopenFailed);
      expect(reopenErrorText(409, { error: "RESCAN_FIRST", message: "The code changed" }, dict)).toBe(dict.workspace.reopenRescanFirst);
      expect(reopenErrorText(409, { error: "PROJECT_COMPLETED", message: "x" }, dict)).toBe(dict.workspace.projectLocked);
      expect(reopenErrorText(409, { error: "SOMETHING_NEW", message: "English" }, dict)).toBe(dict.workspace.reopenFailed);
      expect(reopenErrorText(429, { error: "Too many stage updates. Slow down." }, dict)).toBe(dict.studio.rateLimited);
      expect(reopenErrorText(500, null, dict)).toBe(dict.workspace.reopenFailed);
    });
  }

  it("the studio uses the mapping, not data.message", () => {
    const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
    const reopen = ws.slice(ws.indexOf("async function reopenStage"), ws.indexOf("function openReopenDialog"));
    expect(reopen).toContain("setAreaError(\"stage\", reopenErrorText(res.status, data, dict));");
    expect(reopen).not.toContain("data.message");
  });

  it("the dialog tells a finished project that the database lock is released", () => {
    const render = (projectFinished: boolean) =>
      renderToStaticMarkup(
        createElement(ReopenStageDialog, {
          dict: id as unknown as Dictionary,
          stageName: "Pengujian",
          laterStageNames: [],
          version: "v1.0",
          open: true,
          projectFinished,
          onOpenChange: () => {},
          onConfirm: () => {},
          busy: false,
        }),
      );
    expect(render(true)).toContain(id.workspace.reopenDialogFinished);
    expect(render(false)).not.toContain(id.workspace.reopenDialogFinished);
    expect(en.workspace.reopenDialogFinished).toMatch(/database lock/);
    expect(readFileSync("src/components/studio/studio-workspace.tsx", "utf8")).toContain("projectFinished={projectCompleted}");
  });
});
