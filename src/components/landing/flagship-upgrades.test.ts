import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AI_PROVIDERS, GATE_MAPPING, SCORE_WEIGHTS } from "@/lib/landing-facts";
import { ArchitectureStrip } from "./architecture-strip";
import { ChassisFrame } from "./chassis-frame";
import { DeliverablesShowcase } from "./deliverables-showcase";
import { LandingCommandDock } from "./landing-command-dock";
import { SCAN_TOOLS } from "./lorong/facts";
import { ProductPreview } from "./product-preview";
import { Reveal } from "./reveal";

const ROOT = process.cwd();
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

describe("flagship landing upgrades", () => {
  it("ArchitectureStrip renders all 12 providers, 4 scanners, and score calculator across auto and theater tones", () => {
    for (const lang of ["id", "en"] as const) {
      for (const tone of ["auto", "theater"] as const) {
        const html = renderToStaticMarkup(createElement(ArchitectureStrip, { lang, tone }));
        for (const provider of AI_PROVIDERS) expect(html).toContain(provider);
        for (const tool of SCAN_TOOLS) expect(html).toContain(tool);
        expect(html).toContain(`-${SCORE_WEIGHTS.critical}`);
        expect(html).toContain(`-${SCORE_WEIGHTS.high}`);
        expect(html).toContain(`-${SCORE_WEIGHTS.medium}`);
        expect(html).toContain(`-${SCORE_WEIGHTS.low}`);
        expect(html).toContain('data-testid="arch-sim-score"');
        expect(html).not.toContain("\u2014");
      }
    }
    expect(read("src/components/landing/architecture-strip.tsx")).not.toContain("backdrop");
  });

  it("ProductPreview keeps 3-img SSR contract without darkSrc and renders theater mode + split controls with darkSrc", () => {
    const plainShots = [0, 1, 2].map((i) => ({
      src: `/landing/shot-${i}.jpg`,
      width: 400,
      height: 300,
      alt: `Alt ${i}`,
      caption: `Caption ${i}`,
    }));
    const plainHtml = renderToStaticMarkup(
      createElement(ProductPreview, { shots: plainShots, figureLabels: ["Fig 1", "Fig 2", "Fig 3"] }),
    );
    expect(plainHtml.match(/<img/g)).toHaveLength(3);

    const dualShots = [0, 1, 2].map((i) => ({
      src: `/landing/shot-${i}.jpg`,
      darkSrc: `/landing/shot-${i}-dark.jpg`,
      width: 400,
      height: 300,
      alt: `Alt ${i}`,
      caption: `Caption ${i}`,
    }));
    const theaterHtml = renderToStaticMarkup(
      createElement(ProductPreview, {
        shots: dualShots,
        figureLabels: ["Fig 1", "Fig 2", "Fig 3"],
        lang: "id",
        tone: "theater",
      }),
    );
    expect(theaterHtml).toContain("Bandingkan");
    expect(theaterHtml).toContain("Checklist sub-langkah &amp; kunci tahap");
    for (const g of GATE_MAPPING) expect(theaterHtml).toContain(g.nist);
    expect(theaterHtml).not.toContain("\u2014");
  });

  it("DeliverablesShowcase renders live miniature preview including public SVG badge without off-palette colors", () => {
    const html = renderToStaticMarkup(
      createElement(DeliverablesShowcase, {
        hideModeTabs: true,
        lang: "id",
        deliverables: [
          {
            id: "badge",
            file: "/api/badge/[projectId]",
            kind: "SVG",
            title: "Lencana publik",
            chapters: [{ title: "The Score", lines: ["91 / 100"] }],
            notes: ["Cached 60s."],
          },
        ],
        tools: [],
        labels: {
          tabOutputs: "Hasil",
          tabTools: "Alat",
          contentsLabel: "Isi",
          formatLabel: "Format",
          whenLabel: "Kapan",
          stageLabel: "Tahap",
          outlineLabel: "Daftar isi",
        },
      }),
    );
    expect(html).toContain("FUSE · SSDF");
    expect(html).toContain("91 / 100");
    expect(html).not.toContain("\u2014");
  });

  it("LandingCommandDock and ChassisFrame render cleanly without backdrop-blur or em dashes", () => {
    const dockHtml = renderToStaticMarkup(
      createElement(LandingCommandDock, {
        lang: "id",
        sectionLabels: {
          masalah: "Masalah",
          tahap: "Lima tahap",
          studio: "Studio",
          hasil: "Hasil",
          faq: "FAQ",
          mulai: "Mulai",
        },
        gates: [{ index: 0, code: "analysis", title: "Analisis", nist: ["PO.1.1"], iso: ["A.5.1"], stepCount: 5 }],
        deliverables: [{ index: 0, id: "manual", title: "Buku Manual", file: "MANUAL-BOOK.pdf", kind: "PDF" }],
        matrix: [{ gate: "Analisis", subStep: "Brief", nist: ["PO.1.1"], iso: ["A.5.1"] }],
        downloadLabel: "Unduh ({count})",
      }),
    );
    expect(dockHtml).toContain("Cari cepat");
    expect(dockHtml).toContain("Masalah");
    expect(dockHtml).not.toContain("\u2014");

    const frameHtml = renderToStaticMarkup(
      createElement(ChassisFrame, { showTopCrosses: true, showBottomCrosses: true }, createElement("div", null, "Body")),
    );
    expect(frameHtml).toContain("<svg");
    expect(frameHtml).toContain("Body");

    expect(read("src/components/landing/landing-command-dock.tsx")).not.toContain("backdrop");
    expect(read("src/components/landing/chassis-frame.tsx")).not.toContain("backdrop");

    const revealHtml = renderToStaticMarkup(createElement(Reveal, null, createElement("span", null, "Revealed")));
    expect(revealHtml).toContain("Revealed");
    expect(read("src/components/landing/reveal.tsx")).not.toContain("backdrop");
    expect(read("src/components/landing/reveal.tsx")).not.toContain("repeat: Infinity");
  });
});
