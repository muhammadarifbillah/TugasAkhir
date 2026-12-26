import { prisma } from "@/lib/prisma";
import { droppedRequirementIds, requirementIdFor, storedRequirementItems, type RequirementItem, type RequirementRows } from "@/lib/requirement-id";
import type { Prisma } from "@/generated/prisma/client";

export { requirementIdFor } from "@/lib/requirement-id";

/** What the database knows about a project's requirement ids. */
export async function loadRequirementRows(tx: Prisma.TransactionClient, projectId: string): Promise<RequirementRows> {
  const rows = await tx.securityRequirement.findMany({ where: { projectId }, orderBy: { reqId: "asc" }, select: { reqId: true, text: true } });
  const recommendations = await tx.aiRecommendation.findMany({
    where: { projectStage: { projectId }, requirementIds: { isEmpty: false } },
    select: { requirementIds: true },
  });
  return { rows, mentioned: recommendations.flatMap((r) => r.requirementIds) };
}

/** Syncs requirement rows to the items of a rebuilt brief list; rows that left the list stay only with links. */
export async function syncProjectRequirements(
  tx: Prisma.TransactionClient,
  projectId: string,
  items: readonly RequirementItem[],
): Promise<void> {
  const existing = await tx.securityRequirement.findMany({
    where: { projectId },
    select: { reqId: true },
  });
  for (const { id: reqId, text } of items) {
    await tx.securityRequirement.upsert({
      where: { projectId_reqId: { projectId, reqId } },
      update: { text },
      create: { projectId, reqId, text },
    });
  }
  const dropped = droppedRequirementIds(existing.map((r) => r.reqId), items.map((it) => it.id));
  if (dropped.length > 0) {
    await tx.securityRequirement.deleteMany({
      where: { projectId, reqId: { in: dropped }, links: { none: {} } },
    });
  }
}

/**
 * Backfills SecurityRequirement rows from the security requirements already
 * stored in `globalSpec.analysis.securityRequirements`. Projects created before
 * the traceability feature have those strings but no requirement rows, so their
 * matrix would otherwise stay empty. Idempotent (upserts by projectId + reqId).
 * A brief-based project keeps the ids stored with its items; others are numbered by position.
 */
export async function backfillProjectRequirements(projectId: string): Promise<number> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { globalSpec: true },
  });
  if (!project) return 0;

  const globalSpec = (project.globalSpec as Record<string, unknown> | null) ?? {};
  const analysis = (globalSpec.analysis as Record<string, unknown> | null) ?? {};
  const texts = Array.isArray(analysis.securityRequirements)
    ? (analysis.securityRequirements as unknown[]).filter((t): t is string => typeof t === "string" && t.trim().length > 0)
    : [];
  const stored = typeof analysis.source === "string" ? storedRequirementItems(analysis) : [];
  const items = stored.length > 0 ? stored : texts.map((text, i) => ({ id: requirementIdFor(i), text }));

  let created = 0;
  for (const { id: reqId, text } of items) {
    const existing = await prisma.securityRequirement.findUnique({
      where: { projectId_reqId: { projectId, reqId } },
      select: { id: true, text: true },
    });
    if (existing) {
      if (existing.text !== text) {
        await prisma.securityRequirement.update({ where: { id: existing.id }, data: { text } });
      }
      continue;
    }
    await prisma.securityRequirement.create({ data: { projectId, reqId, text } });
    created++;
  }
  return created;
}
