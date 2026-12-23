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

const bodySchema = z.object({
  projectStageId: z.string().min(1),
  file: z.string().min(1).max(300),
  content: z.string().max(400_000),
});

/**
 * Applies a single fixed file (from a recommendation's suggestedCode or a
 * reviewed fixedArtifacts entry) into the project's generated source code.
 */
export async function POST(request: Request) {
  const csrfError = await validateCsrfRequest(request, "/api/artifacts/apply");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(`apply:${session.user.id}`, 60)) {
    return NextResponse.json({ error: "Too many requests. Slow down." }, { status: 429 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) return raw.response;
  const parsed = bodySchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const pathError = validateArtifactPath(parsed.data.file);
  if (pathError) {
    return NextResponse.json({ error: `Invalid file path: ${pathError}` }, { status: 400 });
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
    const codeArtifacts = (freshSpec.codeArtifacts as Record<string, string> | null) ?? {};
    const merged = { ...codeArtifacts, [parsed.data.file]: parsed.data.content };

    await tx.websiteSnapshot.create({
      data: {
        projectStageId: projectStage.id,
        version: fresh.currentVersion,
        codeArtifacts: merged,
        diffSummary: `Applied fix to ${parsed.data.file}`,
      },
    });
    await tx.project.update({
      where: { id: projectStage.projectId },
      data: {
        globalSpec: { ...freshSpec, codeArtifacts: merged } as unknown as Prisma.InputJsonValue,
        updatedAt: new Date(),
      },
    });
    // The file really changed on disk (in the generated tree), so any
    // requirement mapped to it is now implemented rather than "recommended".
    await tx.requirementLink.updateMany({
      where: { filePath: parsed.data.file, requirement: { projectId: projectStage.projectId } },
      data: { status: "implemented" },
    });
    return { locked: null };
  });
  if (outcome.locked) return NextResponse.json(outcome.locked.body, { status: outcome.locked.status });

  await writeAudit(session.user.id, "UPDATE_PROJECT", {
    projectId: projectStage.projectId,
    appliedFile: parsed.data.file,
  }, requestIp(request));

  return NextResponse.json({ ok: true, file: parsed.data.file });
}
