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
