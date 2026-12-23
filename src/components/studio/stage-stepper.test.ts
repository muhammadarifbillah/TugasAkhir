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

  it("the progress is read once: in the sr-only text, not again in the title (B4)", () => {
    const links = buildStudioStageLinks(
      stagesWith(() => false).map((s) => ({ ...s, progress: { met: 4, total: 6, percent: 67 } })),
      "analysis",
      "id",
      "p1",
    );
    const html = renderToStaticMarkup(createElement(StageStepper, { dict: id as unknown as Dictionary, links, currentOrderIndex: 0 }));
    const lv = fmt(id.game.levelShort, { n: 1 });
    expect(html).toContain(`title="${escapeHtml(`${lv} · ${id.stages.analysis.name}`)}"`);
    expect(html).not.toMatch(/title="[^"]*4\/6/);
    expect(html).not.toContain("aria-label=\"LV");
  });

  it("the sub-step progress is also in the text, for keyboard, touch and screen reader users who get no title", () => {
    const links = buildStudioStageLinks(
      stagesWith((i) => i === 0).map((s) => ({ ...s, progress: { met: 4, total: 6, percent: 67 } })),
      "design",
      "id",
      "p1",
    );
    const html = renderToStaticMarkup(createElement(StageStepper, { dict: id as unknown as Dictionary, links, currentOrderIndex: 1 }));
    const items = html.match(/<li\b.*?<\/li>/g) ?? [];
    expect(items).toHaveLength(CODES.length);
    for (const item of items) expect(item).toContain('<span class="sr-only"> · 4/6 · 67%</span>');
  });

  it("the scroll container is the containing block of its sr-only text, so that text cannot widen <main> (FW-B1)", () => {
    const nav = render(id as unknown as Dictionary).match(/<nav\b[^>]*class="([^"]*)"/)?.[1].split(" ") ?? [];
    expect(nav).toContain("overflow-x-auto");
    expect(nav).toContain("relative");
  });

  it("short names are shorter than the full names", () => {
    for (const d of [id, en]) for (const code of CODES) expect(d.stages[code].short.length).toBeLessThan(d.stages[code].name.length);
  });
});

describe("studio left list and title", () => {
  const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");

  it("locked sub-steps are information, not disabled controls: no row opacity, no faded label (2.77:1 in light)", () => {
    const locked = ws.match(/: s\.locked\s*\?\s*"([^"]*border-\[var\(--border-subtle\)\] bg-\[var\(--surface-inset\)\][^"]*)"/)?.[1];
    expect(locked).toBeDefined();
    expect(locked).not.toMatch(/opacity-/);
    expect(ws).toMatch(/s\.locked \? "text-muted-foreground" : "text-foreground"/);
    expect(ws).not.toContain("text-muted-foreground/75");
    // Still visibly different from an open step: lock icon instead of the open dot.
    expect(ws).toContain('<PixelIcon name="lock" className="text-muted-foreground" />');
  });

  it("locked sub-steps say so to screen readers and their eye icon keeps >= 3:1 (B3)", () => {
    expect(ws).toContain('{s.locked && <span className="sr-only"> ({dict.studio.overview.locked})</span>}');
    expect(ws).not.toContain("text-muted-foreground/55");
  });

  it("the screen reader title uses the localized stage name, never the definition's English name", () => {
    expect(ws).toMatch(/<h1 ref=\{stageTitleRef\}[^>]*>\s*\{project\.name\} - \{stageName\(stage\.code\)\}\s*<\/h1>/);
    expect(ws).not.toContain("{stage.name}");
  });

  it("history and the admin project page show the localized stage name, not the English name stored in the database", () => {
    const history = readFileSync("src/app/[lang]/settings/history/page.tsx", "utf8");
    expect(history).not.toContain("{stage.stage.name}");
    expect(history.match(/\{stageName\(stage\.stage\.code\)\}/g)).toHaveLength(2);
    const admin = readFileSync("src/app/[lang]/admin/(panel)/projects/[id]/page.tsx", "utf8");
    expect(admin).not.toMatch(/\{stage\.name\}|\$\{stage\.name\}/);
    expect(admin).toContain("stageName(stage)");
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
