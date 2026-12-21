import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AI_PROVIDERS, GATE_MAPPING, gateFacts } from "@/lib/landing-facts";
import { SCAN_TOOLS } from "../lorong/facts";
import { LiveSecuritySandbox } from "../live-security-sandbox";
import { buildLoopGates, buildMatrix, buildPreviewShots, type LoopGate } from "../landing-data";
import { ClosingSection } from "./closing-section";
import { FaqSection } from "./faq-section";
import { GatesSection } from "./gates-section";
import { isoPoint } from "./iso-figures";
import { KeyFacts } from "./key-facts";
import { SectionTitle } from "../landing-section";
import { ProblemSection } from "./problem-section";
import { ResultsSection } from "./results-section";
import { StudioSection } from "./studio-section";
import { VerdictBoard, type VerdictBoardLabels } from "./verdict-board";

const steps = ["Analisis", "Desain", "Pengembangan", "Pengujian", "Serah terima"].map((title) => ({ title, why: `why ${title}`, artifact: `artifact ${title}` }));
const gates = buildLoopGates(gateFacts(), GATE_MAPPING, steps, (code, id) => `${code}:${id}`);
const matrix = buildMatrix(gates);

const labels: VerdictBoardLabels = {
  hint: "Pilih tahap",
  substeps: "{count} sub-langkah",
  substepsTitle: "Sub-langkah",
  statusPass: "Lulus",
  statusFail: "Gagal",
  statusLocked: "Terkunci",
  exampleNote: "Contoh status",
  nist: "NIST",
  iso: "ISO",
  artifact: "Artefak",
  returnLabel: "Kembali ke tahap",
  returnNote: "Hasil tetap tersimpan.",
};

