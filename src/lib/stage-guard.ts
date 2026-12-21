import { prisma } from "@/lib/prisma";
import { completionGaps, stageIsComplete } from "@/lib/stages";
import { countHandoverDeliverables } from "@/lib/deliverables";

export interface StageGuard {
  projectStageId: string;
  stageCode: string;
  /** Code of the first unfinished predecessor, or null when the stage is unlocked. */
  blockingStage: string | null;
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
        message: "Complete the previous stage first.",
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

  let blockingStage: string | null = null;
  for (const ps of siblings) {
    if (ps.stage.orderIndex >= target.stage.orderIndex) break;
    const gaps = completionGaps(ps.stage.code, globalSpec, {
      recommendationCount: ps.recommendations.length,
      deliverableCount,
    });
    if (!stageIsComplete(ps.status, gaps)) {
      blockingStage = ps.stage.code;
      break;
    }
  }

  return {
    projectStageId: target.id,
    stageCode: target.stage.code,
    blockingStage,
    completed: target.status === "completed",
  };
}
