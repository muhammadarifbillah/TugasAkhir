import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GalleryProvider } from "../gallery/gallery-provider";
import { LANDING_MOTION_QUERY } from "../motion";
import { HeroBackdrop } from "./hero-backdrop";
import { HeroFloor } from "./hero-floor";
import { HeroGrass } from "./hero-grass";
import { HeroSection } from "./hero-section";

type Json = Record<string, unknown>;
type ProviderProps = Parameters<typeof GalleryProvider>[0];

const ROOT = process.cwd();
const DIR = "src/components/landing/hero";
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const id = JSON.parse(read("src/dictionaries/id.json")) as {
  landing: Json & { ctaPrimary: string; ctaDashboard: string };
  categories: Json;
  app: { name: string };
};
const copy = id.landing.gallery as ProviderProps["copy"] & { headline: string; sub: string };

// r25: React hoists a <link rel="preload"> for each fetchPriority="high" panel image (it lands in <head> in the app).
const section = () =>
  renderToStaticMarkup(
    createElement(
      GalleryProvider,
      { lang: "id", appName: id.app.name, labels: id.categories, copy } as unknown as ProviderProps,
      createElement(HeroSection, { headline: copy.headline, sub: copy.sub }),
    ),
  ).replace(/^(?:<link rel="preload"[^>]*\/?>)+/, "");

