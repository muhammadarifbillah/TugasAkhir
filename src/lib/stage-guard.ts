import { prisma } from "@/lib/prisma";
import { completionGaps, stageIsComplete } from "@/lib/stages";
import { countHandoverDeliverables } from "@/lib/deliverables";
import { scanIsStale } from "@/lib/project-stats";

export interface StageGuard {
  projectStageId: string;
  stageCode: string;
  /** Code of the first unfinished predecessor, or null when the stage is unlocked. */
  blockingStage: string | null;
  /** Set when the blocking stage only needs a new scan. */
  reason?: "STALE_SCAN";
  completed: boolean;
}

/**
 * The gate the Studio page applies, in a form the write APIs can use: a stage
 * is unlocked only when every predecessor is complete by the checklist rule
 * (status completed AND no unmet sub-steps), not merely by page navigation.
 */
export async function loadStageGuard(
  projectStageId: string,
  userId: string,
): Promise<StageGuard | null> {
  const target = await prisma.projectStage.findUnique({
    where: { id: projectStageId },
    include: {
      stage: true,
      project: { select: { id: true, userId: true, globalSpec: true } },
    },
  });
  if (!target || target.project.userId !== userId) return null;
  return buildGuard(target);
}

/** Same guard, addressed by stage code for routes that only know the project. */
export async function loadStageGuardByCode(
  projectId: string,
  stageCode: string,
  userId: string,
): Promise<StageGuard | null> {
  const target = await prisma.projectStage.findFirst({
    where: { projectId, stage: { code: stageCode } },
    select: { id: true },
  });
  return target ? loadStageGuard(target.id, userId) : null;
}

export interface StageWriteError {
  status: 404 | 409;
  body: {
    error: "NOT_FOUND" | "STAGE_LOCKED" | "STAGE_BLOCKED";
    stage?: string;
    reason?: "STALE_SCAN";
    message: string;
  };
}

/** Turns a guard into the shared 404/409 response, or null when writes are allowed. */
export function stageWriteError(guard: StageGuard | null): StageWriteError | null {
  if (!guard) return { status: 404, body: { error: "NOT_FOUND", message: "Not found" } };
  if (guard.blockingStage) {
    return {
      status: 409,
      body: {
        error: "STAGE_BLOCKED",
        stage: guard.blockingStage,
        ...(guard.reason ? { reason: guard.reason } : {}),
        message: guard.reason === "STALE_SCAN" ? "The code changed after the last scan. Scan again first." : "Complete the previous stage first.",
      },
    };
  }
  if (guard.completed) {
    return {
      status: 409,
      body: {
        error: "STAGE_LOCKED",
        stage: guard.stageCode,
        message: "This stage is completed. Go back to this stage to change it.",
      },
    };
  }
  return null;
}

export interface GuardSibling {
  code: string;
  orderIndex: number;
  status: string;
  recommendationCount: number;
}

/** First earlier stage that is not complete by the checklist rule, or null. */
export function blockingStageOf(
  siblings: readonly GuardSibling[],
  targetOrderIndex: number,
  globalSpec: Record<string, unknown> | null,
  deliverableCount: number,
): string | null {
  for (const ps of [...siblings].sort((a, b) => a.orderIndex - b.orderIndex)) {
    if (ps.orderIndex >= targetOrderIndex) break;
    const gaps = completionGaps(ps.code, globalSpec, { recommendationCount: ps.recommendationCount, deliverableCount });
    if (!stageIsComplete(ps.status, gaps)) return ps.code;
  }
  return null;
}

/** Why Testing blocks: its last scan saw other code, so the fix is a new scan. */
export function blockReason(blockingStage: string | null, globalSpec: unknown): "STALE_SCAN" | undefined {
  return blockingStage === "testing" && scanIsStale(globalSpec) ? "STALE_SCAN" : undefined;
}

/**
 * The scan only refreshes testing.scan, scanScore and findings, never code, so it may also run on a
 * completed (or finished) Testing stage; a blocked predecessor still stops it.
 */
export function scanGuard(guard: StageGuard | null): StageGuard | null {
  return guard && { ...guard, completed: false };
}

async function buildGuard(target: {
  id: string;
  projectId: string;
  status: string;
  stage: { code: string; orderIndex: number };
  project: { globalSpec: unknown };
}): Promise<StageGuard> {
  const siblings = await prisma.projectStage.findMany({
    where: { projectId: target.projectId },
    include: { stage: true, recommendations: { select: { id: true } } },
    orderBy: { stage: { orderIndex: "asc" } },
  });

  const globalSpec = target.project.globalSpec as Record<string, unknown> | null;
  const deliverableCount = await countHandoverDeliverables(target.projectId);
  const blockingStage = blockingStageOf(
    siblings.map((ps) => ({
      code: ps.stage.code,
      orderIndex: ps.stage.orderIndex,
      status: ps.status,
      recommendationCount: ps.recommendations.length,
    })),
    target.stage.orderIndex,
    globalSpec,
    deliverableCount,
  );

  return {
    projectStageId: target.id,
    stageCode: target.stage.code,
    blockingStage,
    reason: blockReason(blockingStage, globalSpec),
    completed: target.status === "completed",
  };
}
