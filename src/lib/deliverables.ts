import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * A deliverable counts for the Handover "export" step only when made since the
 * Handover stage first started, so a ZIP downloaded during Development does not.
 */
export function countsForHandover(createdAt: Date, handoverStartedAt: Date | null): boolean {
  return handoverStartedAt !== null && createdAt >= handoverStartedAt;
}

/** A ZIP download is recorded once, plus once more for Handover when the last one predates it. */
export function shouldRecordZip(lastZipAt: Date | null, handoverStartedAt: Date | null): boolean {
  if (!lastZipAt) return true;
  return handoverStartedAt !== null && !countsForHandover(lastZipAt, handoverStartedAt);
}

type Db = Pick<Prisma.TransactionClient, "projectStage" | "deliverable">;

export async function handoverStartedAt(projectId: string, db: Db = prisma): Promise<Date | null> {
  const handover = await db.projectStage.findFirst({
    where: { projectId, stage: { code: "handover" } },
    select: { startedAt: true },
  });
  return handover?.startedAt ?? null;
}

/** Number of deliverables that count for the Handover "export" step. `db` lets a transaction count with its own client. */
export async function countHandoverDeliverables(projectId: string, db: Db = prisma): Promise<number> {
  const startedAt = await handoverStartedAt(projectId, db);
  if (!startedAt) return 0;
  return db.deliverable.count({
    where: { projectId, createdAt: { gte: startedAt } },
  });
}
