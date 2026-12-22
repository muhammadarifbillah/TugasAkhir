import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const PAGE = "src/app/[lang]/page.tsx";

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };
const landing = (lang: "en" | "id") =>
  (JSON.parse(read(`src/dictionaries/${lang}.json`)) as { landing: Record<string, Json> }).landing;

/** Every source file under `dir` matching `ext`, tests and generated code excluded. */
function walk(dir: string, ext: RegExp, out: string[] = []): string[] {
  for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      if (path === "src/generated") continue;
      walk(path, ext, out);
    } else if (ext.test(entry.name) && !entry.name.endsWith(".test.ts") && !entry.name.endsWith(".test.tsx")) {
      out.push(path);
    }
  }
  return out;
}

function keys(value: Json, prefix = ""): string[] {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return [prefix];
  return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}

function strings(value: Json): string[] {
  if (typeof value === "string") return [value];
  if (value === null || typeof value !== "object") return [];
  return (Array.isArray(value) ? value : Object.values(value)).flatMap(strings);
}

const RETIRED = [
  "about-section",
  "architecture-flow",
  "audience-tiles",
  "deliverables",
  "gate-coupons",
  "gate-link",
  "glossary",
  "hero-shield",
  "how-it-works",
  "how-vignettes",
  "ledger",
  "proof-section",
  "substeps-disclosure",
];

const FINAL_KEYS = [
  "books", "closingHighlights", "closingLede", "closingProblem", "closingTitle", "comparison", "ctaDashboard", "ctaGates", "ctaPrimary", "deliverableSummaries", "facts", "factsLede", "faq", "faqHeading", "faqHelp", "faqLede", "faqScope", "figure",
  "gallery", "gates", "loop", "mapArtifact", "mapIso", "mapNist", "newTab",
  "pills", "previewShots", "previewTitle", "problemEngine", "problemLede", "problemStat", "problemStatShow", "problemStatSource",
  "problemStatUrl", "problemTitle", "sandboxLead", "statNist", "statProviders", "statStages", "statSubsteps", "steps",
  "stripItems", "stripLabel", "studioHotspots",
];

