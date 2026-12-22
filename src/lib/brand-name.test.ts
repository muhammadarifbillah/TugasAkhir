import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import manifest from "@/app/manifest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  FUSE_ACCENT_DARK,
  FUSE_ACCENT_LIGHT,
  FUSE_LENS_BOTTOM,
  FUSE_LENS_CORE,
  FUSE_LENS_LEFT,
  FUSE_LENS_RIGHT,
  FUSE_LENS_TOP,
} from "@/components/brand/fuse-geometry";

// Built from pieces so this file never counts as an occurrence of the old name.
const OLD = ["shield", "forge"].join("");
const OLD_RE = new RegExp(OLD, "i");
// Legacy dev account: changing the email orphans the existing dev user's projects.
const EXCEPTIONS = ['src/auth.ts:const DEV_EMAIL = "dev@' + OLD + '.local";'];
// Docker volume/network names shared with docker-compose.yml; renaming them drops the scanner caches.
const INFRA_NAME = new RegExp(
  `^src/lib/scanner/run\\.ts:.*\\b${OLD}-(trivy-cache|semgrep-cache|semgrep-rules|npm-cache|pip-cache|scanner-net)\\b`,
);
const FORBIDDEN = /kepatuhan|patuh|complian|bersertifikat|terjamin|diperkeras|certified|hardened|guaranteed|100% aman/i;

const ROOT = process.cwd();
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

function strings(v: unknown, path = ""): Array<[string, string]> {
  if (typeof v === "string") return [[path, v]];
  if (Array.isArray(v)) return v.flatMap((x, i) => strings(x, `${path}[${i}]`));
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => strings(x, path ? `${path}.${k}` : k));
  return [];
}

const DICTS = { en, id } as Record<string, Record<string, unknown>>;

