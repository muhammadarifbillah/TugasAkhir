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

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&");
/** Text content of markup; with `visibleOnly`, sr-only spans are dropped. */
const textOf = (markup: string, visibleOnly: boolean) =>
  decode(
    (visibleOnly ? markup.replace(/<span class="sr-only">.*?<\/span>/g, "") : markup).replace(/<[^>]+>/g, ""),
  ).trim();

describe("StageStepper labels", () => {
  for (const [lang, d] of [["id", id], ["en", en]] as const) {
    it(`${lang}: shows "LV n · short name", full name in title, accessible name contains the visible text`, () => {
      const html = render(d as unknown as Dictionary);
      const items = html.match(/<li\b.*?<\/li>/g) ?? [];
      expect(items).toHaveLength(CODES.length);
      for (const [i, code] of CODES.entries()) {
        const lv = fmt(d.game.levelShort, { n: i + 1 });
        const item = items[i];
        const visible = `${lv} · ${d.stages[code].short}`;
        expect(textOf(item, true)).toContain(visible);
        expect(item).toContain(`title="${escapeHtml(`${lv} · ${d.stages[code].name}`)}"`);
        const aria = item.match(/aria-label="([^"]*)"/)?.[1];
        const accessibleName = aria ? textOf(aria, false) : textOf(item, false);
        expect(accessibleName, `${lang} ${code}`).toContain(visible);
      }
    });
  }

  it("a locked stage keeps its visible label and says it is locked", () => {
    const html = render(id as unknown as Dictionary, (i) => i === 0);
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain(`${id.studio.lockHint}: </span>${fmt(id.game.levelShort, { n: 3 })} · ${id.stages.development.short}`);
  });

  it("adds the sub-step progress to the title, keeping the visible text as the accessible name", () => {
    const links = buildStudioStageLinks(
      stagesWith(() => false).map((s) => ({ ...s, progress: { met: 4, total: 6, percent: 67 } })),
      "analysis",
      "id",
      "p1",
    );
    const html = renderToStaticMarkup(createElement(StageStepper, { dict: id as unknown as Dictionary, links, currentOrderIndex: 0 }));
    const lv = fmt(id.game.levelShort, { n: 1 });
    expect(html).toContain(`title="${escapeHtml(`${lv} · ${id.stages.analysis.name} · 4/6 · 67%`)}"`);
    expect(html).not.toContain("aria-label=\"LV");
  });

  it("short names are shorter than the full names", () => {
    for (const d of [id, en]) for (const code of CODES) expect(d.stages[code].short.length).toBeLessThan(d.stages[code].name.length);
  });
});

describe("focus after reopening a stage", () => {
  const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");

  it("focuses the stage title only once the dialog has closed (Radix would override it earlier)", () => {
    expect(ws).toMatch(/<h1\s[^>]*ref=\{stageTitleRef\}[^>]*tabIndex=\{-1\}/);
    const reopen = ws.slice(ws.indexOf("async function reopenStage"), ws.indexOf("function openReopenDialog"));
    expect(reopen.indexOf("router.refresh()")).toBeGreaterThan(-1);
    expect(reopen.indexOf("reopenedRef.current = true")).toBeGreaterThan(reopen.indexOf("router.refresh()"));
    expect(reopen).not.toContain("stageTitleRef.current?.focus()");
    const handler = ws.slice(ws.indexOf("onCloseAutoFocus={"));
    expect(handler.slice(0, 300)).toContain("e.preventDefault()");
    expect(handler.slice(0, 300)).toContain("stageTitleRef.current?.focus()");
  });

  it("every open of the dialog clears the pending focus, so a later cancel keeps default focus", () => {
    const open = ws.slice(ws.indexOf("function openReopenDialog"), ws.indexOf("function handleStageLocked"));
    expect(open).toContain("reopenedRef.current = false");
    expect(open).toContain("setConfirmReopen(true)");
    expect(ws.match(/setConfirmReopen\(true\)/g)).toHaveLength(1);
  });
});
