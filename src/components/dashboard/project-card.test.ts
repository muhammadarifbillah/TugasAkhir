import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import type { ProjectCardData } from "@/components/project-list";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { categoryForTemplate } from "@/lib/site-categories";
import { SITE_TEMPLATES } from "@/lib/site-templates";
import { ProjectCard } from "./project-card";
import { cardPages } from "./project-card-art";

const BASE: ProjectCardData = {
  id: "p1",
  name: "Toko Kopi",
  description: "Online shop for a coffee roaster",
  status: "in_progress",
  version: "v1.0",
  stack: "nextjs",
  score: null,
  scoreSource: null,
  scoreStale: false,
  activeStage: "development",
  stageProgress: { completed: 2, total: 5 },
  revisionCount: 0,
  updatedAt: "2026-11-24T08:00:00.000Z",
  scannedAt: null,
  template: null,
  design: null,
};

const card = (overrides: Partial<ProjectCardData> = {}, extra: Record<string, unknown> = {}) =>
  renderToStaticMarkup(
    createElement(ProjectCard, {
      project: { ...BASE, ...overrides },
      dict: en as unknown as Dictionary,
      lang: "en",
      revising: false,
      onRevise: () => {},
      ...extra,
    }),
  );
const count = (html: string, s: string) => html.split(s).length - 1;
const categoryName = (t: string | null) =>
  (en.categories.items as Record<string, { name: string }>)[categoryForTemplate(t).id].name;
const screenImgs = (html: string) =>
  [...html.slice(html.indexOf('data-card-part="screen"'), html.indexOf('data-card-part="lip"')).matchAll(/<img[^>]*>/g)].map((m) => m[0]);
const srcOf = (tag: string) => decodeURIComponent(/ src="([^"]*)"/.exec(tag)![1].replace(/&amp;/g, "&"));
/** Opening tag of the first element carrying `marker`. */
const tagWith = (html: string, marker: string) => {
  const at = html.indexOf(marker);
  return html.slice(html.lastIndexOf("<", at), html.indexOf(">", at) + 1);
};

