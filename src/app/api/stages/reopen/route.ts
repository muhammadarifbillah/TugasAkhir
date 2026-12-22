import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import type { Prisma } from "@/generated/prisma/client";
import { requestIp, writeAudit } from "@/lib/audit";
import { parseJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { rateLimited } from "@/lib/rate-limit";
import { reopenMarker, reopenPlan } from "@/lib/reopen";
import { countHandoverDeliverables } from "@/lib/deliverables";
import { stageProgress } from "@/lib/stages";
import { validateCsrfRequest } from "@/lib/validate-csrf";

const bodySchema = z.object({
  projectStageId: z.string().min(1),
});

const reopenMessages = {
  PROJECT_COMPLETED: "This project is completed, so its stages can no longer be reopened.",
  NOT_COMPLETED: "Only a completed stage can be reopened.",
} as const;

export async function POST(request: Request) {
  const csrfError = await validateCsrfRequest(request, "/api/stages/reopen");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(`stage:${session.user.id}`, 30)) {
    return NextResponse.json({ error: "Too many stage updates. Slow down." }, { status: 429 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) return raw.response;
  const check = bodySchema.safeParse(raw.data);
  if (!check.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  try {
    const projectStage = await prisma.projectStage.findUnique({
      where: { id: check.data.projectStageId },
      include: { project: true, stage: true },
    });
    if (!projectStage || projectStage.project.userId !== session.user.id) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Not found" }, { status: 404 });
    }

    const siblings = await prisma.projectStage.findMany({
      where: { projectId: projectStage.projectId },
      include: {
        stage: { select: { code: true, orderIndex: true } },
        _count: { select: { recommendations: true } },
      },
      orderBy: { stage: { orderIndex: "asc" } },
    });
    const rows = siblings.map((s) => ({
      id: s.id,
      code: s.stage.code,
      orderIndex: s.stage.orderIndex,
      status: s.status,
    }));

    const plan = reopenPlan(projectStage.project.status, rows, projectStage.stage.code);
    if (!plan.ok) {
      if (plan.error === "NOT_FOUND") {
        return NextResponse.json({ error: "NOT_FOUND", message: "Not found" }, { status: 404 });
      }
      return NextResponse.json(
        { error: plan.error, message: reopenMessages[plan.error] },
        { status: 409 },
      );
    }
    if (plan.noop) {
      return NextResponse.json({ ok: true, reopened: [], noop: true });
    }

    const pending = plan.laterToReset.map((s) => s.code);
    const spec = reopenMarker(
      projectStage.project.globalSpec,
      plan.target.code,
      pending,
      new Date().toISOString(),
    );
    const deliverableCount = await countHandoverDeliverables(projectStage.projectId);
    // Results stay after a reopen, so the stored progress follows them instead of dropping to 0.
    const reset = (id: string, code: string) => ({
      status: "not_started" as const,
      completedAt: null,
      completionPercentage: stageProgress(code, spec, {
        recommendationCount: siblings.find((s) => s.id === id)?._count.recommendations ?? 0,
        deliverableCount,
      }),
    });

    await prisma.$transaction([
      prisma.projectStage.update({
        where: { id: plan.target.id },
        data: { ...reset(plan.target.id, plan.target.code), status: "active" },
      }),
      ...plan.laterToReset.map((s) =>
        prisma.projectStage.update({ where: { id: s.id }, data: reset(s.id, s.code) }),
      ),
      prisma.project.update({
        where: { id: projectStage.projectId },
        data: {
          globalSpec: spec as unknown as Prisma.InputJsonValue,
          currentStageIndex: plan.target.orderIndex,
          updatedAt: new Date(),
        },
      }),
    ]);

    const reopened = [plan.target.code, ...plan.laterToReset.map((s) => s.code)];
    await writeAudit(session.user.id, "REOPEN_STAGE", {
      projectId: projectStage.projectId,
      stage: plan.target.code,
      reopened,
    }, requestIp(request));

    return NextResponse.json({ ok: true, reopened });
  } catch (err) {
    console.error("[api/stages/reopen]", err);
    return NextResponse.json({ error: "Failed to reopen the stage." }, { status: 500 });
  }
}
