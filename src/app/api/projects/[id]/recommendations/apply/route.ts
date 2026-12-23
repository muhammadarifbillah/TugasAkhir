import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { validateArtifactPath } from "@/lib/artifact-paths";
import { loadStageGuard, lockedAfterWait, stageWriteError } from "@/lib/stage-guard";

const bodySchema = z
  .object({
    projectStageId: z.string().min(1),
    items: z
      .array(
        z.object({
          recommendationId: z.string().min(1),
          file: z.string().min(1).max(300),
          content: z.string().max(400_000),
        }),
      )
      .min(1)
      .max(200),
  })
  .refine(
    (v) =>
      new Set(v.items.map((i) => i.recommendationId)).size === v.items.length &&
      v.items.reduce((sum, i) => sum + i.content.length, 0) <= 4_000_000,
    { message: "Invalid batch" },
  );

/**
 * Applies many recommendation fixes at once: writes every patch, then marks
 * those recommendations applied and stores the patch on them. "Fix all" uses
 * this so a stage with more recommendations than the per-route rate limit does
 * not fail halfway with a dozen 429s.
 */
export async function POST(request: Request) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]/recommendations/apply");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(`apply-batch:${session.user.id}`, 20)) {
    return NextResponse.json({ error: "Too many requests. Slow down." }, { status: 429 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) return raw.response;
  const parsed = bodySchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  for (const item of parsed.data.items) {
    const pathError = validateArtifactPath(item.file);
    if (pathError) {
      return NextResponse.json({ error: `Invalid file path: ${pathError}` }, { status: 400 });
    }
  }

  const guard = await loadStageGuard(parsed.data.projectStageId, session.user.id);
  const stageError = stageWriteError(guard);
  if (stageError) return NextResponse.json(stageError.body, { status: stageError.status });

  const projectStage = await prisma.projectStage.findUnique({
    where: { id: parsed.data.projectStageId },
    include: { project: true, stage: true },
  });
  if (!projectStage || projectStage.project.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const items = parsed.data.items;
  const recommendationIds = items.map((i) => i.recommendationId);
  const owned = await prisma.aiRecommendation.findMany({
    where: { id: { in: recommendationIds }, projectStageId: projectStage.id },
    select: { id: true },
  });
  if (owned.length !== recommendationIds.length) {
    return NextResponse.json({ error: "Unknown recommendation" }, { status: 400 });
  }

  const files = [...new Set(items.map((i) => i.file))];

  // Lock the project row and merge into the spec as it is now, so a concurrent write is not undone.
  const outcome = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${projectStage.projectId} FOR UPDATE`;
    const fresh = await tx.project.findUniqueOrThrow({
      where: { id: projectStage.projectId },
      select: { globalSpec: true, currentVersion: true, status: true },
    });
    const stageNow = await tx.projectStage.findUniqueOrThrow({ where: { id: projectStage.id }, select: { status: true } });
    const locked = lockedAfterWait(projectStage.stage.code, stageNow.status, fresh.status);
    if (locked) return { locked };
    const freshSpec = (fresh.globalSpec as Record<string, unknown> | null) ?? {};
    const merged = { ...((freshSpec.codeArtifacts as Record<string, string> | null) ?? {}) };
    for (const item of items) merged[item.file] = item.content;

    await tx.websiteSnapshot.create({
      data: {
        projectStageId: projectStage.id,
        version: fresh.currentVersion,
        codeArtifacts: merged,
        diffSummary: `Applied ${items.length} recommendation fixes`,
      },
    });
    await tx.project.update({
      where: { id: projectStage.projectId },
      data: {
        globalSpec: { ...freshSpec, codeArtifacts: merged } as unknown as Prisma.InputJsonValue,
        updatedAt: new Date(),
      },
    });
    await tx.requirementLink.updateMany({
      where: { filePath: { in: files }, requirement: { projectId: projectStage.projectId } },
      data: { status: "implemented" },
    });
    for (const item of items) {
      await tx.aiRecommendation.update({
        where: { id: item.recommendationId },
        data: { isApplied: true, suggestedCode: item.content, filePath: item.file },
      });
    }
    return { locked: null };
  });
  if (outcome.locked) return NextResponse.json(outcome.locked.body, { status: outcome.locked.status });

  await writeAudit(
    session.user.id,
    "UPDATE_PROJECT",
    {
      projectId: projectStage.projectId,
      appliedFiles: files,
      appliedRecommendations: items.length,
    },
    requestIp(request),
  );

  return NextResponse.json({ ok: true, applied: recommendationIds });
}