describe("ProjectCard", () => {
  it("maps project.template to the category screenshot: e-commerce, lms, saas, rest-api, custom, null and unknown", () => {
    for (const t of ["e-commerce", "lms", "saas", "rest-api", "custom", null, "zzz"]) {
      const html = card({ template: t });
      expect(html, String(t)).toContain('data-category="' + categoryForTemplate(t).id + '"');
      expect(srcOf(screenImgs(html)[0]), String(t)).toContain(SITE_TEMPLATES[categoryForTemplate(t).id][0].pages[0].src);
      expect(html, String(t)).toContain(fmt(en.dashboard.cardTemplate, { category: categoryName(t) }));
    }
    for (const t of [null, "custom", "zzz"]) expect(categoryForTemplate(t).id).toBe("company");
    expect(card({ template: null })).toContain('data-category="company"');
    expect(categoryForTemplate("e-commerce").id).toBe("ecommerce");
    expect(card({ template: "e-commerce" })).toContain('data-category="ecommerce"');
  });

  it("completed projects keep the studio link and the revise button; others only the studio link", () => {
    const done = card({ status: "completed", activeStage: "handover" });
    expect(done).toContain('href="/en/studio/p1/handover"');
    expect(done).toMatch(new RegExp(`<button[^>]*class="[^"]*h-11[^"]*"[^>]*>[\\s\\S]*?${en.dashboard.revise}</button>`));
    const open = card();
    expect(open).toContain('href="/en/studio/p1/development"');
    const actions = open.slice(open.indexOf("flex flex-wrap justify-end"));
    expect(actions).not.toContain("<button");
    expect(open).not.toContain(`>${en.dashboard.revise}`);
  });

  it("the bezel screen is a 16:10 next/image of the first template's first page: empty alt, lazy, cover-top, no SiteArt", () => {
    const html = card({ template: "lms" });
    const imgs = screenImgs(html);
    expect(imgs.length).toBeGreaterThanOrEqual(1);
    const tpl = SITE_TEMPLATES.lms[0];
    expect(srcOf(imgs[0])).toContain(tpl.pages[0].src);
    for (const img of imgs) {
      expect(img).toContain("/_next/image?url=");
      expect(img).toContain('alt=""');
      expect(img).toContain('loading="lazy"');
      expect(img).toMatch(/sizes="[^"]+"/);
      for (const k of ["object-cover", "object-top"]) expect(img).toContain(k);
    }
    const screen = html.slice(html.indexOf('data-card-part="screen"'), html.indexOf('data-card-part="lip"'));
    expect(screen).toContain("aspect-[16/10]");
    expect(screen).not.toMatch(/<svg[^>]*role="img"/);
    const src = readFileSync(join(process.cwd(), "src/components/dashboard/project-card.tsx"), "utf8");
    expect(src).not.toContain("SiteArt");
    expect(src).not.toContain("site-art/site-art");
    expect(readFileSync(join(process.cwd(), "src/components/dashboard/project-card-art.tsx"), "utf8")).toContain('from "next/image"');
  });

  // Before the design stage nothing has been generated, so the screen must not borrow a template's page.
  it("before the design stage the screen is only a blank FUSE sheet, after it the screenshot returns", () => {
    const early = card({ template: "lms", activeStage: "analysis", stageProgress: { completed: 0, total: 5 } });
    expect(screenImgs(early)).toHaveLength(0);
    const screen = early.slice(early.indexOf('data-card-part="screen"'), early.indexOf('data-card-part="lip"'));
    expect(screen).toContain("aspect-[16/10]");
    expect(screen).toContain("<svg");
    // No template caption on the sheet, and no page picker before there is a page.
    expect(screen).not.toContain(fmt(en.dashboard.cardTemplate, { category: categoryName("lms") }));
    expect(screen).not.toContain('data-card-part="page-picker"');
    expect(screen).toContain('class="fuse-lockup relative h-8 w-auto"');
    expect(screenImgs(card({ template: "lms", activeStage: "design" })).length).toBeGreaterThan(0);
    // A finished project has long passed design.
    expect(screenImgs(card({ template: "lms", activeStage: "handover", stageProgress: { completed: 5, total: 5 } })).length).toBeGreaterThan(0);
  });

  it("once Stage 2 has a design, the card shows that design in a sandboxed frame, not a template", () => {
    const design = [
      {
        id: "scr_landing",
        html: "<!doctype html><html><body><h1>Toko Kopi</h1></body></html>",
        name: "Landing",
        device: "desktop" as const,
      },
    ];
    const html = card({ template: "lms", activeStage: "design", design });
    const screen = html.slice(html.indexOf('data-card-part="screen"'), html.indexOf('data-card-part="lip"'));
    // The template screenshot and its picker are replaced, not layered under the design.
    expect(screenImgs(html)).toHaveLength(0);
    expect(screen).not.toContain('data-card-part="page-picker"');
    // One page needs no page picker.
    expect(screen).not.toContain('data-card-part="screen-picker"');
    const frame = tagWith(screen, "<iframe");
    expect(frame).toContain('sandbox=""');
    expect(frame).toContain('loading="lazy"');
    expect(frame).toContain('title="Landing"');
    expect(screen).toContain("Toko Kopi");
    expect(screen).toContain("aspect-[16/10]");
    // It stays once the project moves on (a revision reopens Analysis).
    expect(screenImgs(card({ activeStage: "analysis", design }))).toHaveLength(0);
  });

  it("a card with several generated pages lets the picker switch between them, starting on the home screen", () => {
    const design = [
      { id: "scr_home", name: "Landing", device: "desktop" as const, html: "<html><body>home page</body></html>" },
      { id: "scr_cart", name: "Cart", device: "desktop" as const, html: "<html><body>cart page</body></html>" },
    ];
    const html = card({ template: "lms", activeStage: "design", design });
    const screen = html.slice(html.indexOf('data-card-part="screen"'), html.indexOf('data-card-part="lip"'));
    expect(screen).not.toContain('data-card-part="page-picker"');
    const picker = screen.slice(screen.indexOf('data-card-part="screen-picker"'));
    const select = tagWith(picker, "<select");
    expect(select).toContain('aria-label="Halaman desain"');
    const options = picker.match(/<option[^>]*value="[^"]*"[^>]*>[^<]*<\/option>/g) ?? [];
    expect(options).toHaveLength(2);
    expect(options[0]).toContain('value="scr_home"');
    expect(options[0]).toContain(">Landing<");
    expect(options[1]).toContain('value="scr_cart"');
    expect(options[1]).toContain(">Cart<");
    // The app is dark (color-scheme: dark), so the native list is dark too; options pin graphite + ink.
    for (const o of options) {
      expect(o).toContain("bg-[#16151A]");
      expect(o).toContain("text-[#F4F7F5]");
    }
    // The default frame is the first (home) design, not the second one.
    expect(tagWith(screen, "<iframe")).toContain("home page");
    expect(tagWith(screen, "<iframe")).not.toContain("cart page");
    // The picker stays outside the inert screenshot so it is still clickable.
    expect(screen.indexOf('data-card-part="screen-picker"')).toBeGreaterThan(screen.indexOf("inert"));
    const src = readFileSync(join(process.cwd(), "src/components/dashboard/project-card-art.tsx"), "utf8");
    expect(src).toContain("fuse.cardScreen.${projectId}");
    expect(src).toContain("localStorage.setItem");
  });

  it("after the design stage the art offers a Landing/Dasbor picker with the category's own dashboard page", () => {
    const html = card({ template: "lms", activeStage: "design" });
    const picker = html.slice(html.indexOf('data-card-part="page-picker"'));
    const buttons = picker.match(/<button[^>]*data-page="[^"]*"[^>]*>[^<]*<\/button>/g) ?? [];
    expect(buttons).toHaveLength(2);
    expect(buttons[0]).toContain(">Landing<");
    expect(buttons[1]).toContain(">Dasbor<");
    expect(buttons[0]).toContain('aria-pressed="true"');
    expect(buttons[1]).toContain('aria-pressed="false"');
    // Landing is the default screenshot; the dashboard page is the second option of the same template.
    expect(srcOf(screenImgs(html)[0])).toContain(SITE_TEMPLATES.lms[0].pages[0].src);
    const pages = cardPages("lms");
    expect(pages).toHaveLength(2);
    expect(pages[1].id).not.toBe(pages[0].id);
    expect(buttons[1]).toContain(`data-page="${pages[1].id}"`);
    for (const c of ["marketplace", "ecommerce", "lms", "saas", "clinic", "company", "news", "api"] as const) {
      const [landing, dashboard] = cardPages(c);
      expect(SITE_TEMPLATES[c][0].pages.map((p) => p.id), c).toContain(dashboard.id);
      expect(dashboard.id, c).not.toBe(landing.id);
    }
    const src = readFileSync(join(process.cwd(), "src/components/dashboard/project-card-art.tsx"), "utf8");
    expect(src).toContain("fuse.cardPage.${projectId}");
    expect(src).toContain("localStorage.setItem");
  });

  it("status chip and round category icon sit inside the bezel; the screen is aria-hidden", () => {
    const statuses: [string, string][] = [
      ["completed", en.dashboard.statusCompleted],
      ["in_revision", en.dashboard.statusInRevision],
      ["draft", en.dashboard.statusDraft],
      ["in_progress", en.dashboard.statusInProgress],
    ];
    for (const [status, text] of statuses) {
      const html = card({ status });
      const bezel = html.slice(html.indexOf('data-card-part="bezel"'), html.indexOf("border-dotted"));
      expect(bezel).toContain('data-card-part="status"');
      const statusPart = bezel.slice(bezel.indexOf('data-card-part="status"'));
      expect(statusPart.slice(0, statusPart.indexOf("</span>") + 200)).toContain(text);
      const cat = tagWith(bezel, 'data-card-part="category"');
      expect(cat).toContain('aria-hidden="true"');
      // R13 §1.6: the round category button is 52px, like the reference's "webcam" (was size-11).
      expect(cat).toContain("size-[3.25rem]");
      // The screenshot is decorative; the page picker on it must stay reachable.
      expect(tagWith(bezel, "project-card-art")).toContain('aria-hidden="true"');
      expect(tagWith(bezel, 'data-card-part="screen"')).not.toContain('aria-hidden="true"');
      expect(screenImgs(html).length).toBeGreaterThanOrEqual(1);
    }
  });

  it("status chip straddles the top edge of the bezel, outside the screen, and the screen gets top room", () => {
    const html = card();
    const chip = tagWith(html, 'data-card-part="status"');
    expect(chip).toContain('data-chip-edge="top"');
    // Centred on the bezel's top edge: half above the frame, half on the bezel padding.
    expect(chip).toMatch(/\btop-0\b/);
    expect(chip).toContain("-translate-y-1/2");
    expect(chip).toMatch(/\bshadow-/);
    expect(chip).not.toMatch(/\btop-4\b/);
    const css = readFileSync(join(process.cwd(), "src/components/dashboard/dashboard.css"), "utf8");
    const bezel = css.slice(css.indexOf(".project-card-bezel {"), css.indexOf("}", css.indexOf(".project-card-bezel {")));
    const top = bezel.match(/padding-top:\s*([\d.]+)rem/);
    expect(top, "bezel padding-top").not.toBeNull();
    // Badge is ~1.375rem tall; its lower half (~0.69rem) must fit in the bezel padding above the screen.
    expect(Number(top![1])).toBeGreaterThanOrEqual(0.875);
    const cat = tagWith(html, 'data-card-part="category"');
    // R13: the button now hangs 40% out of the bezel instead of sitting inside the screen (was bottom-4 right-4).
    expect(cat).toContain("bottom-0");
    expect(cat).toContain("translate-y-[40%]");
    expect(cat).toMatch(/\bright-/);
  });

  it("card anatomy: two dotted rules, title h3 labelled by the article, gate row once, compact rail and score", () => {
    const html = card({ score: 91, scoreSource: "scanner", scannedAt: "2026-11-24T08:00:00.000Z" });
    expect(count(html, "border-dotted")).toBe(2);
    expect(tagWith(html, "<article")).toContain('aria-labelledby="project-p1-title"');
    expect(html).toContain('<h3 id="project-p1-title"');
    expect(count(html, fmt(en.dashboard.gateActive, { n: 3 }))).toBe(1);
    expect(count(html, "data-gate-segment")).toBe(5);
    expect(html).toContain(">91<");
  });

  it("renderTitle wraps the title and old badges stay: stack, version, revision count", () => {
    const html = card(
      {},
      { renderTitle: (t: ReactElement) => createElement("span", { "data-morph": "x" }, t) },
    );
    expect(html).toMatch(/<span data-morph="x"><h3 id="project-p1-title"/);
    expect(html).toContain("#nextjs");
    expect(html).toContain(`${en.dashboard.version}: v1.0`);
    expect(html).not.toMatch(/<\/svg>\s*7</);
    expect(card({ revisionCount: 7 })).toMatch(/<\/svg>\s*7</);
  });

  it("action buttons are at least 44px tall and the all-done card shows the done label", () => {
    const done = card({ status: "completed", activeStage: "handover", stageProgress: { completed: 5, total: 5 } });
    expect(tagWith(done, 'href="/en/studio/p1/')).toContain("h-11");
    const actions = done.slice(done.indexOf("flex flex-wrap justify-end"));
    expect(tagWith(actions, "<button")).toContain("h-11");
    expect(done).toContain(en.dashboard.gatesAllDone);
  });

  it("card background is two-toned, extending to the title Warm Gold divider with solid #E0C58E outer border", () => {
    const css = readFileSync(join(process.cwd(), "src/components/dashboard/dashboard.css"), "utf8");
    const block = (re: RegExp) => css.match(re)?.[0] ?? "";
    const before = block(/^\.project-card-bezel::before \{[^}]*\}/m);
    expect(before).toContain("calc(100% + 3rem)");
    expect(before).toContain("z-index: -1");
    expect(before).toContain("border-bottom: 1px solid rgb(94 107 100 / 0.6)");
    // One card set: there is no light override any more.
    const card = block(/^\.project-card \{[^}]*\}/m);
    // Neutral line at rest; it turns emerald on hover/focus (see the media rule).
    expect(card).toContain("border: 1px solid rgb(94 107 100 / 0.6)");
    expect(css).toMatch(/\.project-card:hover, \.project-card:focus-within \{ border-color: rgb\(42 198 106/);
    expect(css).not.toContain(".dark");
    expect(card).toContain("isolation: isolate");
    for (const hex of ["#1F2326", "#16151a", "#070709"]) expect(card, hex).toContain(hex);
    expect(css).not.toMatch(/^\.dark \.project-card \{/m);
  });

  it("bezel has a lip row of dots inside its bottom edge", () => {
    const html = card();
    const bezel = html.slice(html.indexOf('data-card-part="bezel"'), html.indexOf("border-dotted"));
    expect(count(bezel, 'data-card-part="lip"')).toBe(1);
    expect(bezel.indexOf('data-card-part="lip"')).toBeGreaterThan(bezel.indexOf('data-card-part="screen"'));
    expect(tagWith(bezel, 'data-card-part="lip"')).toContain('aria-hidden="true"');
    const lip = bezel.slice(bezel.indexOf('data-card-part="lip"'));
    expect(count(lip.slice(0, lip.indexOf("</div>")), "data-lip-dot")).toBeGreaterThanOrEqual(16);
    const css = readFileSync(join(process.cwd(), "src/components/dashboard/dashboard.css"), "utf8");
    expect(css).toContain(".project-card-lip");
  });

  it("round category button hangs 40% out of the bezel on a small foot", () => {
    const html = card();
    const cat = tagWith(html, 'data-card-part="category"');
    for (const c of ["size-[3.25rem]", "bottom-0", "translate-y-[40%]", "rounded-full", 'aria-hidden="true"'])
      expect(cat, c).toContain(c);
    const inside = html.slice(html.indexOf('data-card-part="category"'), html.indexOf('data-card-part="category-foot"'));
    expect(html).toContain('data-card-part="category-foot"');
    expect(count(inside, "</span>")).toBe(0);
  });

  it("jarak di bawah bibir bezel cukup untuk kaki tombol", () => {
    // Button foot ends ~28.8px below the bezel; mb-4 + gap-3 is only 28px, so the dotted rule got covered.
    const bezel = tagWith(card(), 'data-card-part="bezel"');
    const mb = bezel.match(/\bmb-(\d+)\b/);
    expect(mb, "bezel mb-*").not.toBeNull();
    expect(Number(mb![1])).toBeGreaterThanOrEqual(5);
  });

  it("title is large on two lines and the gate row bolds the stage name", () => {
    const html = card();
    const h3 = tagWith(html, '<h3 id="project-p1-title"');
    expect(h3).toContain("text-2xl");
    expect(h3).toContain("line-clamp-2");
    const gate = html.slice(html.indexOf('data-card-part="gate"'));
    expect(gate.slice(0, gate.indexOf("</div>"))).toContain(`<strong>${en.stages.development.name}</strong>`);
    expect(tagWith(gate, "<span")).toMatch(/\bsize-11\b[^"]*\brounded-full\b|\brounded-full\b[^"]*\bsize-11\b/);
  });

  it("keeps one vertical rhythm across cards: clamped title and description, score/actions pinned to the bottom", () => {
    // A long title or description must not push the score/action block lower than a short one.
    const long = card({
      name: "Toko Kopi Nusantara dengan Nama yang Sangat Panjang Sekali",
      description: "Deskripsi panjang ".repeat(12),
    });
    const short = card({});
    for (const html of [long, short]) {
      expect(tagWith(html, '<h3 id="project-p1-title"')).toContain("min-h-[3.75rem]");
      expect(tagWith(html, 'class="line-clamp-2 min-h-10')).toContain("line-clamp-2");
      // The rail + score grid takes the leftover space so the action row ends at the same height.
      expect(tagWith(html, 'class="mt-auto grid')).toContain('grid-cols-[1fr_auto]');
    }
    // No description still reserves its two lines.
    const empty = card({ description: null });
    expect(empty).toContain('<p class="line-clamp-2 min-h-10 text-sm text-muted-foreground"></p>');
  });

  it("project-card.tsx imports no ViewTransition, stages, gsap or lenis", () => {
    const src = readFileSync(join(process.cwd(), "src/components/dashboard/project-card.tsx"), "utf8");
    for (const s of ["ViewTransition", '"@/lib/stages"', 'from "gsap', 'from "lenis', '"use client"'])
      expect(src, s).not.toContain(s);
  });
});
