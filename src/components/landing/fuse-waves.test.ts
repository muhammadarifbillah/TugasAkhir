import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PALETTE } from "@/lib/palette";
import { FuseWaves } from "./fuse-waves";

const count = (s: string, sub: string) => s.split(sub).length - 1;
/** Opening tag that starts at `at`. */
const tagAt = (s: string, at: number) => s.slice(at, s.indexOf(">", at) + 1);
/** Source from the element carrying `marker` to the next `</section>`. */
const sectionFrom = (src: string, marker: string) => {
  const at = src.indexOf(marker);
  expect(at, marker).toBeGreaterThan(-1);
  return src.slice(at, src.indexOf("</section>", at));
};

const pageSrc = () => readFileSync(join(process.cwd(), "src/app/[lang]/page.tsx"), "utf8");

describe("FuseWaves", () => {
  it('FuseWaves uses preserveAspectRatio="none" so the waves stretch instead of being cropped', () => {
    const root = tagAt(renderToStaticMarkup(createElement(FuseWaves)), 0);
    expect(root).toContain('preserveAspectRatio="none"');
  });

  // Owner decision 2026-11-30: the corridor is the landing hero; the template wall stays in the repo, unused.
  it("the landing hero is the corridor and carries no FuseWaves", () => {
    const src = pageSrc();
    expect(src).toContain("<LorongSuite");
    expect(src).not.toContain("<HeroSection");
    expect(src).not.toContain("<FuseWaves");
  });

  it("the closing CTA is a plain section with no decorative waves", () => {
    const cta = sectionFrom(pageSrc(), 'id="mulai"');
    expect(cta).not.toContain("<FuseWaves");
    expect(cta).toContain("{l.closingTitle}");
    expect(cta).toContain("{l.ctaGates}");
  });

  it("FuseWaves is an aria-hidden layered palette SVG", () => {
    const html = renderToStaticMarkup(createElement(FuseWaves, { className: "x-test" }));
    expect(html.startsWith("<svg")).toBe(true);
    const root = tagAt(html, 0);
    expect(root).toContain('aria-hidden="true"');
    expect(root).toContain('focusable="false"');
    expect(root).not.toContain("slice");
    expect(root).toContain('class="x-test"');
    expect(count(html, "<path")).toBeGreaterThanOrEqual(4);
    const allowed = new Set([...Object.values(PALETTE).map((h) => h.toLowerCase()), "none"]);
    for (const [, attr, value] of html.matchAll(/\s(fill|stroke|stop-color)="([^"]*)"/g))
      expect(allowed.has(value.toLowerCase()) || /^url\(#[^)]+\)$/.test(value), `${attr}="${value}"`).toBe(true);
    for (const s of ["<animate", "<image", "filter", "blur", "<text"]) expect(html, s).not.toContain(s);
  });

  it("page.tsx keeps the waves component out of the corridor landing", () => {
    expect(pageSrc()).not.toContain("components/landing/fuse-waves");
  });
});
