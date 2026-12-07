export interface ProjectStageRow {
  code: string;
  orderIndex: number;
  status: string;
  gaps: readonly string[];
}

export interface OverviewRow {
  code: string;
  orderIndex: number;
  status: string;
  complete: boolean;
  locked: boolean;
  gapCount: number;
}

/** Sama dengan aturan halaman tahap: selesai = status completed tanpa celah sub-langkah. */
export function overviewRows(rows: readonly ProjectStageRow[]): OverviewRow[] {
  const ordered = [...rows].sort((a, b) => a.orderIndex - b.orderIndex);
  const completeOf = (row: ProjectStageRow) => row.status === "completed" && row.gaps.length === 0;
  return ordered.map((row, index) => {
    const complete = completeOf(row);
    // Tahap berstatus completed tetap dapat dibuka walau celahnya tersisa:
    // riwayat kerja tidak boleh dikunci, sama seperti stepper studio.
    const locked =
      row.status !== "completed" &&
      ordered.slice(0, index).some((prev) => !completeOf(prev));
    return {
      code: row.code,
      orderIndex: row.orderIndex,
      status: row.status,
      complete,
      locked,
      gapCount: row.gaps.length,
    };
  });
}

export function activeStageCode(rows: readonly ProjectStageRow[]): string | null {
  const ordered = overviewRows(rows);
  if (ordered.length === 0) return null;
  return (ordered.find((row) => !row.complete) ?? ordered[ordered.length - 1]).code;
}
