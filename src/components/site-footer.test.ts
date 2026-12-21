import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { FOOTER_COPY } from "@/lib/footer-copy";

let pathname = "/en";
vi.mock("next/navigation", () => ({ usePathname: () => pathname, useRouter: () => ({ push() {}, refresh() {} }) }));

const { SiteFooter } = await import("./site-footer");
const SCANNERS = ["Semgrep", "Trivy"];
const render = (signedIn = false) =>
  renderToStaticMarkup(createElement(SiteFooter, { name: "FUSE", label: "FUSE footer", scanners: SCANNERS, signedIn }));
const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
const STAGES = Array(5).fill("/id#tahap");

describe("SiteFooter", () => {
  beforeEach(() => {
    pathname = "/en";
  });

  it("links to the example templates page in the current language", () => {
    for (const [lang, d] of [["en", en], ["id", id]] as const) {
      pathname = `/${lang}/dashboard`;
      const html = render();
      expect(html).toMatch(new RegExp(`<a[^>]*href="/${lang}/credits"[^>]*>${d.footer.credits}</a>`));
      expect(html).toContain("FUSE footer");
    }
    expect(en.footer.credits).toBe("Example templates");
    expect(id.footer.credits).toBe("Contoh template");
  });

  it("landing, guest: product anchors, the five real stage names, resources and sign-in/register", () => {
    pathname = "/id";
    const html = render();
    expect(html).toContain('data-footer="landing"');
    expect(hrefs(html)).toEqual([
      "/id#masalah", "/id#tahap", "/id#studio", "/id#hasil", "/id#faq",
      ...STAGES,
      "/id/guide", "/id/credits",
      "/id/login", "/id/register",
    ]);
    for (const s of Object.values(id.stages)) expect(html).toContain(s.name.replace(/&/g, "&amp;"));
  });

  it("landing: trust column (standards from the strip, scanners from the caller), legal bar, language switch and Blue Heritage panorama", () => {
    pathname = "/id";
    const html = render();
    for (const item of id.landing.stripItems) expect(html).toContain(item);
    for (const s of SCANNERS) expect(html).toContain(s);
    expect(html).toContain(`© ${new Date().getFullYear()} FUSE`);
    expect(html).toContain(id.app.frameworkNote);
    expect(html).toContain(`aria-label="${id.settings.language}"`);
    expect(html).toContain('data-footer-panorama=""');
    expect(html).toContain("footer-panorama.png");
    expect(html).toContain('alt=""');
  });

  it("a signed-in member's account column points into the app, on the landing and in the app", () => {
    for (const path of ["/id", "/id/dashboard"]) {
      pathname = path;
      const links = hrefs(render(true));
      expect(links.slice(-3), path).toEqual(["/id/dashboard", "/id/settings", "/id/profile"]);
      expect(links).not.toContain("/id/login");
    }
  });

  it("app pages get the compact professional footer: no landing anchors, no panorama", () => {
    pathname = "/id/guide";
    const html = render();
    expect(html).toContain('data-footer="app"');
    expect(html).not.toContain("data-footer-panorama");
    expect(hrefs(html)).toEqual([...STAGES, "/id/guide", "/id/credits", "/id/login", "/id/register"]);
    for (const item of id.landing.stripItems) expect(html).toContain(item);
  });

  it("authenticated workspace pages use a slim utility footer without landing/stage columns", () => {
    for (const path of ["/id/dashboard", "/id/settings", "/id/profile", "/id/projects/new"]) {
      pathname = path;
      const html = render(true);
      expect(html, path).toContain('data-footer="workspace"');
      expect(html, path).not.toContain("data-footer-panorama");
      expect(html, path).not.toContain("/id#tahap");
      expect(hrefs(html), path).toEqual(["/id/guide", "/id/credits", "/id/dashboard", "/id/settings", "/id/profile"]);
    }
  });

  it("falls back to the default language for unknown paths and stays hidden in the studio", () => {
    pathname = "/zz/whatever";
    expect(render()).toContain('href="/en/credits"');
    pathname = "/id/studio/p1/design";
    expect(render()).toBe("");
  });
});

describe("FOOTER_COPY parity", () => {
  it("matches en and id dictionary values key-by-key", () => {
    for (const [lang, full] of [["en", en], ["id", id]] as const) {
      const copy = FOOTER_COPY[lang];
      expect(copy.app.tagline, `${lang}.app.tagline`).toBe(full.app.tagline);
      expect(copy.app.frameworkNote, `${lang}.app.frameworkNote`).toBe(full.app.frameworkNote);
      for (const k of Object.keys(copy.footer) as (keyof typeof copy.footer)[]) {
        expect(copy.footer[k], `${lang}.footer.${String(k)}`).toBe(full.footer[k]);
      }
      for (const k of Object.keys(copy.nav) as (keyof typeof copy.nav)[]) {
        expect(copy.nav[k], `${lang}.nav.${String(k)}`).toBe(full.nav[k]);
      }
      expect(copy.auth.signInLink, `${lang}.auth.signInLink`).toBe(full.auth.signInLink);
      expect(copy.auth.createAccount, `${lang}.auth.createAccount`).toBe(full.auth.createAccount);
      expect(copy.landing.stripLabel, `${lang}.landing.stripLabel`).toBe(full.landing.stripLabel);
      expect(copy.landing.stripItems, `${lang}.landing.stripItems`).toEqual(full.landing.stripItems);
      expect(copy.landing.gallery.specScanner, `${lang}.landing.gallery.specScanner`).toBe(full.landing.gallery.specScanner);
      expect(copy.settings.language, `${lang}.settings.language`).toBe(full.settings.language);
      for (const stage of Object.keys(copy.stages) as (keyof typeof copy.stages)[]) {
        expect(copy.stages[stage].name, `${lang}.stages.${stage}.name`).toBe(full.stages[stage].name);
      }
    }
  });
});
