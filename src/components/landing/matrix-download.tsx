"use client";

import { Download } from "lucide-react";
import { fmt } from "@/lib/format";
import { buildMatrixCsv, type MatrixRow } from "@/lib/matrix-csv";

/** The one deliverable a visitor can really take home: the NIST/ISO traceability matrix as CSV. */
export function MatrixDownload({ rows, label }: { rows: MatrixRow[]; label: string }) {
  const download = () => {
    const blob = new Blob(["\uFEFF" + buildMatrixCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fuse-matriks-nist-iso.csv";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <button
      type="button"
      onClick={download}
      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border/45 bg-fuse-action px-5 py-2.5 text-sm font-semibold text-fuse-action-fg shadow-[var(--fuse-shadow-soft)] transition-all hover:bg-[var(--primary-hover)] active:translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Download className="size-4 shrink-0" aria-hidden="true" />
      <span>{fmt(label, { count: rows.length })}</span>
    </button>
  );
}
