import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";

let pathname = "/id";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const { OnLanding, SectionNav, SECTION_IDS } = await import("./section-nav");

describe("SectionNav", () => {
  it("links the landing sections in page order, then the guide, with nothing marked before the observer runs", () => {
    const labels = { masalah: "M", tahap: "T", studio: "S", hasil: "H", faq: "F" };
    const html = renderToStaticMarkup(createElement(SectionNav, { lang: "id", labels, guide: "G" }));
    expect([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual([...SECTION_IDS.map((s) => `/id#${s}`), "/id/guide"]);
    expect(html).not.toContain("aria-current");
    // Plain text links (pattern study: Supabase / Linear), not a pill capsule.
    expect(html).not.toMatch(/<nav[^>]*rounded-full/);
  });

  it("only points at sections the landing actually renders", () => {
    const dir = "src/components/landing/sections";
    const src = readdirSync(dir).map((f) => readFileSync(`${dir}/${f}`, "utf8")).join("\n");
    for (const s of SECTION_IDS) expect(src, s).toMatch(new RegExp(`<section id="${s}"`));
  });

  it("OnLanding swaps its content between the landing and every other page", () => {
    const el = () => renderToStaticMarkup(createElement(OnLanding, { otherwise: "APP" }, "LANDING"));
    pathname = "/id";
    expect(el()).toBe("LANDING");
    pathname = "/id/dashboard";
    expect(el()).toBe("APP");
    pathname = "/id";
  });

  it("header: guests get the anchors and the guest CTA; members get them on the landing, with an open-dashboard CTA", () => {
    const header = readFileSync("src/components/header.tsx", "utf8");
    expect(header).toContain("<SectionNav");
    expect(header).toMatch(/<OnLanding[\s\S]*?>\s*\{sections\}\s*<\/OnLanding>\s*\) : \(\s*sections\s*\)/);
    expect(header).toContain("primaryCta(lang, false)");
    expect(header).toContain("dict.nav.startProject");
    expect(header).toMatch(/<OnLanding\s+otherwise=/);
    expect(header).toContain("primaryCta(lang, true)");
    expect(header).toContain("dict.landing.ctaDashboard");
    // The row lines up with the landing's content column (styled in globals.css).
    expect(header).toContain("site-header-inner");
    expect(readFileSync("src/app/globals.css", "utf8")).toMatch(/:has\(\.landing-audit\) \.site-header-inner \{[^}]*max-width: 72rem/);
    // The layout reads the session once and hands it to both header and footer.
    expect(header).not.toContain("await auth()\n");
    const layout = readFileSync("src/app/[lang]/layout.tsx", "utf8");
    expect(layout).toMatch(/<Header lang=\{lang\} session=\{session\}/);
    expect(layout).toMatch(/signedIn=\{Boolean\(session\?\.user\)\}/);
    expect(layout).toContain("scanners={SCANNER_NAMES}");
  });

  it("the landing anchors only show from lg; below that the Menu button carries them (768-1023 px overflowed)", async () => {
    const { MobileMenu } = await import("./mobile-menu");
    const labels = { masalah: "M", tahap: "T", studio: "S", hasil: "H", faq: "F" };
    const nav = renderToStaticMarkup(createElement(SectionNav, { lang: "id", labels, guide: "G" })).match(/<nav[^>]*>/)?.[0] ?? "";
    expect(nav).toContain("lg:flex");
    expect(nav).not.toContain("md:flex");
    const menu = (isLoggedIn: boolean) =>
      renderToStaticMarkup(
        createElement(MobileMenu, {
          lang: "id",
          labels: Object.fromEntries(Object.keys(id.nav).map((k) => [k, k])) as never,
          isLoggedIn,
          userName: null,
          userEmail: null,
          userImage: null,
          userUsername: null,
          logoutAction: async () => {},
        }),
      ).match(/^<div[^>]*>/)?.[0];
    pathname = "/id/login";
    expect(menu(false)).toBe('<div class="lg:hidden">');
    expect(menu(true)).toBe('<div class="md:hidden">');
    pathname = "/id";
    expect(menu(true)).toBe('<div class="lg:hidden">');
  });

  it("has the nav and footer labels in both languages", () => {
    for (const d of [en, id]) {
      for (const k of ["anchorProblem", "anchorStudio", "startProject"] as const) expect(d.nav[k]).toBeTruthy();
      for (const k of ["explore", "stages", "resources", "account"] as const) expect(d.footer[k]).toBeTruthy();
    }
    expect(id.nav.startProject).not.toMatch(/gratis/i);
    expect(en.nav.startProject).not.toMatch(/free/i);
  });
});
