import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import { loadStageGuardByCode, StageLockedError, stageWriteError } from "@/lib/stage-guard";
import { runStageTurn } from "@/lib/ai/engine";
import { classifyProviderError, logAiError } from "@/lib/ai/errors";
import { analysisCoverage } from "@/lib/analysis-coverage";
import { gapPrompt } from "@/lib/stage-one-check";

interface RouteProps {
  params: Promise<{ id: string }>;
}

const bodySchema = z
  .object({
    step: z.enum(["scope", "stack", "security", "data", "recommendations"]).optional(),
  })
  .strict();

export async function POST(request: Request, { params }: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]/analysis");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized", code: "SESSION_EXPIRED" }, { status: 401 });
  }
  const userId = session.user.id;
  if (rateLimited(`analysis:${userId}`, 5)) {
    return NextResponse.json({ error: "Too many analysis requests. Slow down.", code: "RATE_LIMITED" }, { status: 429 });
  }

  const { id } = await params;
  const parsed = await parseJsonBody(request, bodySchema);
  if (!parsed.ok) return parsed.response;

  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || project.userId !== userId) {
    return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  }
  const guard = await loadStageGuardByCode(id, "analysis", userId);
  const guardError = stageWriteError(guard);
  if (guardError) return NextResponse.json(guardError.body, { status: guardError.status });
  const stageId = guard!.projectStageId;

  const recs = await prisma.aiRecommendation.findMany({
    where: { projectStageId: stageId },
    select: { basis: true },
  });
  const catalog = recs.filter((r) => r.basis.includes("catalog")).length;
  const coverage = analysisCoverage(project.globalSpec, recs.length, {
    catalog,
    ai: recs.length - catalog,
  });
  const prompt = gapPrompt(project, coverage, parsed.data.step);

  try {
    const result = await runStageTurn({
      userId,
      projectId: id,
      projectStageId: stageId,
      userPrompt: prompt,
      signal: request.signal,
      replaceProposal: !parsed.data.step,
    });

    // Drop stale Stage 1 recommendations from earlier full AI runs (L6), keeping chosen or linked ones.
    // A step-scoped run or a reply without recommendations must not wipe other results.
    if (!parsed.data.step && result.recommendations.length > 0) {
      const keepIds = result.recommendations.map((r) => r.id);
      try {
        await prisma.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${id} FOR UPDATE`;
          await tx.aiRecommendation.deleteMany({
            where: {
              projectStageId: stageId,
              isApplied: false,
              NOT: { basis: { has: "catalog" } },
              links: { none: {} },
              id: { notIn: keepIds },
            },
          });
        });
      } catch (err) {
        console.warn("[api/projects/[id]/analysis] stale recommendation cleanup failed", err);
      }
    }

    await writeAudit(userId, "UPDATE_PROJECT", { projectId: id, fields: ["analysisAiRun"] }, requestIp(request));
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof StageLockedError) return NextResponse.json(err.body, { status: err.status });
    const classified = classifyProviderError(err);
    if (classified) {
      return NextResponse.json({ error: classified.code, message: classified.message }, { status: classified.status });
    }
    logAiError("[api/projects/[id]/analysis]", err);
    return NextResponse.json({ error: "AI request failed. Please try again." }, { status: 500 });
  }
}
