import { type FinishedGaps, type StageRow, reopenPlan } from "@/lib/reopen";

export type FinishedAction =
  | { kind: "none" }
  | { kind: "reopen"; problemStage: string }
  | { kind: "goTo"; stage: string }
  | { kind: "rescan" };

/** What a finished project with problems offers on one stage, by the server's own rule (reopenPlan). */
export function finishedAction(projectStatus: string, stages: StageRow[], stageCode: string, gaps: FinishedGaps | null): FinishedAction {
  if (projectStatus !== "completed" || !gaps) return { kind: "none" };
  const plan = reopenPlan(projectStatus, stages, stageCode, gaps);
  if (plan.ok) return plan.noop || !gaps.earliest ? { kind: "none" } : { kind: "reopen", problemStage: gaps.earliest };
  if (plan.error === "EARLIER_STAGE_HAS_GAPS" && plan.stage) return { kind: "goTo", stage: plan.stage };
  if (plan.error === "RESCAN_FIRST") return { kind: "rescan" };
  return { kind: "none" };
}