describe("landing information architecture", () => {
  it("section anchors follow the evidence-dossier landing order", () => {
    const sections = [
      ["masalah", "src/components/landing/sections/problem-section.tsx"],
      ["tahap", "src/components/landing/sections/gates-section.tsx"],
      ["studio", "src/components/landing/sections/studio-section.tsx"],
      ["hasil", "src/components/landing/sections/results-section.tsx"],
      ["faq", "src/components/landing/sections/faq-section.tsx"],
      ["mulai", "src/components/landing/sections/closing-section.tsx"],
    ] as const;
    expect(read("src/components/landing/lorong/lorong-suite.tsx")).toContain("lorong-page");
    for (const [id, file] of sections) expect(read(file), id).toContain(`id="${id}"`);
    const page = read(PAGE);
    const order = [
      "<LorongSuite",
      "<StandardsStrip",
      "<ProblemSection",
      "<GatesSection",
      "<StudioSection",
      "<ResultsSection",
      "<FaqSection",
      "<ClosingSection",
    ];
    const at = order.map((s) => page.indexOf(s));
    for (const [i, s] of order.entries()) expect(at[i], s).toBeGreaterThanOrEqual(0);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it("page renders corridor, standards strip, problem + 3D scanner, gates, studio, results, FAQ and CTA in order", () => {
    const page = read(PAGE);
    expect(read("src/components/landing/sections/faq-section.tsx")).toContain("defaultOpen={0}");
    // Members get the dashboard CTA in the corridor hero too; guests keep the corridor's own label.
    expect(page).toContain("<LorongSuite lang={lang} primary={session?.user ? { href: cta.href, label: l.ctaDashboard } : undefined} />");
    const suite = read("src/components/landing/lorong/lorong-suite.tsx");
    expect(suite).not.toContain("href={`/${lang}/register`}");
    expect(suite.match(/href=\{cta\.href\}/g)).toHaveLength(2);
    // The 3D scanner is wired through its lazy loader so Three.js is not in the first bundle.
    expect(page).toContain("<LazySecurityScanner3D");
    expect(page).toContain("BOOKS");
    for (const s of ["AboutSection", "ArchitectureFlow", "AudienceTiles", "Deliverables\"", "GateCoupons", "GateLinkProvider", "Glossary", "HowItWorks", "ProofSection", "SubStepsDisclosure", "139,92,246"])
      expect(page, s).not.toContain(s);
  });

  it("no hero-tape or retired landing component remains", () => {
    expect(existsSync(join(ROOT, "src/components/landing/hero-tape"))).toBe(false);
    expect(existsSync(join(ROOT, "scripts/hero-tape"))).toBe(false);
    for (const f of RETIRED) expect(existsSync(join(ROOT, `src/components/landing/${f}.tsx`)), f).toBe(false);
    const banned = ["hero-tape", "HeroTape", "heroTapeScene", "hero-shield", "gate-coupons", "proof-section", "substeps-disclosure", "gate-link", "how-vignettes", "components/landing/ledger"];
    const offenders = [...walk("src", /\.(ts|tsx|css)$/), ...walk("scripts", /\.(ts|tsx|css)$/)].flatMap((f) => {
      const text = read(f);
      return banned.filter((b) => text.includes(b)).map((b) => `${f}: ${b}`);
    });
    expect(offenders).toEqual([]);
  });
});

describe("primary CTA", () => {
  it("primaryCta sends guests to register and members to the dashboard", async () => {
    // Imported inside the test so the rest of the suite still runs before the helper exists.
    const { primaryCta } = await import("@/components/landing/primary-cta");
    expect(primaryCta("id", false)).toEqual({ href: "/id/register", label: "ctaPrimary" });
    expect(primaryCta("en", true)).toEqual({ href: "/en/dashboard", label: "ctaDashboard" });
  });

  // r30: hero has no CTA (owner 2026-11-28); primaryCta now feeds only the closing CTA.
  it("landing page uses primaryCta for the closing CTA only", () => {
    const page = read(PAGE);
    const closing = read("src/components/landing/sections/closing-section.tsx");
    expect(page).toContain("primaryCta(");
    expect(page).not.toContain("/login");
    expect(closing.match(/href=\{cta\.href\}/g) ?? []).toHaveLength(1);
    expect(closing.match(/\{cta\.label\}/g) ?? []).toHaveLength(1);
    expect(page).not.toContain("ctaHref");
    expect(closing).toContain('href="#tahap"');
    expect(closing).toContain("{title}");
    expect(closing).toContain("{secondaryLabel}");
    expect(page).toContain("title={l.closingTitle}");
    expect(page).toContain("secondaryLabel={l.ctaGates}");
  });
});

describe("landing copy", () => {
  it("landing dictionary has exactly the final keys in id and en", () => {
    for (const lang of ["id", "en"] as const) {
      const l = landing(lang);
      expect(Object.keys(l).sort(), lang).toEqual(FINAL_KEYS);
      expect(Object.keys(l.pills as Record<string, Json>).sort()).toEqual(["faq", "gates", "problem", "results", "start", "studio"]);
      const faq = l.faq as { q: string; a: string }[];
      expect(faq).toHaveLength(7);
      expect(faq[0].q).toContain("ISO 27001");
    }
    expect(keys(landing("id")).sort()).toEqual(keys(landing("en")).sort());
  });

  it("section titles and kept copy are pinned", () => {
    const want: Record<string, { id: string; en: string }> = {
      problemTitle: {
        id: "Kode AI cepat jadi. Tanpa gerbang, celahnya ikut tayang.",
        en: "AI code ships fast. Without gates, flaws ship with it.",
      },
      previewTitle: {
        id: "Satu studio untuk membangun, memindai, dan membuktikan.",
        en: "One studio to build, scan, and prove.",
      },
      closingTitle: {
        id: "Jalankan proyek pertama Anda lewat lima gerbang.",
        en: "Run your first project through five gates.",
      },
      "loop.title": {
        id: "Lima gerbang menuju kode siap rilis.",
        en: "Five gates to release-ready code.",
      },
      "books.title": { id: "Alat yang bekerja di dalam studio.", en: "Tools that work inside the studio." },
      faqHeading: {
        id: "Cakupan, standar, dan batasan yang jujur.",
        en: "Scope, standards, and clear boundaries.",
      },
      ctaPrimary: { id: "Mulai proyek gratis", en: "Start a free project" },
    };
    const get = (l: Record<string, Json>, path: string) =>
      path.split(".").reduce<Json>((v, k) => (v && typeof v === "object" && !Array.isArray(v) ? v[k] : null), l);
    for (const [key, v] of Object.entries(want)) {
      expect({ key, value: get(landing("id"), key) }).toEqual({ key, value: v.id });
      expect({ key, value: get(landing("en"), key) }).toEqual({ key, value: v.en });
    }
  });

  it("standards strip names only the standards, ISO/IEC 27001:2022 Annex A first; #tahap does not repeat the scanners", () => {
    expect(landing("id").stripLabel).toBe("Dipetakan ke");
    expect(landing("en").stripLabel).toBe("Mapped to");
    expect(landing("id").stripItems).toEqual(["ISO/IEC 27001:2022 Annex A", "NIST SSDF SP 800-218 (pelengkap)"]);
    expect(landing("en").stripItems).toEqual(["ISO/IEC 27001:2022 Annex A", "NIST SSDF SP 800-218 (complement)"]);
    for (const lang of ["id", "en"] as const) expect((landing(lang).loop as Record<string, Json>).scanners, lang).toBeUndefined();
  });

  it("says the problem once: only the problem title carries the 'ships fast' line, and Annex A is named one way", () => {
    for (const [lang, phrase] of [["id", "cepat jadi"], ["en", "ships fast"]] as const) {
      const l = landing(lang);
      const hits = strings(l).filter((s) => s.toLowerCase().includes(phrase));
      expect(hits, lang).toEqual([l.problemTitle]);
    }
    expect(strings(landing("id")).filter((s) => s.includes("Lampiran A"))).toEqual([]);
  });

  it("states only what the code enforces: the gate rule, the example finding and no per-project pricing", () => {
    for (const lang of ["id", "en"] as const) {
      const l = landing(lang) as Record<string, Json>;
      const copy = strings(l).join(" \n ");
      expect(copy, lang).not.toMatch(/ambang rilis 85|release threshold of 85|proyek pertama gratis|gratis untuk proyek pertama|free for (your )?first project/i);
      expect(String((l.gates as Record<string, Json>).exampleNote), lang).not.toMatch(/kritis|critical/i);
      expect(String((l.sandboxLead as Record<string, Json>).subtitle), lang).not.toMatch(/85/);
      const c = l.comparison as { columns: string[]; rows: { aspect: string; without: string; with: string }[] };
      expect(c.columns, lang).toHaveLength(3);
      expect(c.rows, lang).toHaveLength(5);
      expect(c.rows.some((r) => r.with.includes("{scanners}")), lang).toBe(true);
      expect(c.rows.some((r) => r.with.includes("{formula}")), lang).toBe(true);
      const help = l.faqHelp as Record<string, Json>;
      expect(Object.keys(help).sort(), lang).toEqual(["body", "label", "title"]);
    }
    expect(existsSync(join(ROOT, "src/app/[lang]/guide/page.tsx"))).toBe(true);
  });

  it("landing copy has no forbidden phrases", () => {
    const forbidden = [
      "bersertifikat",
      "patuh standar",
      "100% aman",
      "terjamin",
      "diperkeras",
      "certified",
      "compliant",
      "100% secure",
      "guaranteed",
      "hardened",
    ];
    const hits = [...strings(landing("en")), ...strings(landing("id"))]
      .map((s) => s.toLowerCase())
      .flatMap((s) => forbidden.filter((p) => s.includes(p)).map((p) => `${p}: ${s}`));
    expect(hits).toEqual([]);
  });
});

describe("kept landing components", () => {
  it("StandardsStrip, ProductPreview and Faq keep their contracts", async () => {
    const { StandardsStrip } = await import("@/components/landing/standards-strip");
    const { ProductPreview } = await import("@/components/landing/product-preview");
    const { Faq } = await import("@/components/landing/faq");

    const plain = renderToStaticMarkup(
      createElement(StandardsStrip, { label: "Mapped to", items: ["ISO", "Semgrep"], tools: ["npm-audit"] }),
    );
    // One readable sentence for assistive tech; the moving marquee copy is decoration.
    expect(plain).toContain('<p class="sr-only">Mapped to ISO, Semgrep.</p>');
    expect(plain).toMatch(/<ul[^>]*aria-hidden="true"/);
    expect(plain).toContain(">npm-audit<");
    expect(plain.match(/<strong/g) ?? []).toEqual([]);

    const shots = [0, 1, 2].map((i) => ({ src: `/landing/shot-${i}.jpg`, width: 400, height: 300, alt: `Alt ${i}`, caption: `Caption ${i}` }));
    const figureLabels = ["Fig 1", "Fig 2", "Fig 3"];
    const preview = renderToStaticMarkup(createElement(ProductPreview, { shots, figureLabels }));
    expect(preview.match(/<img/g)).toHaveLength(3);
    for (const s of shots) {
      expect(preview).toContain(`alt="${s.alt}"`);
      expect(preview).toContain(s.caption);
    }
    for (const f of figureLabels) expect(preview).toContain(f);

    const faq = renderToStaticMarkup(
      createElement(Faq, { items: [{ q: "Q1", a: "A1" }, { q: "Q2", a: "A2" }, { q: "Q3", a: "A3" }], defaultOpen: 0 }),
    );
    expect(faq.match(/<details[^>]*\sopen=""/g)).toHaveLength(1);
    expect(faq.indexOf('open=""')).toBeLessThan(faq.indexOf("Q2"));
    // Three dynamic imports of heavy landing components; on a busy machine the
    // default 20s expires in the parallel full-suite run.
  }, 60_000);

  it("product preview bezel paints the gradient card surface as a background, not a colour", () => {
    const src = read("src/components/landing/product-preview.tsx");
    for (const s of ["bg-[var(--fuse-card-bg)]", "var(--fuse-card-bg)_", 'stroke="var(--fuse-card-bg)"']) expect(src, s).not.toContain(s);
    expect(src).toContain("[background:var(--fuse-card-bg)]");
  });

  it("blueprint describes the final landing and its motion", () => {
    const bp = read("DESIGN-BLUEPRINT.md");
    for (const s of ["gate-loop", "book-shelf", "| M12 |", "| M13 |", "| M14 |"]) expect(bp, s).toContain(s);
    for (const s of ["Pita Pindai stage", "| M1 | Hero Pita Pindai", "gate-coupons"]) expect(bp, s).not.toContain(s);
  });
});

describe("no autoplay on the landing page", () => {
  it("landing components have no autoplaying loop", () => {
    const patterns = ["setInterval", "animate-pulse", "animate-ping", "repeat: Infinity"];
    const offenders = walk("src/components/landing", /\.tsx$/).flatMap((f) => {
      const text = read(f);
      return patterns.filter((p) => text.includes(p)).map((p) => `${f}: ${p}`);
    });
    expect(offenders).toEqual([]);
  });
});