describe("brand name", () => {
  it('app.name is "FUSE" in en and id', () => {
    expect(en.app.name).toBe("FUSE");
    expect(id.app.name).toBe("FUSE");
  });

  it("no dictionary string still names the product Saksi", () => {
    const hits = Object.entries(DICTS).flatMap(([lang, d]) =>
      strings(d)
        .filter(([, s]) => /\bSaksi\b/.test(s))
        .map(([p]) => `${lang}:${p}`),
    );
    expect(hits).toEqual([]);
  });

  it("app.tagline uses the witness tagline in en and id", () => {
    expect(en.app.tagline).toBe("AI code ships only with a witness. Every stage is mapped to ISO/IEC 27001:2022.");
    expect(id.app.tagline).toBe("Kode AI lolos hanya bila ada saksinya. Setiap tahap dipetakan ke ISO/IEC 27001:2022.");
  });

  it("no dictionary string contains the old name", () => {
    const hits = Object.entries(DICTS).flatMap(([lang, d]) =>
      strings(d)
        .filter(([, s]) => OLD_RE.test(s))
        .map(([p]) => `${lang}:${p}`),
    );
    expect(hits).toEqual([]);
  });

  it("no non-test source under src contains the old name except the recorded exceptions", () => {
    const files = (readdirSync(join(ROOT, "src"), { recursive: true }) as string[])
      .map((f) => `src/${f.replace(/\\/g, "/")}`)
      .filter((f) => /\.(ts|tsx|json|css)$/.test(f) && !f.endsWith(".test.ts") && !f.startsWith("src/generated/"));
    const hits = files.flatMap((f) =>
      read(f)
        .split(/\r?\n/)
        .filter((line) => OLD_RE.test(line))
        .map((line) => `${f}:${line.trim()}`),
    );
    expect(hits.filter((h) => !INFRA_NAME.test(h))).toEqual(EXCEPTIONS);
  });

  it("app, landing, dashboard and auth copy has no compliance or forbidden phrases", () => {
    const hits = Object.entries(DICTS).flatMap(([lang, d]) =>
      (["app", "landing", "dashboard", "auth", "categories"] as const).flatMap((ns) =>
        strings(d[ns] ?? {}, ns)
          .filter(([, s]) => FORBIDDEN.test(s))
          .map(([p, s]) => `${lang}:${p}: ${s}`),
      ),
    );
    expect(hits).toEqual([]);
  });

  it("manifest uses the new name and short_name", () => {
    const m = manifest();
    expect(m.short_name).toBe("FUSE");
    expect(m.name?.startsWith("FUSE")).toBe(true);
    expect(m.theme_color).toBe("#12284C");
  });

  it("layout metadata titles, OG wordmark and footer template use the new name", () => {
    const layout = read("src/app/[lang]/layout.tsx");
    expect(layout.split('title: "FUSE: ').length - 1).toBe(2);
    expect(layout).toContain("label={`${dict.app.name}: ${dict.app.tagline} ${dict.app.frameworkNote}`}");
    expect(layout).not.toContain("\u2014");
    expect(layout).toContain("name={dict.app.name}");
    const og = read("src/app/opengraph-image.tsx");
    expect(og).toContain("WORD_FUSE");
    expect(og).toContain('alt = "FUSE');
  });

  it("FuseLockup renders the Code-Lens Hub v2 mark, wordmark, contextual variants, and calibrated surfaces", async () => {
    const { FuseLockup } = await import("@/components/brand/fuse-lockup");
    const html = renderToStaticMarkup(createElement(FuseLockup, { label: "FUSE" }));
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="FUSE"');
    expect(html.match(/class="fuse-rail"/g)).toHaveLength(2);
    expect(html.match(/class="fuse-bracket"/g)).toHaveLength(2);
    expect(html.match(/class="fuse-core"/g)).toHaveLength(1);
    expect(html).toContain(`d="${FUSE_LENS_TOP}"`);
    expect(html).toContain(`d="${FUSE_LENS_BOTTOM}"`);
    expect(html).toContain(`d="${FUSE_LENS_LEFT}"`);
    expect(html).toContain(`d="${FUSE_LENS_RIGHT}"`);
    expect(html).toContain(`d="${FUSE_LENS_CORE}"`);
    expect(html).toContain("#1D4ED8");
    for (const legacy of ["#04A2FB", "#8448FC", "#02D564", "#2AC66A"]) {
      expect(html).not.toContain(legacy);
    }
    // Pure crisp vector without blurry filters, <text>, <rect>, or <linearGradient>.
    expect(html).not.toContain("feGaussianBlur");
    expect(html).not.toContain("<text");
    expect(html).not.toContain("<rect");
    expect(html).not.toContain("<linearGradient");
    // Wordmark renders all 4 filled F-U-S-E letter paths in currentColor.
    const words = html.match(/<g[^>]*class="fuse-word"[^>]*>[\s\S]*?<\/g>/g) ?? [];
    expect(words).toHaveLength(1);
    expect(html.match(/fuse-word/g)).toHaveLength(1);
    expect(words[0]).toContain('fill="currentColor"');
    expect(words[0]?.match(/<path/g) ?? []).toHaveLength(4);

    // Contextual variants & calibrated surfaces
    const mark = renderToStaticMarkup(createElement(FuseLockup, { label: "FUSE", variant: "mark" }));
    expect(mark).toContain("fuse-lens");
    expect(mark).not.toContain("fuse-word");
    const markOnlyHtml = renderToStaticMarkup(createElement(FuseLockup, { label: "FUSE", markOnly: true }));
    expect(markOnlyHtml).toContain("fuse-lens");
    expect(markOnlyHtml).not.toContain("fuse-word");
    expect(markOnlyHtml.match(/class="fuse-rail"/g)?.length).toBe(2);
    expect(markOnlyHtml.match(/class="fuse-bracket"/g)?.length).toBe(2);
    expect(markOnlyHtml.match(/class="fuse-core"/g)?.length).toBe(1);

    const wordmarkOnly = renderToStaticMarkup(createElement(FuseLockup, { label: "FUSE", variant: "wordmark" }));
    expect(wordmarkOnly).not.toContain("fuse-lens");
    expect(wordmarkOnly).toContain("fuse-word");

    const stacked = renderToStaticMarkup(createElement(FuseLockup, { label: "FUSE", variant: "stacked" }));
    expect(stacked).toContain('viewBox="-2 -2 164 152"');
    expect(stacked).toContain("fuse-lens");
    expect(stacked).toContain("fuse-word");

    const darkSurface = renderToStaticMarkup(createElement(FuseLockup, { label: "FUSE", surface: "dark" }));
    expect(darkSurface).toContain(`fill="${FUSE_ACCENT_DARK}"`);
    const lightSurface = renderToStaticMarkup(createElement(FuseLockup, { label: "FUSE", surface: "light" }));
    expect(lightSurface).toContain(`fill="${FUSE_ACCENT_LIGHT}"`);
  });

  it("header and footer render the lockup; header drops the shield icon and links home", () => {
    const header = read("src/components/header.tsx");
    expect(header).toContain("<FuseLockup");
    expect(header).toContain('from "@/components/brand/fuse-lockup"');
    expect(header).not.toContain("ShieldCheck");
    // Home is the first nav entry on desktop and in the mobile menu.
    expect(header.match(/dict\.nav\.home/g)).toHaveLength(2);
    expect(header).toContain('href={`/${lang}`} label={dict.nav.home}');
    expect(read("src/components/mobile-menu.tsx")).toContain("{labels.home}");
    expect(read("src/components/site-footer.tsx")).toContain("<FuseLockup");
    // The mark owns its colours now; it must not depend on the old mono class.
    expect(read("src/components/brand/fuse-lockup.tsx")).not.toContain("fuse-mark");
  });

  it("icon.svg, opengraph-image.tsx and global-error.tsx use the unified FUSE mark", () => {
    const icon = read("src/app/icon.svg");
    expect(icon).toContain(FUSE_LENS_TOP);
    expect(icon).toContain(FUSE_LENS_BOTTOM);
    expect(icon).toContain(FUSE_LENS_LEFT);
    expect(icon).toContain(FUSE_LENS_RIGHT);
    expect(icon).toContain(FUSE_LENS_CORE);
    expect(icon).toContain("#6AA8FF");
    expect(icon).toContain("#F4F7FC");
    expect(icon).not.toMatch(/#(02D564|2AC66A|047842|070709|16151A|1F2326|04A2FB|7c6cf6)\b/i);
    expect(read("src/app/opengraph-image.tsx")).toContain("@/components/brand/fuse-geometry");
    expect(read("src/app/global-error.tsx")).toContain("@/components/brand/fuse-geometry");
  });

  // rename Saksi → FUSE 2026-11-27: product outputs, package name and docs now carry FUSE.
  it("product outputs use FUSE", () => {
    expect(read("src/components/landing/matrix-download.tsx")).toContain('"fuse-matriks-nist-iso.csv"');
    const panel = read("src/components/studio/deliverables-panel.tsx");
    expect(panel).toContain('"fuse-website"');
    expect(panel).toContain("fuse-${projectId}.zip");
    expect(panel).toContain("[![FUSE](https://img.shields.io/badge/FUSE-");
    expect(read("src/app/api/github/push/route.ts")).toContain("via FUSE");
    const docs = read("src/lib/docs.ts");
    expect(docs).toContain("Generated by FUSE");
    expect(docs).toContain("name: FUSE Security Pipeline");
    expect(read("src/lib/pdf.tsx")).toContain("Generated by FUSE");
  });

  it('package.json and package-lock.json root name is "fuse"', () => {
    expect(JSON.parse(read("package.json")).name).toBe("fuse");
    const lock = JSON.parse(read("package-lock.json"));
    expect(lock.name).toBe("fuse");
    expect(lock.packages[""].name).toBe("fuse");
  });

  it(".gitignore keeps the referensi/ design reference folder out of git", () => {
    const lines = read(".gitignore").split(/\r?\n/).map((l) => l.trim());
    expect(lines.some((l) => l === "/referensi/" || l === "referensi/")).toBe(true);
  });

  it("no source names the product Saksi and no lowercase Saksi slug remains", () => {
    const list = (dir: string) =>
      (readdirSync(join(ROOT, dir), { recursive: true }) as string[])
        .map((f) => `${dir}/${f.replace(/\\/g, "/")}`)
        .filter((f) => /\.(ts|tsx|json|css)$/.test(f) && !f.startsWith("src/generated/"));
    const src = list("src");
    // Built from pieces so this file never matches its own check.
    const SLUG = ["sak", "si-"].join("");
    const wordHits = src
      .filter((f) => !/\.test\.tsx?$/.test(f) && !f.startsWith("src/dictionaries/"))
      .flatMap((f) => read(f).split(/\r?\n/).filter((l) => /\bSaksi\b/.test(l)).map((l) => `${f}:${l.trim()}`));
    const slugHits = [...src, ...list("scripts"), "package.json"]
      .flatMap((f) => read(f).split(/\r?\n/).filter((l) => l.includes(SLUG)).map((l) => `${f}:${l.trim()}`));
    expect(wordHits).toEqual([]);
    expect(slugHits).toEqual([]);
  });

  it("old favicon.ico is gone and icon.svg stays the FUSE mark", () => {
    expect(existsSync(join(ROOT, "src/app/favicon.ico"))).toBe(false);
    const icon = read("src/app/icon.svg");
    expect(icon).toContain("#6AA8FF");
    expect(icon).toContain("#F4F7FC");
  });

  it("README starts with # FUSE and DEPLOY.md no longer names Saksi", () => {
    expect(read("README.md").startsWith("# FUSE")).toBe(true);
    expect(read("DEPLOY.md")).not.toMatch(/\bSaksi\b/);
  });

  it("docker-compose keeps the legacy shieldforge-db volume", () => {
    const compose = read("docker-compose.yml");
    expect(compose).toContain(`- ${OLD}-db:/var/lib/postgresql/data`);
    expect(compose.split(/\r?\n/)).toContain(`  ${OLD}-db:`);
  });
});
