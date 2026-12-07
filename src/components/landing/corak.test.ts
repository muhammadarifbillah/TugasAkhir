import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Corak, type CorakVariant } from "./corak";

const VARIANTS: CorakVariant[] = ["lipat", "serpih", "pita", "bidang", "busa"];
const render = (variant: CorakVariant) => renderToStaticMarkup(createElement(Corak, { variant, className: "x-test" }));
const pageSrc = () => readFileSync(join(process.cwd(), "src/app/[lang]/page.tsx"), "utf8");
const src = () => readFileSync(join(process.cwd(), "src/components/landing/corak.tsx"), "utf8");

describe("Corak", () => {
  it("stretches to the card instead of cropping the fold away", () => {
    for (const variant of VARIANTS) {
      const root = render(variant).slice(0, render(variant).indexOf(">") + 1);
      expect(root, variant).toContain('preserveAspectRatio="none"');
      expect(root, variant).toContain('aria-hidden="true"');
      expect(root, variant).toContain('focusable="false"');
    }
  });

  it("paints only corak tokens, never raw or washed colours", () => {
    for (const variant of VARIANTS) {
      for (const [, attr, value] of render(variant).matchAll(/\s(fill|stroke|stop-color|stroke-opacity|stop-opacity)="([^"]*)"/g)) {
        const ok = /^(var\(--corak-[a-z-]+\)|url\(#corak-[a-z-]+\)|none|[\d.]+)$/.test(value);
        expect(ok, `${variant}: ${attr}="${value}"`).toBe(true);
      }
    }
    expect(src()).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it("gives each variant its own heritage architectural motif with corak and foil tokens", () => {
    const html = VARIANTS.map(render);
    expect(new Set(html).size).toBe(VARIANTS.length);
    const expectedIds = [
      "corak-lipat-frame",
      "corak-serpih-tile",
      "corak-pita-band",
      "corak-bidang-horizon",
      "corak-busa-seal",
    ];
    VARIANTS.forEach((v, i) => {
      expect(html[i], v).toContain(expectedIds[i]);
      expect(html[i], `${v} foil crest`).toContain("var(--corak-foil)");
    });
  });

  it("can drop its base so a card keeps its own fill", () => {
    const withBase = renderToStaticMarkup(createElement(Corak, { variant: "lipat" }));
    const noBase = renderToStaticMarkup(createElement(Corak, { variant: "lipat", base: false }));
    expect(withBase).toContain('fill="var(--corak-deep)"');
    expect(noBase).not.toContain('fill="var(--corak-deep)"');
    expect(noBase).toContain("corak-lipat-frame");
  });

  it("is applied to the page and the FUSE cards, not a demo block", () => {
    const page = pageSrc();
    expect(page).toContain('<Corak variant="bidang"');
    expect(page).toContain('<Corak variant="pita"');
    expect(page).not.toContain("CorakShowcase");
    const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
    expect(read("src/app/[lang]/dashboard/page.tsx")).toContain('<Corak variant="pita"');
    expect(read("src/components/dashboard/dashboard-stats.tsx")).toContain('<Corak variant="busa"');
    expect(read("src/components/dashboard/project-card.tsx")).toContain('<Corak variant="serpih"');
  });
});
