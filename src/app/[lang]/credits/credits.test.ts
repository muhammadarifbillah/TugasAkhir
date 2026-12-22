import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { fmt } from "@/lib/format";
import { findOffPalette } from "@/lib/palette";
import { SITE_CATEGORIES } from "@/lib/site-categories";
import { PHOTO_CATEGORIES, pageName, templatesFor } from "@/lib/site-templates";
import CreditsPage, { generateMetadata } from "./page";

const DICTS = { en, id };
type Descs = Record<string, { desc: string }>;
const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const render = async (lang: "en" | "id") => renderToStaticMarkup(await CreditsPage({ params: Promise.resolve({ lang }) }));
const ALL = PHOTO_CATEGORIES.flatMap((c) => templatesFor(c.id).map((t) => ({ c, t })));

describe("example templates page (/credits)", () => {
  // R29 §6A-7
  it("lists all 24 FUSE example templates grouped per category with name and description", async () => {
    expect(ALL).toHaveLength(24);
    for (const lang of ["en", "id"] as const) {
      const html = await render(lang);
      const d = DICTS[lang];
      const groups = [...html.matchAll(/<section[^>]*data-credit-group="([^"]+)"/g)].map((m) => m[1]);
      // Site types without photo templates get no (empty) group.
      expect(groups).toEqual(PHOTO_CATEGORIES.map((c) => c.id));
      expect(SITE_CATEGORIES.length).toBeGreaterThan(groups.length);
      for (const g of html.split("<section").slice(1)) expect(g, "group has items").toContain("data-credit-item=");
      const items = [...html.matchAll(/<li[^>]*data-credit-item="([^"]+)"[^>]*>([\s\S]*?)<\/li>/g)];
      expect(items.map((r) => r[1])).toEqual(ALL.map((x) => x.t.slug));
      items.forEach(([, , body], i) => {
        const { t } = ALL[i];
        expect(body).toContain(escape(t.name));
        expect(body).toContain(escape((d.templates as Descs)[t.slug].desc));
      });
      for (const c of PHOTO_CATEGORIES) expect(html).toContain(escape(d.categories.items[c.id].name));
    }
  });

  it("explains the templates are made by FUSE, with no third-party licence table or external links", async () => {
    for (const lang of ["en", "id"] as const) {
      const html = await render(lang);
      const d = DICTS[lang];
      expect(html.match(/<h1/g)).toHaveLength(1);
      expect(html).toContain(escape(d.credits.title));
      expect(html).toContain(escape(d.credits.intro));
      expect(html).not.toContain("<table");
      expect(html).not.toMatch(/href="https?:/);
      expect(html).not.toMatch(/github\.com|htmlcodex|\bMIT\b|lisensi|licen[cs]e/i);
    }
    expect(id.credits.title).toBe("Contoh template");
    expect(id.credits.intro).toMatch(/dibuat .*FUSE/);
    expect(en.credits.intro).toMatch(/made by FUSE/);
  });

  it("each example shows its first page's thumbnail and a disclosure with the larger image of every page", async () => {
    for (const lang of ["en", "id"] as const) {
      const html = await render(lang);
      const d = DICTS[lang];
      const items = [...html.matchAll(/<li[^>]*data-credit-item="([^"]+)"[^>]*>([\s\S]*?)<\/li>/g)];
      items.forEach(([, , body], i) => {
        const { c, t } = ALL[i];
        const imgs = [...body.matchAll(/<img[^>]*>/g)].map((m) => m[0]);
        // Thumbnail first, then one large image per page inside the closed <details>.
        expect(imgs, t.slug).toHaveLength(1 + t.pages.length);
        for (const img of imgs) {
          expect(img, t.slug).toContain('loading="lazy"');
          expect(img, t.slug).toMatch(/sizes="[^"]+"/);
        }
        const first = pageName(d, c.id, t.pages[0].id);
        expect(imgs[0]).toContain(encodeURIComponent(t.pages[0].thumb));
        expect(imgs[0]).toContain(`alt="${escape(fmt(d.credits.thumbAlt, { name: t.name, page: first }))}"`);
        const details = body.slice(body.indexOf("<details"));
        expect(details, t.slug).toMatch(/^<details(?![^>]*\sopen)/);
        expect(details).toContain(escape(fmt(d.credits.showPages, { name: t.name, count: t.pages.length })));
        // Open/closed indicator: a decorative chevron that turns when open, without motion under reduced motion.
        const summary = details.slice(0, details.indexOf("</summary>"));
        const svg = summary.match(/<svg[^>]*>/)?.[0] ?? "";
        expect(svg).toContain('aria-hidden="true"');
        expect(svg).toMatch(/class="[^"]*group-open:rotate-90[^"]*motion-reduce:transition-none/);
        t.pages.forEach((p, j) => {
          const page = pageName(d, c.id, p.id);
          expect(imgs[j + 1]).toContain(encodeURIComponent(p.src));
          expect(imgs[j + 1]).toContain(`alt="${escape(fmt(d.credits.pageAlt, { name: t.name, page }))}"`);
          expect(details).toContain(escape(page));
        });
      });
    }
  });

  it("the intro says the pages are FUSE's suggestion for the type, the look is the user's pick, and the site will look different", () => {
    // The page list belongs to the website type (TEMPLATE_PAGE_IDS); the theme is chosen in the wizard ("Proyek Baru").
    expect(id.credits.intro).toMatch(/halaman yang disarankan FUSE untuk jenis/);
    expect(id.credits.intro).toMatch(/pilih sendiri di Proyek Baru/);
    expect(id.credits.intro).toMatch(/berbeda/);
    expect(en.credits.intro).toMatch(/pages FUSE suggests for that type/);
    expect(en.credits.intro).toMatch(/choose the look yourself in New Project/);
    expect(en.credits.intro).toMatch(/look different/);
    // No claim that the wizard takes over an example's theme.
    expect(id.credits.intro).not.toMatch(/tema/);
    expect(en.credits.intro).not.toMatch(/theme/);
    for (const d of [en, id]) {
      expect(d.credits.thumbAlt).toMatch(/\{name\}/);
      expect(d.credits.pageAlt).toMatch(/\{page\}/);
      expect(d.credits.showPages).toMatch(/\{count\}/);
    }
  });

  it("generateMetadata returns the localised title", async () => {
    for (const lang of ["en", "id"] as const) {
      const meta = await generateMetadata({ params: Promise.resolve({ lang }) });
      expect(String(meta.title)).toContain(DICTS[lang].credits.title);
    }
  });

  it("credits copy has identical keys, no certification claims, and the page uses theme tokens without hex", () => {
    expect(Object.keys(en.credits).sort()).toEqual(Object.keys(id.credits).sort());
    const text = JSON.stringify([en.credits, id.credits]).toLowerCase();
    for (const p of ["certified", "compliant", "certification", "bersertifikat", "sertifikasi", "guaranteed", "dijamin", "terjamin"])
      expect(text).not.toContain(p);
    const src = readFileSync(join(process.cwd(), "src/app/[lang]/credits/page.tsx"), "utf8");
    expect(src).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(findOffPalette(src)).toEqual([]);
    for (const k of ["bg-background", "text-foreground"]) expect(src).toContain(k);
    // Borders come from theme tokens: the semantic border colour or the fixed FUSE palette tokens.
    expect(src).toMatch(/\bborder-(border|fuse-[a-z-]+)\b/);
    expect(src).not.toContain("backdrop");
    expect(src).not.toContain('"use client"');
  });
});