describe("landing sections", () => {
  it("VerdictBoard renders five tabs, submit types, status labels with icons and the selected panel", () => {
    const html = renderToStaticMarkup(createElement(VerdictBoard, { gates, labels }));
    expect(html.match(/role="tab"/g)).toHaveLength(5);
    expect(html.match(/role="tabpanel"/g)).toHaveLength(1);
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
    for (const s of ["Lulus", "Gagal", "Terkunci", "Analisis", "Sub-langkah", "Contoh status"]) expect(html).toContain(s);
    expect(html.match(/<svg/g)?.length ?? 0).toBeGreaterThanOrEqual(5);
    expect(html).toContain("5 sub-langkah");
    expect(html).toContain("type=\"button\"");
    expect(html).toContain("tabindex=\"0\"");
    expect(html).toContain("tabindex=\"-1\"");
  });

  it("VerdictBoard numbers the gates /01–/05 and repeats the selected number on the panel", () => {
    const html = renderToStaticMarkup(createElement(VerdictBoard, { gates, labels }));
    for (const n of ["/01", "/02", "/03", "/04", "/05"]) expect(html).toContain(n);
    expect(html.match(/\/01</g)).toHaveLength(2);
  });

  it("VerdictBoard lays the five gates out as one horizontal stepper with a connector", () => {
    const html = renderToStaticMarkup(createElement(VerdictBoard, { gates, labels }));
    expect(html).toContain('aria-orientation="horizontal"');
    expect(html).toContain('data-stepper="gates"');
    expect(html).toMatch(/data-connector/);
    expect(html.match(/data-status="pass"/g)).toHaveLength(3);
    expect(html.match(/data-status="fail"/g)).toHaveLength(1);
    expect(html.match(/data-status="locked"/g)).toHaveLength(1);
  });

  it("GatesSection puts the title and lede straight over the board, without repeating the scanner list", () => {
    const html = renderToStaticMarkup(createElement(GatesSection, { title: "Lima tahap", lede: "Satu putaran", gates, labels }));
    expect(html).toContain('id="tahap"');
    expect(html).toContain("Lima tahap");
    expect(html.indexOf("Satu putaran")).toBeLessThan(html.indexOf('role="tablist"'));
    expect(html).not.toContain("Semgrep");
  });

  it("SectionTitle is one plain heading in the sans face, with no accented phrase", () => {
    const html = renderToStaticMarkup(createElement(SectionTitle, null, "Satu putaran, lima tahap."));
    expect(html).toMatch(/<h2 class="[^"]*font-sans[^"]*">Satu putaran, lima tahap\.<\/h2>/);
  });

  it("KeyFacts lists each real count with its label beside one heading, with no English tag labels", () => {
    const html = renderToStaticMarkup(
      createElement(KeyFacts, { title: "Fakta kunci", facts: [{ value: 13, label: "kontrol" }, { value: 6, label: "keluaran" }] }),
    );
    expect(html).toContain("Fakta kunci");
    expect(html.match(/<li[\s>]/g)).toHaveLength(2);
    expect(html).toMatch(/>13<\/[a-z]+>.*kontrol/);
    for (const s of ["Annex A<", "Deliverables", "SAST / SCA", "BYOK<"]) expect(html, s).not.toContain(s);
  });

  const comparison = {
    caption: "Tanpa gerbang vs FUSE",
    columns: ["Aspek", "Kode langsung dari chat AI", "Lewat FUSE"] as [string, string, string],
    rows: [
      { aspect: "Pemeriksaan keamanan", without: "Tidak ada", with: "Semgrep, Trivy" },
      { aspect: "Temuan berat", without: "Ikut terpakai", with: "Tahap 4 tertahan" },
    ],
  };
  const problem = (children?: ReturnType<typeof createElement>) =>
    renderToStaticMarkup(
      createElement(
        ProblemSection,
        { title: "Judul masalah", stat: "Dalam 45% pengujian, kode buatan AI memunculkan celah.", source: "Sumber", sourceUrl: "https://example.com/report", newTab: "(tab baru)", comparison },
        children,
      ),
    );

  it("ProblemSection keeps the sourced statistic as a waffle and adds a real comparison table", () => {
    const html = problem(createElement("div", null, "slot"));
    expect(html).toContain("Judul masalah");
    expect(html).toContain('href="https://example.com/report"');
    expect(html).toMatch(/aria-hidden="true" data-chart="waffle"/);
    expect(html.match(/data-cell="on"/g)).toHaveLength(45);
    expect(html.match(/45%/g)).toHaveLength(1);
    expect(html).toContain("<table");
    expect(html).toContain("<caption");
    expect(html.match(/<th[^>]*scope="col"/g)).toHaveLength(3);
    expect(html.match(/<th[^>]*scope="row"/g)).toHaveLength(2);
    for (const r of comparison.rows) for (const v of Object.values(r)) expect(html).toContain(v);
    expect(html.indexOf("slot")).toBeGreaterThan(html.lastIndexOf("</table>"));
  });

  it("ProblemSection highlights only the FUSE column of the comparison", () => {
    const html = problem();
    expect(html.match(/data-col="fuse"/g)).toHaveLength(1 + comparison.rows.length);
    expect(html.match(/data-col="without"/g)).toHaveLength(1 + comparison.rows.length);
  });

  it("ProblemSection invents no file traces or English ledger chrome", () => {
    const html = problem();
    for (const s of ["auth.ts", "sha256", "queryRawUnsafe", "Control gate risk ledger", "checkpoints", "OWASP / CWE", 'style="height:'])
      expect(html, s).not.toContain(s);
  });

  const shots = buildPreviewShots([
    { alt: "alt 1", caption: "Ruang kerja", detail: "detail 1", highlights: ["h1", "h2", "h3"] },
    { alt: "alt 2", caption: "Pindai dan skor", detail: "detail 2", highlights: ["p1"] },
    { alt: "alt 3", caption: "Pemetaan", detail: "detail 3", highlights: ["m1"] },
  ]);

  it("StudioSection shows the three panels as tabs over one optimized image", () => {
    const html = renderToStaticMarkup(createElement(StudioSection, { title: "Studio", lede: "Lede", shots }));
    expect(html.match(/role="tab"/g)).toHaveLength(3);
    expect(html.match(/role="tabpanel"/g)).toHaveLength(1);
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
    for (const s of shots) expect(html).toContain(s.caption);
    for (const s of ["detail 1", "h1", "h2", "h3", 'alt="alt 1"']) expect(html).toContain(s);
    expect(html).not.toContain('alt="alt 2"');
    expect(html.match(/<img[^>]*srcSet="/gi)).toHaveLength(1);
    expect(html.match(/<img[^>]*sizes="/gi)).toHaveLength(1);
  });

  const chapters = ["Overview", "Project Structure", "Getting Started", "Security Notes", "Deployment"].map((title) => ({ title, lines: ["x"] }));
  const deliverables = ["manual", "iso", "matrix", "source", "repo", "badge"].map((id, i) => ({
    id: id as "manual",
    file: `file-${i}.md`,
    kind: "PDF",
    title: ["Manual Book", "Laporan", "Matriks", "Kode", "Repo", "Lencana"][i]!,
    summary: `ringkas ${i}`,
    chapters: i < 2 ? chapters : [],
    notes: ["n"],
  }));
  const results = () =>
    renderToStaticMarkup(createElement(ResultsSection, { title: "Enam keluaran", body: "Isi", deliverables, matrix, downloadLabel: "Unduh ({count})" }));

  it("ResultsSection is a six-cell bento with every chapter and the CSV action inside the matrix cell", () => {
    const html = results();
    expect(html).toContain('id="hasil"');
    expect(html).toContain('data-visual="audit-pack"');
    expect(html.match(/data-bento=/g)).toHaveLength(6);
    expect(html.match(/data-bento="lg"/g)).toHaveLength(2);
    for (const d of deliverables) {
      expect(html).toContain(d.title);
      expect(html).toContain(d.file);
      expect(html).toContain(d.summary);
    }
    for (const c of chapters) expect(html.match(new RegExp(`>${c.title}<`, "g"))).toHaveLength(2);
    const matrixCell = html.slice(html.indexOf('data-bento-id="matrix"'), html.indexOf('data-bento-id="source"'));
    expect(matrixCell).toContain("Unduh (26)");
    expect(html.match(/Unduh \(26\)/g)).toHaveLength(1);
  });

  it("ResultsSection invents no commits, scores or chapter-to-control mapping", () => {
    const html = results();
    for (const s of ["a4f9c12", "0 secrets", "91 / 100", "A.8.25", "4 sections", "21 controls", ">p.1<"]) expect(html, s).not.toContain(s);
  });

  it("the sandbox does not mount the 3D pipeline until its tab is opened", () => {
    const html = renderToStaticMarkup(createElement(LiveSecuritySandbox, { lang: "id", scannerSlot: createElement("i", { id: "pipeline-probe" }) }));
    expect(html).not.toContain("pipeline-probe");
    expect(html).toContain("Pipeline 3D");
  });

  it("the sandbox gate follows the server rule: held while a high or critical finding is open, no score threshold", () => {
    const html = renderToStaticMarkup(createElement(LiveSecuritySandbox, { lang: "id", scannerSlot: null }));
    expect(html).toContain("Tertahan: temuan tinggi/kritis terbuka");
    expect(html).not.toMatch(/[<>]=? ?85/);
  });

  it("FaqSection fills placeholders, shows the scope and points open questions to the guide", () => {
    const html = renderToStaticMarkup(
      createElement(FaqSection, {
        heading: "Standar",
        items: [
          { q: "Provider?", a: "{providers}" },
          { q: "Skor?", a: "{scanners}" },
        ],
        scope: [{ label: "Standar utama", value: "ISO/IEC 27001:2022 Annex A" }],
        help: { title: "Masih ada pertanyaan?", body: "Baca panduan.", label: "Buka panduan", href: "/id/guide" },
        providers: [...AI_PROVIDERS],
        scanners: SCAN_TOOLS.map(String),
      }),
    );
    expect(html).toContain('id="faq"');
    for (const p of AI_PROVIDERS) expect(html).toContain(p);
    for (const t of SCAN_TOOLS) expect(html).toContain(t);
    expect(html).not.toContain("{providers}");
    expect(html).not.toContain("{scanners}");
    expect(html).toContain("ISO/IEC 27001:2022 Annex A");
    expect(html).toContain("Masih ada pertanyaan?");
    expect(html).toMatch(/<a[^>]*href="\/id\/guide"[^>]*>Buka panduan<\/a>/);
  });

  it("ClosingSection is one card: problem line, title, one primary CTA, one anchor and three plain highlights", () => {
    const html = renderToStaticMarkup(
      createElement(ClosingSection, {
        problem: "Siap rilis dengan bukti?",
        title: "Jalankan proyek pertama lewat lima gerbang",
        lede: "Bukti yang bisa ditunjukkan.",
        highlights: ["BYOK", "AES-256-GCM", "ZIP atau GitHub"],
        cta: { href: "/id/register", label: "Mulai proyek gratis" },
        secondaryLabel: "Tinjau lima gerbang",
      }),
    );
    expect(html).toContain('id="mulai"');
    expect(html).toMatch(/<h2[^>]*><span[^>]*text-muted-foreground[^>]*>Siap rilis dengan bukti\?<\/span>/);
    expect(html).toContain('href="/id/register"');
    expect(html).toContain('href="#tahap"');
    expect(html.match(/<li[\s>]/g)).toHaveLength(3);
    for (const s of ['data-visual="release-pass"', "data-status=", "91/100", "<input"]) expect(html, s).not.toContain(s);
  });

  it("projects world axes onto the 30° isometric screen axes", () => {
    const near = (p: readonly [number, number], q: [number, number]) => p.forEach((v, i) => expect(v).toBeCloseTo(q[i]!, 2));
    near(isoPoint(10, 0, 0), [8.66, 5]);
    near(isoPoint(0, 10, 0), [-8.66, 5]);
    near(isoPoint(0, 0, 10), [0, -10]);
  });

  it("builds 26 sub-steps across five gates", () => {
    expect((gates as LoopGate[]).reduce((n, g) => n + g.steps.length, 0)).toBe(26);
  });
});
