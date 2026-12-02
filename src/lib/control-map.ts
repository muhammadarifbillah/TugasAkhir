import type { TraceRow } from "@/lib/docs";

export interface ControlTask {
  taskCode: string;
  title: string;
}

export interface ControlCoverage {
  total: number;
  implemented: number;
  partial: number;
  gap: number;
  issue: number;
}

export interface ControlRow {
  code: string;
  tasks: ControlTask[];
  coverage: ControlCoverage;
}

export type ControlReadiness = "ready" | "partial" | "empty";

/**
 * A control is ready only when it has at least one mapped requirement and every
 * requirement is implemented with no gap, issue, or partial coverage.
 */
export function controlReadiness(c: ControlCoverage): ControlReadiness {
  if (c.total === 0) return "empty";
  if (c.gap === 0 && c.issue === 0 && c.partial === 0) return "ready";
  return "partial";
}

/** Orders codes by their numeric segments so A.5.2 comes before A.5.15. */
export function controlCodeOrder(a: string, b: string): number {
  const left = a.split(/(\d+)/);
  const right = b.split(/(\d+)/);
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    const leftNum = /^\d+$/.test(left[i]);
    const rightNum = /^\d+$/.test(right[i]);
    if (leftNum && rightNum) {
      const diff = Number(left[i]) - Number(right[i]);
      if (diff !== 0) return diff;
    } else if (left[i] !== right[i]) {
      return left[i].localeCompare(right[i]);
    }
  }
  return left.length - right.length;
}

/**
 * Groups NIST tasks by the Annex A controls they map to and counts how many of
 * the project's traceability rows each control covers. Controls only come from
 * the seeded tasks, so requirements mapped outside the seed are ignored.
 */
export function buildControlMap(
  tasks: readonly { taskCode: string; title: string; iso27001Mapping: unknown }[],
  requirements: readonly TraceRow[],
): ControlRow[] {
  const byCode = new Map<string, { tasks: Map<string, ControlTask>; coverage: ControlCoverage }>();

  for (const task of tasks) {
    const mapping = Array.isArray(task.iso27001Mapping) ? task.iso27001Mapping : [];
    const codes = new Set(mapping.filter((v): v is string => typeof v === "string"));
    for (const code of codes) {
      let row = byCode.get(code);
      if (!row) {
        row = {
          tasks: new Map(),
          coverage: { total: 0, implemented: 0, partial: 0, gap: 0, issue: 0 },
        };
        byCode.set(code, row);
      }
      row.tasks.set(task.taskCode, { taskCode: task.taskCode, title: task.title });
    }
  }

  for (const [code, row] of byCode) {
    for (const requirement of requirements) {
      if (!requirement.iso.includes(code)) continue;
      row.coverage.total += 1;
      if (requirement.status === "Implemented") row.coverage.implemented += 1;
      else if (requirement.status === "Partial") row.coverage.partial += 1;
      else if (requirement.status === "Gap") row.coverage.gap += 1;
      else row.coverage.issue += 1;
    }
  }

  return [...byCode.entries()]
    .sort(([a], [b]) => controlCodeOrder(a, b))
    .map(([code, row]) => ({
      code,
      tasks: [...row.tasks.values()].sort((a, b) => controlCodeOrder(a.taskCode, b.taskCode)),
      coverage: row.coverage,
    }));
}
