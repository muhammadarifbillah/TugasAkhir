import { NextResponse, after } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import type { Prisma } from "@/generated/prisma/client";
import { reopenPendingAfterComplete } from "@/lib/reopen";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import { completeRefusal, completionGaps, stageProgress } from "@/lib/stages";
import { countHandoverDeliverables } from "@/lib/deliverables";
import { runStageSync } from "@/lib/github-sync-job";
import { loadStageGuard, stageWriteError } from "@/lib/stage-guard";
import { githubErrorLogLine } from "@/lib/github-push-error";
import { analysisReviewRequired } from "@/lib/analysis-coverage";

const bodySchema = z.object({
  projectStageId: z.string().min(1),
});

export async function POST(request: Request) {
  const csrfError = await validateCsrfRequest(request, "/api/stages/complete");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized", code: "SESSION_EXPIRED" }, { status: 401 });
  }

  if (rateLimited(`stage:${session.user.id}`, 30)) {
    return NextResponse.json({ error: "Too many stage updates. Slow down.", code: "RATE_LIMITED" }, { status: 429 });
  }

  const body = await parseJsonBody(request, bodySchema);
  if (!body.ok) return body.response;
  const parsed = body.data;

  try {
    const userId = session.user.id;
    // One transaction behind the project row lock: the guard, the gaps and the update see the same
    // state, so a code save or reopen arriving in between cannot slip past the check or be undone.
    const outcome = await prisma.$transaction(async (tx) => {
      const target = await tx.projectStage.findUnique({ where: { id: parsed.projectStageId }, select: { projectId: true } });
      if (!target) return { kind: "notFound" as const };
      await tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${target.projectId} FOR UPDATE`;
      const fresh = await tx.projectStage.findUnique({
        where: { id: parsed.projectStageId },
        include: { project: true, stage: true },
      });
      if (!fresh || fresh.project.userId !== userId) return { kind: "notFound" as const };
      if (completeRefusal(fresh.status, []) === "ALREADY_COMPLETED") return { kind: "already" as const };

      // Same rule as the page gate and the write APIs: every earlier stage complete by its checklist
      // (e.g. Testing whose scan no longer matches code saved later in Handover blocks finishing).
      const guardError = stageWriteError(await loadStageGuard(fresh.id, userId, tx));
      if (guardError?.body.error === "STAGE_BLOCKED") return { kind: "blocked" as const, guardError };

      const spec = fresh.project.globalSpec as Record<string, unknown> | null;
      const ctx = {
        recommendationCount: await tx.aiRecommendation.count({ where: { projectStageId: fresh.id } }),
        deliverableCount: await countHandoverDeliverables(fresh.projectId, tx),
      };
      const gaps = completionGaps(fresh.stage.code, spec, ctx);
      if (completeRefusal(fresh.status, gaps) === "GAPS") return { kind: "gaps" as const, gaps };
      if (fresh.stage.code === "analysis" && analysisReviewRequired(spec)) return { kind: "review" as const };

      const [before, all] = await Promise.all([
        tx.projectStage.count({ where: { projectId: fresh.projectId, stage: { orderIndex: { lt: fresh.stage.orderIndex } } } }),
        tx.projectStage.count({ where: { projectId: fresh.projectId } }),
      ]);
      const completedAfter = all === before + 1;

      await tx.projectStage.update({
        where: { id: fresh.id },
        data: {
          status: "completed",
          startedAt: fresh.startedAt ?? new Date(),
          completedAt: new Date(),
          completionPercentage: stageProgress(fresh.stage.code, spec, ctx),
        },
      });
      await tx.project.update({
        where: { id: fresh.projectId },
        data: {
          currentStageIndex: fresh.stage.orderIndex,
          status: completedAfter ? "completed" : fresh.project.status,
          ...(spec?.reopen
            ? {
                globalSpec: reopenPendingAfterComplete(fresh.project.globalSpec, fresh.stage.code) as unknown as Prisma.InputJsonValue,
              }
            : {}),
          updatedAt: new Date(),
        },
      });
      return {
        kind: "ok" as const,
        completedAfter,
        projectId: fresh.projectId,
        githubRepo: fresh.project.githubRepo,
        stage: { code: fresh.stage.code, orderIndex: fresh.stage.orderIndex },
      };
    });

    if (outcome.kind === "notFound") return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
    if (outcome.kind === "already") return NextResponse.json({ error: "Stage is already completed.", code: "ALREADY_COMPLETED" }, { status: 409 });
    if (outcome.kind === "blocked") {
      return NextResponse.json(outcome.guardError.body, { status: outcome.guardError.status });
    }
    if (outcome.kind === "gaps") {
      return NextResponse.json({ error: "Stage requirements are not met.", code: "GAPS", gaps: outcome.gaps }, { status: 422 });
    }
    if (outcome.kind === "review") {
      return NextResponse.json({ error: "Review the Stage 1 results first.", code: "REVIEW_REQUIRED" }, { status: 409 });
    }

    await writeAudit(userId, "COMPLETE_STAGE", {
      projectId: outcome.projectId,
      stage: outcome.stage.code,
      projectCompleted: outcome.completedAfter,
    }, requestIp(request));

    // Auto-save to the connected repo after the response; its outcome never changes this result.
    if (outcome.githubRepo) {
      const { projectId, stage } = outcome;
      after(() =>
        runStageSync(projectId, userId, stage).catch((err: unknown) => {
          console.warn(`[github-sync] job crashed: ${githubErrorLogLine(err)}`);
        }),
      );
    }

    return NextResponse.json({ ok: true, projectCompleted: outcome.completedAfter });
  } catch (err) {
    console.error("[api/stages/complete]", err);
    return NextResponse.json({ error: "Failed to complete the stage." }, { status: 500 });
  }
}
