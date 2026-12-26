import { prisma } from "@/lib/prisma";
import { requirementIdFor, surplusRequirementIds } from "@/lib/requirement-id";
import type { Prisma } from "@/generated/prisma/client";

export { requirementIdFor } from "@/lib/requirement-id";

/** Syncs requirement rows to a rebuilt brief list; linked surplus rows are kept. */
export async function syncProjectRequirements(
  tx: Prisma.TransactionClient,
  projectId: string,
  texts: string[],
): Promise<void> {
  const existing = await tx.securityRequirement.findMany({
    where: { projectId },
    select: { reqId: true },
  });
  for (let i = 0; i < texts.length; i++) {
    const reqId = requirementIdFor(i);
    await tx.securityRequirement.upsert({
      where: { projectId_reqId: { projectId, reqId } },
      update: { text: texts[i] },
      create: { projectId, reqId, text: texts[i] },
    });
  }
  const surplus = surplusRequirementIds(existing.map((r) => r.reqId), texts.length);
  if (surplus.length > 0) {
    await tx.securityRequirement.deleteMany({
      where: { projectId, reqId: { in: surplus }, links: { none: {} } },
    });
  }
}

/**
 * Backfills SecurityRequirement rows from the security requirements already
 * stored in `globalSpec.analysis.securityRequirements`. Projects created before
 * the traceability feature have those strings but no requirement rows, so their
 * matrix would otherwise stay empty. Idempotent (upserts by projectId + reqId).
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
  if (texts.length === 0) return 0;

  let created = 0;
  for (let i = 0; i < texts.length; i++) {
    const reqId = requirementIdFor(i);
    const existing = await prisma.securityRequirement.findUnique({
      where: { projectId_reqId: { projectId, reqId } },
      select: { id: true, text: true },
    });
    if (existing) {
      if (existing.text !== texts[i]) {
        await prisma.securityRequirement.update({ where: { id: existing.id }, data: { text: texts[i] } });
      }
      continue;
    }
    await prisma.securityRequirement.create({ data: { projectId, reqId, text: texts[i] } });
    created++;
  }
  return created;
}
