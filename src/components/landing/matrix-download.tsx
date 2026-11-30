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
      className="inline-flex h-11 items-center gap-2 rounded-full bg-[#a50018] px-5 text-sm font-semibold text-[#f3f5f8] transition-colors hover:bg-[#586a79] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9aa9b8]"
    >
      <Download className="size-4" aria-hidden="true" />
      {fmt(label, { count: rows.length })}
    </button>
  );
}
