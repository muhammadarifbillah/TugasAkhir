import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { buildStudioStageLinks } from "@/lib/studio-layout";
import { StageStepper } from "./stage-stepper";

const CODES = ["analysis", "design", "development", "testing", "handover"] as const;
const stagesWith = (complete: (i: number) => boolean) =>
  CODES.map((code, orderIndex) => ({
    code,
    orderIndex,
    status: complete(orderIndex) ? "completed" : "in_progress",
    complete: complete(orderIndex),
  }));

const render = (dict: Dictionary, complete: (i: number) => boolean = () => true) =>
  renderToStaticMarkup(
    createElement(StageStepper, {
      dict,
      links: buildStudioStageLinks(stagesWith(complete), "design", "id", "p1"),
      currentOrderIndex: 1,
    }),
  );

describe("StageStepper labels", () => {
  for (const [lang, d] of [["id", id], ["en", en]] as const) {
    it(`${lang}: shows "LV n · short name" and keeps the full name in aria-label/title`, () => {
      const html = render(d as unknown as Dictionary);
      for (const [i, code] of CODES.entries()) {
        const short = d.stages[code].short;
        const lv = fmt(d.game.levelShort, { n: i + 1 });
        expect(html).toContain(`${lv} · ${short}`);
        expect(html).toContain(`aria-label="${lv} · ${d.stages[code].name.replace("&", "&amp;")}"`);
      }
      expect(html).not.toContain(`>${fmt(d.game.level, { n: 2 })} · ${d.stages.design.name}`);
    });
  }

  it("a locked stage still exposes its full name to screen readers", () => {
    const html = render(id as unknown as Dictionary, (i) => i === 0);
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain(`${id.studio.lockHint}: ${fmt(id.game.levelShort, { n: 3 })} · ${id.stages.development.name}`);
  });

  it("short names are shorter than the full names", () => {
    for (const d of [id, en]) for (const code of CODES) expect(d.stages[code].short.length).toBeLessThan(d.stages[code].name.length);
  });
});

describe("focus after reopening a stage", () => {
  it("workspace focuses the stage title after router.refresh() and keeps the dialog from stealing it back", () => {
    const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
    expect(ws).toMatch(/<h1\s[^>]*ref=\{stageTitleRef\}[^>]*tabIndex=\{-1\}/);
    const reopen = ws.slice(ws.indexOf("async function reopenStage"), ws.indexOf("function handleStageLocked"));
    expect(reopen.indexOf("router.refresh()")).toBeGreaterThan(-1);
    expect(reopen.indexOf("stageTitleRef.current?.focus()")).toBeGreaterThan(reopen.indexOf("router.refresh()"));
    expect(ws).toContain("onCloseAutoFocus");
  });
});