describe("hero backdrop", () => {
  it("HeroBackdrop is an aria-hidden sky with a moon, at least 40 stars and leaf silhouettes, identical on every render", () => {
    const html = renderToStaticMarkup(createElement(HeroBackdrop));
    const root = html.slice(0, html.indexOf(">") + 1);
    expect(root).toContain('aria-hidden="true"');
    for (const s of ["data-hero-moon", "data-hero-leaves"]) expect(html, s).toContain(s);
    expect(html.match(/<circle/g)?.length ?? 0).toBeGreaterThanOrEqual(40);
    expect(renderToStaticMarkup(createElement(HeroBackdrop))).toBe(html);
    for (const s of ["<text", "<image"]) expect(html, s).not.toContain(s);
  });

  // r22 round 2: the reference frames the moon with dense foliage on both sides, not one small clump.
  it("HeroBackdrop has at least two leaf clusters", () => {
    const html = renderToStaticMarkup(createElement(HeroBackdrop));
    expect(html.match(/data-hero-leaves/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
  });
});

/** Class list of the first tag carrying `attr`. */
const classesOf = (html: string, attr: string) => {
  const at = html.indexOf(attr);
  const tag = html.slice(html.lastIndexOf("<", at), html.indexOf(">", at) + 1);
  return (tag.match(/class="([^"]*)"/)?.[1] ?? "").split(/\s+/);
};
const zOf = (classes: string[]) => {
  const z = classes.map((c) => c.match(/^(-?)z-(?:\[(-?\d+)\]|(\d+))$/)).find(Boolean);
  expect(z, classes.join(" ")).toBeTruthy();
  return Number(z![1] + (z![2] ?? z![3]));
};

describe("hero composition (r22 round 2)", () => {
  it("the hero fills the first screen on desktop with a sane minimum", () => {
    const tag = section().slice(0, section().indexOf(">") + 1);
    expect(tag).toContain("lg:h-[calc(100svh-3.5rem)]");
    expect(tag).toMatch(/lg:min-h-\[\d+px\]/);
  });

  it("the water floor sits behind the wall so its burst and orbs never cover a panel", () => {
    const html = section();
    const wall = html.lastIndexOf("<div", html.indexOf('role="group"'));
    const wrapper = html.lastIndexOf("<div", wall - 1);
    const wrapperClasses = (html.slice(wrapper, html.indexOf(">", wrapper)).match(/class="([^"]*)"/)?.[1] ?? "").split(/\s+/);
    expect(zOf(classesOf(html, "data-hero-floor"))).toBeLessThan(zOf(wrapperClasses));
  });

  // r30: no button in the stack, standing water from under the cards to the grass; moon, card width and the
  // reflection strip are read from the real markup/classes, never hardcoded.
  it("the first screen splits into title, card row, water and grass at 1440x900 and 1024x768", () => {
    const html = section();
    const num = (cls: string[], re: RegExp) => {
      const m = cls.map((c) => c.match(re)).find(Boolean);
      expect(m, `${re} in ${cls.join(" ")}`).toBeTruthy();
      return m!.slice(1).map(Number);
    };
    const titleAt = html.lastIndexOf("<div", html.indexOf("<h1"));
    const titleBox = (html.slice(titleAt, html.indexOf(">", titleAt)).match(/class="([^"]*)"/)?.[1] ?? "").split(/\s+/);
    const [ptMin, ptVw, ptMax] = num(titleBox, /^lg:pt-\[clamp\(([\d.]+)rem,([\d.]+)vw,([\d.]+)rem\)\]$/);
    // One-line title stack: h1 40 (lg:text-4xl, fits max-w-4xl), mt-2 8, sub 26 (one line in 60ch); no button.
    expect(titleBox).toContain("max-w-4xl");
    expect(classesOf(html, "<p ")).toContain("max-w-[60ch]");
    const STACK = 40 + 8 + 26;
    const wall = html.lastIndexOf("<div", html.indexOf('role="group"'));
    const wrapper = html.lastIndexOf("<div", wall - 1);
    const wrapperClasses = (html.slice(wrapper, html.indexOf(">", wrapper)).match(/class="([^"]*)"/)?.[1] ?? "").split(/\s+/);
    for (const c of ["lg:absolute", "lg:inset-x-0", "lg:-translate-y-1/2"]) expect(wrapperClasses, c).toContain(c);
    const [top] = num(wrapperClasses, /^lg:top-\[([\d.]+)%\]$/);
    const [waterPct] = num(classesOf(html, "data-hero-floor"), /^h-\[(\d+)%\]$/);
    expect(waterPct, "the pool reaches well past the card row").toBeGreaterThanOrEqual(40);

    const wallSrc = read("src/components/landing/gallery/hero-wall.tsx");
    const cw = wallSrc.match(/w-\[clamp\(([\d.]+)rem,([\d.]+)vw,([\d.]+)rem\)\]/);
    expect(cw, "card width clamp").not.toBeNull();
    const [cMin, cVw, cMax] = cw!.slice(1).map(Number);
    const reflAt = wallSrc.indexOf("data-panel-reflection");
    const refl = wallSrc.slice(reflAt, wallSrc.indexOf(">", reflAt)).match(/aspect-\[16\/([\d.]+)\]/);
    expect(refl, "reflection aspect ratio").not.toBeNull();
    const reflN = Number(refl![1]);

    // Sky: the moon (a circle filled with #hero-moon-fill) read from HeroBackdrop, sliced xMidYMin over the backdrop box.
    const heroSrc = read(`${DIR}/hero-section.tsx`);
    const backdrop = heroSrc.match(/h-\[clamp\(([\d.]+)rem,([\d.]+)vw,([\d.]+)rem\)\]/);
    expect(backdrop, "backdrop height clamp").not.toBeNull();
    const [bMin, bVw, bMax] = backdrop!.slice(1).map(Number);
    const sky = renderToStaticMarkup(createElement(HeroBackdrop));
    const [, skyW, skyH] = sky.match(/viewBox="0 0 (\d+) (\d+)"/)!.map(Number);
    const moon = sky.match(/<circle cx="([\d.]+)" cy="(-?[\d.]+)" r="([\d.]+)" fill="url\(#hero-moon-fill\)"/);
    expect(moon, "moon circle").toBeTruthy();
    const [moonCx, moonCy, moonR] = moon!.slice(1).map(Number);
    expect(moonCx).toBe(skyW / 2);
    expect(moonCy - moonR).toBeGreaterThanOrEqual(0);
    const moonBottom = moonCy + moonR;

    for (const { vw, vh } of [{ vw: 1440, vh: 900 }, { vw: 1024, vh: 768 }]) {
      const hh = Math.max(640, vh - 56);
      const boxH = Math.min(bMax * 16, Math.max(bMin * 16, (bVw * vw) / 100));
      const scale = Math.max(vw / skyW, boxH / skyH);
      const pt = Math.min(ptMax * 16, Math.max(ptMin * 16, (ptVw * vw) / 100));
      expect(pt, `${vw}px title below the moon`).toBeGreaterThanOrEqual(moonBottom * scale);
      const titleBottom = pt + STACK;
      expect(titleBottom / hh, `${vw}px title bottom`).toBeLessThanOrEqual(0.3);

      // Wrapper centred at top%: caption row (44px pause pill + pb-3), 16/10 card, 6px gap + the reflection strip.
      const w = Math.min(cMax * 16, Math.max(cMin * 16, (cVw * vw) / 100));
      const wrapperH = 56 + w / 1.6 + 6 + (w * reflN) / 16;
      const wrapperTop = (top / 100) * hh - wrapperH / 2;
      expect(wrapperTop, `${vw}px caption clears the sub`).toBeGreaterThanOrEqual(titleBottom + 8);
      const cardTop = wrapperTop + 56;
      expect(cardTop / hh, `${vw}px card top`).toBeGreaterThanOrEqual(0.26);
      const cardBottom = cardTop + w / 1.6;
      expect(cardBottom / hh, `${vw}px card bottom`).toBeLessThanOrEqual(0.76);
      // Standing water: the pool's top edge is above the cards' bottom edge, so it starts under the row.
      expect((hh * (100 - waterPct)) / 100, `${vw}px water top`).toBeLessThanOrEqual(cardBottom);
      expect(wrapperTop + wrapperH, `${vw}px reflection above the grass`).toBeLessThanOrEqual(hh - 72);
    }
  });

  // r30: the pool is the whole lower half of the floor, with long ripple lines and glass orbs sitting in it.
  it("the floor is standing water from under the cards to the grass, with ripple lines and glass orbs", () => {
    const html = renderToStaticMarkup(createElement(HeroFloor));
    const H = Number(html.match(/viewBox="0 0 \d+ (\d+)"/)![1]);
    expect(html, "water group holds the pool rect").toMatch(/<g class="hero-water">\s*<rect[^>]*data-hero-water[^>]*>/);
    const pool = html.match(/<rect[^>]*data-hero-water[^>]*>/)![0];
    expect(Number(pool.match(/ height="([\d.]+)"/)![1])).toBeGreaterThanOrEqual(0.8 * H);
    expect(html.match(/class="hero-ripple-line"/g)?.length ?? 0).toBeGreaterThanOrEqual(12);
    const glass = [...html.matchAll(/<g class="hero-orb"><circle cx="[\d.]+" cy="([\d.]+)" r="[\d.]+" fill="url\(#hero-orb-glass\)"/g)];
    expect(glass.length, "glass orbs").toBeGreaterThanOrEqual(2);
    for (const [, cy] of glass) expect(Number(cy)).toBeGreaterThanOrEqual(0.4 * H);
    expect(html.match(/id="hero-ripple"/g) ?? []).toHaveLength(1);
    expect(html).toContain("#0e2a3a");
    expect(renderToStaticMarkup(createElement(HeroFloor))).toBe(html);
  });

  // r30.2: the water stays calm: one soft glow instead of a starburst, dim short ripples and small orbs.
  it("the water is calm: one soft glow, dim ripples and small warm and blue orbs", () => {
    const html = renderToStaticMarkup(createElement(HeroFloor));
    const src = read(`${DIR}/hero-floor.tsx`);
    expect(src).toContain("data-hero-glow");
    for (const s of ["rotate(", "[-60, -30, 0, 30, 60]", "BURST_Y - 50"]) expect(src, s).not.toContain(s);
    expect(html).toContain("data-hero-glow");
    const lines = [...html.matchAll(/<rect[^>]*class="hero-ripple-line"[^>]*>/g)].map((m) => m[0]);
    expect(lines.length).toBeGreaterThanOrEqual(12);
    expect(lines.length).toBeLessThanOrEqual(14);
    for (const t of lines) expect(t).toContain('opacity="0.12"');
    for (const kind of ["warm", "blue"]) {
      const orb = html.match(new RegExp(`<circle cx="[\\d.]+" cy="[\\d.]+" r="([\\d.]+)" fill="url\\(#hero-orb-${kind}\\)"`));
      expect(orb, `${kind} orb`).toBeTruthy();
      expect(Number(orb![1]), `${kind} radius`).toBeLessThanOrEqual(14);
    }
  });


  it("the sky has a small full moon at the top centre, a wide blurred blue-teal nebula and dense stars", () => {
    const html = renderToStaticMarkup(createElement(HeroBackdrop));
    const W = Number(html.match(/viewBox="0 0 (\d+) /)![1]);
    const moon = html.match(/<circle cx="([\d.]+)" cy="(-?[\d.]+)" r="([\d.]+)" fill="url\(#hero-moon-fill\)"/);
    expect(moon, "moon circle").toBeTruthy();
    const [cx, cy, r] = moon!.slice(1).map(Number);
    expect(cx).toBe(W / 2);
    expect(r).toBeLessThanOrEqual(90);
    expect(cy - r).toBeGreaterThanOrEqual(0);
    const nebAt = html.indexOf("data-hero-nebula");
    expect(nebAt, "nebula group").toBeGreaterThan(-1);
    const nebTag = html.slice(html.lastIndexOf("<", nebAt), html.indexOf(">", nebAt) + 1);
    expect(nebTag).toContain('filter="url(#hero-nebula-blur)"');
    expect(html).toContain('<filter id="hero-nebula-blur"');
    expect(html).toContain("feGaussianBlur");
    const rx = [...html.matchAll(/<ellipse [^>]*rx="([\d.]+)"/g)].map((m) => Number(m[1]));
    expect(rx.length).toBeGreaterThanOrEqual(3);
    expect(Math.max(...rx)).toBeGreaterThanOrEqual(0.28 * W);
    for (const color of ["#2f6fd6", "#1fb5c9"]) expect(html, color).toContain(color);
    expect(html.match(/class="hero-star"/g)?.length ?? 0).toBeGreaterThanOrEqual(120);
    expect(html.match(/data-hero-leaves/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
    for (const s of ["<image", "<text"]) expect(html, s).not.toContain(s);
    expect(renderToStaticMarkup(createElement(HeroBackdrop))).toBe(html);
  });

  // r30.2: foliage keeps to the two corners; nothing hangs in front of the moon and nebula.
  it("leaves stay in the two corners, darker than the sky and slightly transparent", () => {
    const html = renderToStaticMarkup(createElement(HeroBackdrop));
    expect(html).not.toContain("translate(380 -20)");
    const groups = [...html.matchAll(/<g[^>]*data-hero-leaves[^>]*>/g)].map((m) => m[0]);
    expect(groups).toHaveLength(2);
    for (const g of groups) {
      expect(g).toContain('fill="#050b12"');
      expect(g).toContain('opacity="0.9"');
    }
  });

  // r30.2: two thin wisps, one tilted, finish the nebula without turning it into fog.
  it("the nebula carries at least two thin wisps", () => {
    const html = renderToStaticMarkup(createElement(HeroBackdrop));
    const from = html.indexOf("data-hero-nebula");
    const nebula = html.slice(from, html.indexOf("</g>", from));
    const wisps = [...nebula.matchAll(/<ellipse[^>]*data-hero-wisp[^>]*>/g)].map((m) => m[0]);
    expect(wisps.length).toBeGreaterThanOrEqual(2);
    expect(wisps.some((t) => t.includes('transform="rotate('))).toBe(true);
    for (const t of wisps) expect(Number(t.match(/opacity="([\d.]+)"/)?.[1]), t).toBeLessThanOrEqual(0.18);
  });

  it("the hero shows the hint and the gallery label", () => {
    const html = section();
    expect(html).toContain(copy.hint);
    expect(html).toContain((id.categories as { galleryLabel: string }).galleryLabel);
  });
});

describe("hero floor and grass (r22 round 3)", () => {
  it("orbs stay in the outer 30 % on each side so they never cover the centred caption", () => {
    const html = renderToStaticMarkup(createElement(HeroFloor));
    const W = Number(html.match(/viewBox="0 0 (\d+) /)![1]);
    const orbs = [...html.matchAll(/<g class="hero-orb"><circle cx="([\d.]+)" cy="[\d.]+" r="([\d.]+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(orbs.length).toBeGreaterThanOrEqual(3);
    for (const [cx, r] of orbs) expect(cx + r <= 0.3 * W || cx - r >= 0.7 * W, `orb at ${cx}`).toBe(true);
  });

  it("the water behind the grass glows teal and the blade tips catch it", () => {
    expect(renderToStaticMarkup(createElement(HeroFloor))).toContain("#0e2a3a");
    const grass = renderToStaticMarkup(createElement(HeroGrass));
    expect(grass).toContain("#16283a");
    expect(grass).toContain('fill="#000"');
  });
});

describe("hero section", () => {
  // r30: hero has no CTA (owner 2026-11-28); only the headline and the sub sit above the wall.
  it("hero has no call to action: only title and sub above the wall", () => {
    const html = section();
    const title = html.slice(html.indexOf("<h1"), html.indexOf('role="group"'));
    expect(title).not.toMatch(/<a\b|<button/);
    for (const s of [id.landing.ctaPrimary, id.landing.ctaDashboard, 'href="/id/register"', 'href="/id/dashboard"']) expect(html, s).not.toContain(s);
    const src = read(`${DIR}/hero-section.tsx`);
    for (const s of ["next/link", "ctaHref", "ctaLabel"]) expect(src, s).not.toContain(s);
  });

  it("HeroSection is always black and stacks backdrop, title, sub, wall, floor and grass in order", () => {
    const html = section();
    const tag = html.slice(0, html.indexOf(">") + 1);
    expect(tag.startsWith("<section")).toBe(true);
    expect(tag).toContain('id="mulai-hero"');
    expect(tag).toMatch(/(?<![\w:-])bg-(?:\[#000\]|black)(?![\w/-])/);
    // Fixed black in both themes: nothing on the section switches with dark:.
    expect(tag).not.toContain("dark:");
    for (const s of ["isolate", "overflow-hidden"]) expect(tag, s).toContain(s);

    // "<p " with a space: SVG "<path" must not count as a paragraph.
    const order = ["data-hero-backdrop", "<h1", "<p ", 'role="group"', "data-hero-floor", "data-hero-grass"];
    const at = order.map((s) => html.indexOf(s));
    order.forEach((s, i) => expect(at[i], s).toBeGreaterThan(-1));
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.slice(at[1], at[3])).not.toMatch(/<a\b|<button/);
    expect(html).not.toContain('href="#rak"');
    for (const s of ["data-hero-floor", "data-hero-grass"]) {
      const t = html.slice(html.lastIndexOf("<", html.indexOf(s)), html.indexOf(">", html.indexOf(s)) + 1);
      expect(t, s).toContain('aria-hidden="true"');
    }
    expect(html).toContain('id="hero-ripple"');
    expect(html).toContain(copy.hint);
  });

  it("hero.css keeps all ambient animation inside the landing motion media query and turns it off on reduce", () => {
    const css = read(`${DIR}/hero.css`);
    const media = `@media ${LANDING_MOTION_QUERY}`;
    const start = css.indexOf(media);
    expect(start, media).toBeGreaterThan(-1);
    let depth = 0;
    let end = -1;
    for (let i = css.indexOf("{", start); i < css.length; i++) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}" && --depth === 0) {
        end = i;
        break;
      }
    }
    expect(end).toBeGreaterThan(start);
    const uses = [...css.matchAll(/(?<![\w-])animation(?:-name)?\s*:(?!\s*none)/g)].map((m) => m.index);
    expect(uses.length).toBeGreaterThan(0);
    for (const u of uses) expect(u > start && u < end, `animation at ${u}`).toBe(true);
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain("@keyframes");
  });

  // r30: the water bobs and the ripples glide only where LANDING_MOTION_QUERY matches; reduce kills all three.
  it("water motion runs only inside the landing motion query and stops on reduce", () => {
    const css = read(`${DIR}/hero.css`);
    const media = `@media ${LANDING_MOTION_QUERY}`;
    const start = css.indexOf(media);
    expect(start, media).toBeGreaterThan(-1);
    let depth = 0;
    let end = -1;
    for (let i = css.indexOf("{", start); i < css.length; i++) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}" && --depth === 0) {
        end = i;
        break;
      }
    }
    expect(end).toBeGreaterThan(start);

    const at = css.indexOf("@keyframes hero-bob");
    expect(at, "@keyframes hero-bob").toBeGreaterThan(-1);
    const open = css.indexOf("{", at);
    let d = 0;
    let close = -1;
    for (let i = open; i < css.length; i++) {
      if (css[i] === "{") d++;
      else if (css[i] === "}" && --d === 0) {
        close = i;
        break;
      }
    }
    expect(close).toBeGreaterThan(open);
    for (const m of css.slice(open, close).matchAll(/(-?\d+(?:\.\d+)?)px/g)) expect(Math.abs(Number(m[1]))).toBeLessThanOrEqual(4);

    const reduce = "@media (prefers-reduced-motion: reduce)";
    const reduceAt = css.indexOf(reduce);
    expect(reduceAt, reduce).toBeGreaterThan(-1);
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    for (const sel of [".hero-water", ".hero-ripple-line", "[data-panel-reflection]"]) {
      expect(css.slice(reduceAt), `${sel} off on reduce`).toMatch(new RegExp(`${esc(sel)}[^{}]*\\{[^{}]*animation:\\s*none`));
      let from = 0;
      for (;;) {
        const i = css.indexOf(sel, from);
        if (i < 0) break;
        const o = css.indexOf("{", i);
        const body = css.slice(o, css.indexOf("}", o));
        if (/animation\s*:/.test(body) && !/animation\s*:\s*none/.test(body)) expect(i > start && i < end, `${sel} animation at ${i}`).toBe(true);
        from = i + sel.length;
      }
    }
  });

  it("no hero source uses backdrop-blur or raster images", () => {
    const files = readdirSync(join(ROOT, DIR)).filter((f) => /\.(tsx?|css)$/.test(f) && !f.includes(".test."));
    // r25: hero-scene.tsx and moods.ts were removed (the wall shows template screenshots), leaving five sources.
    expect(files.length).toBeGreaterThanOrEqual(5);
    for (const f of files) {
      const text = read(`${DIR}/${f}`);
      for (const s of ["backdrop-blur", "backdrop-filter", "<image", "<img", ".png", ".jpg", "Math.random"]) expect(text, `${f} ${s}`).not.toContain(s);
    }
    expect(read(`${DIR}/hero-section.tsx`)).toContain('import "./hero.css"');
  });
});
