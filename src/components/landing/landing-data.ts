import type { MatrixRow } from "@/lib/matrix-csv";
import { AI_PROVIDERS, gateFacts, type GateFact } from "@/lib/landing-facts";
import { BOOKS, SCAN_TOOLS, SCAN_WEIGHTS, type BookDef, type Severity } from "./lorong/facts";

export const PREVIEW_FILES = [
  { src: "/landing/studio-workspace-chat.jpg", darkSrc: "/landing/studio-workspace-chat-dark.jpg", width: 1440, height: 842 },
  { src: "/landing/security-scan-panel.jpg", darkSrc: "/landing/security-scan-panel-dark.jpg", width: 320, height: 700 },
  { src: "/landing/compliance-mapping-panel.jpg", darkSrc: "/landing/compliance-mapping-panel-dark.jpg", width: 320, height: 700 },
] as const;

export interface ComparisonRow {
  aspect: string;
  without: string;
  with: string;
}

/** The score rule written from the scanner's own weights, e.g. "100 − (20×kritis + …)". */
export function scoreFormula(labels: Record<Severity, string>): string {
  const order: Severity[] = ["critical", "high", "medium", "low"];
  return `100 − (${order.map((s) => `${SCAN_WEIGHTS[s]}×${labels[s]}`).join(" + ")})`;
}

/** Fills {scanners} and {formula} in the comparison copy from live values. */
export function fillComparison(rows: readonly ComparisonRow[], values: { scanners: string; formula: string }): ComparisonRow[] {
  const fill = (t: string) => t.replace("{scanners}", values.scanners).replace("{formula}", values.formula);
  return rows.map((r) => ({ aspect: r.aspect, without: fill(r.without), with: fill(r.with) }));
}

const SCANNER_LABELS: Record<(typeof SCAN_TOOLS)[number], string> = {
  semgrep: "Semgrep",
  trivy: "Trivy",
  "npm-audit": "npm-audit",
  "pip-audit": "pip-audit",
};

/** Display names for every scanner, keyed off SCAN_TOOLS so a new tool cannot be forgotten. */
export const SCANNER_NAMES = SCAN_TOOLS.map((tool) => SCANNER_LABELS[tool]);

export interface GateStepCopy {
  title: string;
  why: string;
  artifact: string;
}

export interface LoopGateStep {
  label: string;
  nist: readonly string[];
  iso: readonly string[];
}

export interface LoopGate {
  code: string;
  title: string;
  why: string;
  artifact: string;
  nist: readonly string[];
  iso: readonly string[];
  steps: readonly LoopGateStep[];
}

export function buildLoopGates(
  facts: readonly GateFact[],
  mapping: readonly { nist: string; iso: readonly string[] }[],
  steps: readonly GateStepCopy[],
  stepLabel: (code: string, id: string) => string,
): LoopGate[] {
  return facts.map((g, i) => ({
    code: g.code,
    title: steps[i].title,
    why: steps[i].why,
    artifact: steps[i].artifact,
    nist: [mapping[i].nist],
    iso: [...mapping[i].iso],
    steps: g.steps.map((s) => ({ label: stepLabel(g.code, s.id), nist: s.nist, iso: s.iso })),
  }));
}

export function buildMatrix(gates: readonly LoopGate[]): MatrixRow[] {
  return gates.flatMap((g) =>
    g.steps.map((s) => ({ gate: g.title, subStep: s.label, nist: [...s.nist], iso: [...s.iso] })),
  );
}

export interface Deliverable {
  id: BookDef["id"];
  file: string;
  kind: string;
  title: string;
  summary?: string;
  chapters: BookDef["chapters"];
  notes: BookDef["notes"];
}

export function buildDeliverables(
  books: readonly BookDef[],
  titles: readonly string[],
  summaries?: Partial<Record<BookDef["id"], string>>,
): Deliverable[] {
  return books.map((b, i) => ({
    id: b.id,
    file: b.file,
    kind: b.kind,
    title: titles[i],
    summary: summaries?.[b.id],
    chapters: b.chapters,
    notes: b.notes,
  }));
}

export function buildVaultItems(titles: readonly string[]) {
  return BOOKS.map((b, i) => ({
    indexLabel: String(i + 1).padStart(2, "0"),
    kind: b.kind,
    title: titles[i],
    file: b.file,
  }));
}

export interface KeyFact {
  value: number;
  label: string;
}

/** Counts taken from the code itself, so the facts band cannot drift from the product. */
export function buildKeyFacts(labels: { iso: string; outputs: string; scanners: string; providers: string }): KeyFact[] {
  return [
    { value: new Set(gateFacts().flatMap((g) => g.iso)).size, label: labels.iso },
    { value: BOOKS.length, label: labels.outputs },
    { value: SCANNER_NAMES.length, label: labels.scanners },
    { value: AI_PROVIDERS.length, label: labels.providers },
  ];
}

export interface StudioShot {
  src: string;
  darkSrc: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
  detail?: string;
  highlights?: readonly string[];
}

export function buildPreviewShots(
  shots: readonly { alt: string; caption: string; detail?: string; highlights?: readonly string[] }[],
): StudioShot[] {
  return PREVIEW_FILES.map((file, i) => ({
    ...file,
    alt: shots[i]?.alt ?? file.src,
    caption: shots[i]?.caption ?? "",
    detail: shots[i]?.detail,
    highlights: shots[i]?.highlights,
  }));
}
