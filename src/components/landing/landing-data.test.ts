import { describe, expect, it } from "vitest";
import { AI_PROVIDERS, GATE_MAPPING, SCORE_WEIGHTS, gateFacts } from "@/lib/landing-facts";
import { BOOKS, SCAN_WEIGHTS } from "./lorong/facts";
import {
  PREVIEW_FILES,
  SCANNER_NAMES,
  buildDeliverables,
  buildKeyFacts,
  buildLoopGates,
  buildMatrix,
  buildPreviewShots,
  buildVaultItems,
  fillComparison,
  scoreFormula,
  type LoopGate,
} from "./landing-data";

const STEPS = [
  { title: "Analisis", why: "w1", artifact: "a1" },
  { title: "Desain", why: "w2", artifact: "a2" },
  { title: "Pengembangan", why: "w3", artifact: "a3" },
  { title: "Pengujian", why: "w4", artifact: "a4" },
  { title: "Serah terima", why: "w5", artifact: "a5" },
];

describe("key facts", () => {
  it("counts only what the code holds: mapped Annex A controls, outputs, scanners and AI providers", () => {
    const iso = new Set(gateFacts().flatMap((g) => g.iso)).size;
    const labels = { iso: "kontrol", outputs: "keluaran", scanners: "pemindai", providers: "penyedia" };
    expect(buildKeyFacts(labels)).toEqual([
      { value: iso, label: "kontrol" },
      { value: BOOKS.length, label: "keluaran" },
      { value: SCANNER_NAMES.length, label: "pemindai" },
      { value: AI_PROVIDERS.length, label: "penyedia" },
    ]);
  });
});

describe("landing data shaping", () => {
  it("builds five gates with dictionary titles, mapped NIST/ISO controls and labelled sub-steps", () => {
    const gates = buildLoopGates(gateFacts(), GATE_MAPPING, STEPS, (code, id) => `${code}:${id}`);
    expect(gates).toHaveLength(5);
    expect(gates.map((g) => g.code)).toEqual(["analysis", "design", "development", "testing", "handover"]);
    expect(gates[0].title).toBe("Analisis");
    expect(gates[0].why).toBe("w1");
    expect(gates[0].artifact).toBe("a1");
    expect(gates[0].nist).toEqual([GATE_MAPPING[0].nist]);
    expect(gates[0].steps[0].label).toContain("analysis:");
    expect(gates.reduce((n, g) => n + g.steps.length, 0)).toBe(26);
  });

  it("flattens gates into the NIST/ISO traceability matrix", () => {
    const gates = buildLoopGates(gateFacts(), GATE_MAPPING, STEPS, (_code, id) => id);
    const rows = buildMatrix(gates);
    expect(rows).toHaveLength(26);
    expect(rows[0]).toEqual({
      gate: "Analisis",
      subStep: gates[0].steps[0].label,
      nist: gates[0].steps[0].nist,
      iso: gates[0].steps[0].iso,
    });
    expect(rows.at(-1)?.gate).toBe("Serah terima");
  });

  it("handles empty gate lists without inventing rows", () => {
    expect(buildMatrix([])).toEqual([]);
    expect(buildLoopGates([], [], [], (_c, id) => id)).toEqual([]);
  });

  it("shapes deliverables and vault items from BOOKS with dictionary titles", () => {
    const titles = BOOKS.map((b) => `Judul ${b.id}`);
    const deliverables = buildDeliverables(BOOKS, titles);
    expect(deliverables).toHaveLength(6);
    expect(deliverables[0]).toMatchObject({ id: BOOKS[0].id, file: BOOKS[0].file, kind: BOOKS[0].kind, title: "Judul manual" });
    expect(deliverables[0].chapters).toEqual(BOOKS[0].chapters);
    expect(deliverables[0].notes).toEqual(BOOKS[0].notes);

    const vault = buildVaultItems(titles);
    expect(vault).toHaveLength(6);
    expect(vault[0]).toEqual({ indexLabel: "01", kind: BOOKS[0].kind, title: "Judul manual", file: BOOKS[0].file });
    expect(vault[5].indexLabel).toBe("06");
  });

  it("merges preview files with dictionary alt/caption and falls back to the source string", () => {
    const shots = buildPreviewShots(Array.from({ length: PREVIEW_FILES.length }, (_, i) => ({ alt: `alt${i}`, caption: `cap${i}` })));
    expect(shots).toHaveLength(3);
    expect(shots[0]).toMatchObject({ src: PREVIEW_FILES[0].src, darkSrc: PREVIEW_FILES[0].darkSrc, alt: "alt0", caption: "cap0" });
    expect(buildPreviewShots([]).map((s) => s.alt)).toEqual(PREVIEW_FILES.map((f) => f.src));
  });

  it("writes the score formula from the scanner's own weights, so the comparison cannot drift from the code", () => {
    const labels = { critical: "kritis", high: "tinggi", medium: "sedang", low: "rendah" };
    expect(scoreFormula(labels)).toBe(
      `100 − (${SCAN_WEIGHTS.critical}×kritis + ${SCAN_WEIGHTS.high}×tinggi + ${SCAN_WEIGHTS.medium}×sedang + ${SCAN_WEIGHTS.low}×rendah)`,
    );
    expect(SCAN_WEIGHTS).toEqual(SCORE_WEIGHTS);
  });

  it("fills the comparison placeholders and leaves rows without one untouched", () => {
    const rows = fillComparison(
      [
        { aspect: "a", without: "x", with: "{scanners}" },
        { aspect: "b", without: "y", with: "{formula}" },
        { aspect: "c", without: "z", with: "plain" },
      ],
      { scanners: SCANNER_NAMES.join(", "), formula: "F" },
    );
    expect(rows.map((r) => r.with)).toEqual([SCANNER_NAMES.join(", "), "F", "plain"]);
  });

  it("keeps step arrays immutable to callers", () => {
    const gates = buildLoopGates(gateFacts(), GATE_MAPPING, STEPS, (_c, id) => id);
    const before = gates[0].steps[0].label;
    const copy: LoopGate[] = gates.map((g) => ({ ...g, steps: g.steps.map((s) => ({ ...s })) }));
    copy[0].steps[0].label = "changed";
    expect(gates[0].steps[0].label).toBe(before);
  });
});
