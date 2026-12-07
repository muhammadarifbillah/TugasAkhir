import { prisma } from "@/lib/prisma";

/**
 * Number of deliverables produced since the Handover stage started. The
 * Handover "export" step must not be satisfied by a ZIP downloaded earlier,
 * during Development.
 */
export async function countHandoverDeliverables(projectId: string): Promise<number> {
  const handover = await prisma.projectStage.findFirst({
    where: { projectId, stage: { code: "handover" } },
    select: { startedAt: true },
  });
  if (!handover?.startedAt) return 0;
  return prisma.deliverable.count({
    where: { projectId, createdAt: { gte: handover.startedAt } },
  });
}
