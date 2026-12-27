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
import { analysisOf, analysisWriteError, lockedProject, withAnalysis } from "@/lib/brief-patch";
import { briefIsUsed, isBriefFirst } from "@/lib/stage-one";
import { checkPrompt } from "@/lib/stage-one-check";
import type { Prisma } from "@/generated/prisma/client";

interface RouteProps {
  params: Promise<{ id: string }>;
}

const bodySchema = z
  .object({
    step: z.enum(["scope", "stack", "security", "data", "recommendations"]).optional(),
  })
  .strict();

/** Lets the AI check the brief behind Stage 1, or one part of it. Its suggestions and findings wait for the user. */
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

  const analysis = analysisOf(project);
  if (!isBriefFirst(analysis)) return NextResponse.json({ error: "This project has no brief-based Stage 1.", code: "NOT_BRIEF_BASED" }, { status: 409 });
  if (!briefIsUsed(analysis)) return NextResponse.json({ error: "Use the brief first.", code: "BRIEF_NOT_USED" }, { status: 409 });
  const { step } = parsed.data;
  const prompt = checkPrompt(project, analysis, step);

  try {
    const result = await runStageTurn({
      userId,
      projectId: id,
      projectStageId: stageId,
      userPrompt: prompt,
      signal: request.signal,
      replaceProposal: !step,
    });

    if (!result.result) {
      return NextResponse.json(
        { error: "AI_BAD_RESPONSE", message: "The AI answered, but not in the expected format. Try again or choose another model." },
        { status: 502 },
      );
    }

    // Only a check of everything has judged the earlier findings again; chosen, linked and catalog ones stay.
    if (!step) {
      const keepIds = result.recommendations.map((r) => r.id);
      await prisma.$transaction(async (tx) => {
        const fresh = await lockedProject(tx, id, userId);
        if (!fresh || (await analysisWriteError(tx, id, userId))) return;
        await tx.aiRecommendation.deleteMany({
          where: {
            projectStageId: stageId,
            isApplied: false,
            NOT: { basis: { has: "catalog" } },
            links: { none: {} },
            id: { notIn: keepIds },
          },
        });
        // The user may have changed the brief while the AI was reading it.
        const checked = analysisOf(fresh);
        if (checkPrompt(fresh, checked) !== prompt) return;
        const globalSpec = withAnalysis(fresh, { ...checked, checkedAt: new Date().toISOString() });
        await tx.project.update({ where: { id }, data: { globalSpec: globalSpec as Prisma.InputJsonValue } });
      });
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
