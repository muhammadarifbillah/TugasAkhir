import { NextResponse, after } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import type { Prisma } from "@/generated/prisma/client";
import { reopenPendingAfterComplete } from "@/lib/reopen";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import { completeRefusal, completionGaps, stageProgress } from "@/lib/stages";
import { countHandoverDeliverables } from "@/lib/deliverables";
import { runStageSync } from "@/lib/github-sync-job";
import { loadStageGuard, stageWriteError } from "@/lib/stage-guard";
import { githubErrorLogLine } from "@/lib/github-push-error";

const bodySchema = z.object({
  projectStageId: z.string().min(1),
});

export async function POST(request: Request) {
  const csrfError = await validateCsrfRequest(request, "/api/stages/complete");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(`stage:${session.user.id}`, 30)) {
    return NextResponse.json({ error: "Too many stage updates. Slow down." }, { status: 429 });
  }

  let parsed: z.infer<typeof bodySchema>;
  try {
    const check = bodySchema.safeParse(await request.json());
    if (!check.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    parsed = check.data;
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  try {
    const projectStage = await prisma.projectStage.findUnique({
      where: { id: parsed.projectStageId },
      include: { project: true, stage: true },
    });
    if (!projectStage || projectStage.project.userId !== session.user.id) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (completeRefusal(projectStage.status, []) === "ALREADY_COMPLETED") {
      return NextResponse.json(
        { error: "Stage is already completed." },
        { status: 409 },
      );
    }

    // Same rule as the page gate and the write APIs: every earlier stage complete by its checklist
    // (e.g. Testing whose scan no longer matches code saved later in Handover blocks finishing).
    const guardError = stageWriteError(await loadStageGuard(projectStage.id, session.user.id));
    if (guardError?.body.error === "STAGE_BLOCKED") {
      return NextResponse.json(guardError.body, { status: guardError.status });
    }

    const recCount = await prisma.aiRecommendation.count({
      where: { projectStageId: projectStage.id },
    });
    const deliverableCount = await countHandoverDeliverables(projectStage.projectId);

    const gaps = completionGaps(
      projectStage.stage.code,
      projectStage.project.globalSpec as Record<string, unknown> | null,
      { recommendationCount: recCount, deliverableCount },
    );
    if (completeRefusal(projectStage.status, gaps) === "GAPS") {
      return NextResponse.json(
        { error: "Stage requirements are not met.", gaps },
        { status: 422 },
      );
    }

    const siblings = await prisma.projectStage.findMany({
      where: {
        projectId: projectStage.projectId,
        stage: { orderIndex: { lt: projectStage.stage.orderIndex } },
      },
      select: { id: true },
    });

    const allStages = await prisma.projectStage.findMany({
      where: { projectId: projectStage.projectId },
      select: { id: true },
    });
    const completedAfter = allStages.length === siblings.length + 1;
    const hasReopenMarker =
      !!(projectStage.project.globalSpec as Record<string, unknown> | null)?.reopen;

    await prisma.$transaction([
      prisma.projectStage.update({
        where: { id: projectStage.id },
        data: {
          status: "completed",
          startedAt: projectStage.startedAt ?? new Date(),
          completedAt: new Date(),
          completionPercentage: stageProgress(
            projectStage.stage.code,
            projectStage.project.globalSpec as Record<string, unknown> | null,
            { recommendationCount: recCount, deliverableCount },
          ),
        },
      }),
      prisma.project.update({
        where: { id: projectStage.projectId },
        data: {
          currentStageIndex: projectStage.stage.orderIndex,
          status: completedAfter ? "completed" : projectStage.project.status,
          ...(hasReopenMarker
            ? {
                globalSpec: reopenPendingAfterComplete(
                  projectStage.project.globalSpec,
                  projectStage.stage.code,
                ) as unknown as Prisma.InputJsonValue,
              }
            : {}),
          updatedAt: new Date(),
        },
      }),
    ]);

    await writeAudit(session.user.id, "COMPLETE_STAGE", {
      projectId: projectStage.projectId,
      stage: projectStage.stage.code,
      projectCompleted: completedAfter,
    }, requestIp(request));

    // Auto-save to the connected repo after the response; its outcome never changes this result.
    if (projectStage.project.githubRepo) {
      const userId = session.user.id;
      const stage = { code: projectStage.stage.code, orderIndex: projectStage.stage.orderIndex };
      after(() =>
        runStageSync(projectStage.projectId, userId, stage).catch((err: unknown) => {
          console.warn(`[github-sync] job crashed: ${githubErrorLogLine(err)}`);
        }),
      );
    }

    return NextResponse.json({ ok: true, projectCompleted: completedAfter });
  } catch (err) {
    console.error("[api/stages/complete]", err);
    return NextResponse.json({ error: "Failed to complete the stage." }, { status: 500 });
  }
}
