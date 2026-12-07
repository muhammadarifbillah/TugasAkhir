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
      className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--fuse-btn-bg)] px-5 text-sm font-semibold text-[var(--fuse-btn-fg)] shadow-[inset_0_1px_0_rgb(240_220_173/0.38)] transition-all hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0C58E]"
    >
      <Download className="size-4" aria-hidden="true" />
      {fmt(label, { count: rows.length })}
    </button>
  );
}
