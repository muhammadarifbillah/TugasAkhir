import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { completionGaps, stageIsComplete } from "@/lib/stages";
import { countHandoverDeliverables } from "@/lib/deliverables";
import { scanIsStale } from "@/lib/project-stats";
import { briefIsUsed, isBriefFirst } from "@/lib/stage-one";

export interface StageGuard {
  projectStageId: string;
  stageCode: string;
  /** Code of the first unfinished predecessor, or null when the stage is unlocked. */
  blockingStage: string | null;
  /** Set when the blocking stage only needs a new scan. */
  reason?: "STALE_SCAN";
  completed: boolean;
  /** Only in Stage 1 of a project with a brief: whether that brief is used. See briefChatError. */
  brief?: "used" | "unused";
}

/**
 * The gate the Studio page applies, in a form the write APIs can use: a stage
 * is unlocked only when every predecessor is complete by the checklist rule
 * (status completed AND no unmet sub-steps), not merely by page navigation.
 */
export async function loadStageGuard(
  projectStageId: string,
  userId: string,
  db: GuardDb = prisma,
): Promise<StageGuard | null> {
  const target = await db.projectStage.findUnique({
    where: { id: projectStageId },
    include: {
      stage: true,
      project: { select: { id: true, userId: true, globalSpec: true } },
    },
  });
  if (!target || target.project.userId !== userId) return null;
  return buildGuard(target, db);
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

/**
 * Re-check under the project row lock: a stage (or the project) completed while a long AI turn or an
 * apply waited gets no spec, code or recommendation write.
 */
export function lockedAfterWait(stageCode: string, stageStatus: string, projectStatus: string): StageWriteError | null {
  if (stageStatus !== "completed" && projectStatus !== "completed") return null;
  return stageWriteError({ projectStageId: "", stageCode, blockingStage: null, completed: true });
}

/**
 * The write check as it is after the project row lock: the transaction-aware guard (an earlier stage
 * reopened, or this stage completed, meanwhile) and the project's own status.
 */
export async function writeErrorUnderLock(
  projectStageId: string,
  userId: string,
  tx: GuardDb,
): Promise<StageWriteError | null> {
  const guardError = stageWriteError(await loadStageGuard(projectStageId, userId, tx));
  if (guardError) return guardError;
  const stage = await tx.projectStage.findUniqueOrThrow({
    where: { id: projectStageId },
    select: { status: true, stage: { select: { code: true } }, project: { select: { status: true } } },
  });
  return lockedAfterWait(stage.stage.code, stage.status, stage.project.status);
}

/** Thrown inside a write transaction so the route can answer the guard's 404/409. */
export class StageLockedError extends Error {
  readonly body: StageWriteError["body"];
  readonly status: StageWriteError["status"];
  constructor(error: StageWriteError) {
    super(error.body.message);
    this.body = error.body;
    this.status = error.status;
  }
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

type GuardDb = Pick<Prisma.TransactionClient, "projectStage" | "deliverable">;

/** First stage before `targetOrderIndex` that is not complete by the checklist rule, read through `db`. */
async function blockingThrough(
  projectId: string,
  targetOrderIndex: number,
  globalSpec: Record<string, unknown> | null,
  db: GuardDb,
): Promise<string | null> {
  const siblings = await db.projectStage.findMany({
    where: { projectId },
    include: { stage: true, recommendations: { select: { id: true } } },
    orderBy: { stage: { orderIndex: "asc" } },
  });
  return blockingStageOf(
    siblings.map((ps) => ({
      code: ps.stage.code,
      orderIndex: ps.stage.orderIndex,
      status: ps.status,
      recommendationCount: ps.recommendations.length,
    })),
    targetOrderIndex,
    globalSpec,
    await countHandoverDeliverables(projectId, db),
  );
}

/**
 * For the auto-save retry: the stage at `orderIndex` and every one before it must still be complete,
 * so code changed after the last scan is never pushed as a finished stage.
 */
export async function loadBlockingThrough(
  projectId: string,
  orderIndex: number,
): Promise<{ stage: string; reason?: "STALE_SCAN" } | null> {
  const project = await prisma.project.findUnique({ where: { id: projectId }, select: { globalSpec: true } });
  const globalSpec = (project?.globalSpec as Record<string, unknown> | null) ?? null;
  const stage = await blockingThrough(projectId, orderIndex + 1, globalSpec, prisma);
  return stage ? { stage, reason: blockReason(stage, globalSpec) } : null;
}

async function buildGuard(target: {
  id: string;
  projectId: string;
  status: string;
  stage: { code: string; orderIndex: number };
  project: { globalSpec: unknown };
}, db: GuardDb): Promise<StageGuard> {
  const globalSpec = target.project.globalSpec as Record<string, unknown> | null;
  const blockingStage = await blockingThrough(target.projectId, target.stage.orderIndex, globalSpec, db);

  return {
    projectStageId: target.id,
    stageCode: target.stage.code,
    blockingStage,
    reason: blockReason(blockingStage, globalSpec),
    completed: target.status === "completed",
    ...(target.stage.code === "analysis" && isBriefFirst(globalSpec?.analysis) ? { brief: briefIsUsed(globalSpec?.analysis) ? "used" : "unused" } : {}),
  };
}
