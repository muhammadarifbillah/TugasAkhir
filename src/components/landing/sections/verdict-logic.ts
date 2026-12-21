export type VerdictStatus = "pass" | "fail" | "locked";

/** Gates 1-3 pass, gate 4 carries a critical finding (fails), gate 5 is locked behind it. */
export function statusOf(index: number): VerdictStatus {
  if (index <= 2) return "pass";
  return index === 3 ? "fail" : "locked";
}

/** Roving tabindex movement for the five gate tabs. */
export function nextTab(current: number, key: string, total: number): number {
  if (total <= 0) return 0;
  if (key === "ArrowRight" || key === "ArrowDown") return (current + 1) % total;
  if (key === "ArrowLeft" || key === "ArrowUp") return (current - 1 + total) % total;
  if (key === "Home") return 0;
  if (key === "End") return total - 1;
  return current;
}
