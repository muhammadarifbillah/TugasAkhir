import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import type { Prisma } from "@/generated/prisma/client";
import { requestIp, writeAudit } from "@/lib/audit";
import { parseJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { rateLimited } from "@/lib/rate-limit";
import { checklistHasGaps, reopenMarker, reopenPlan } from "@/lib/reopen";
import { countHandoverDeliverables } from "@/lib/deliverables";
import { stageProgress } from "@/lib/stages";
import { validateCsrfRequest } from "@/lib/validate-csrf";

const bodySchema = z.object({
  projectStageId: z.string().min(1),
});

const reopenMessages = {
  PROJECT_COMPLETED: "This project is completed and every stage still meets its checklist, so no stage can be reopened.",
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
    const userId = session.user.id;
    // Project row first (same order as complete and scan, so they cannot deadlock), then a fresh
    // read; the marker is merged into the spec as it is now, not into a copy read before the lock.
    const outcome = await prisma.$transaction(async (tx) => {
      const target = await tx.projectStage.findUnique({ where: { id: check.data.projectStageId }, select: { projectId: true } });
      if (!target) return { kind: "notFound" as const };
      await tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${target.projectId} FOR UPDATE`;
      const fresh = await tx.project.findUnique({
        where: { id: target.projectId },
        select: { id: true, userId: true, status: true, globalSpec: true },
      });
      if (!fresh || fresh.userId !== userId) return { kind: "notFound" as const };

      const siblings = await tx.projectStage.findMany({
        where: { projectId: fresh.id },
        include: {
          stage: { select: { code: true, orderIndex: true } },
          _count: { select: { recommendations: true } },
        },
        orderBy: { stage: { orderIndex: "asc" } },
      });
      const code = siblings.find((s) => s.id === check.data.projectStageId)?.stage.code ?? "";
      const deliverableCount = await countHandoverDeliverables(fresh.id, tx);
      const gaps = checklistHasGaps(
        siblings.map((s) => ({ code: s.stage.code, recommendationCount: s._count.recommendations })),
        fresh.globalSpec,
        deliverableCount,
      );
      const plan = reopenPlan(
        fresh.status,
        siblings.map((s) => ({ id: s.id, code: s.stage.code, orderIndex: s.stage.orderIndex, status: s.status })),
        code,
        gaps,
      );
      if (!plan.ok) return { kind: "refused" as const, error: plan.error };
      if (plan.noop) return { kind: "noop" as const };

      const pending = plan.laterToReset.map((s) => s.code);
      const spec = reopenMarker(fresh.globalSpec, plan.target.code, pending, new Date().toISOString());
      // Results stay after a reopen, so the stored progress follows them instead of dropping to 0.
      const reset = (id: string, stageCode: string) => ({
        status: "not_started" as const,
        completedAt: null,
        completionPercentage: stageProgress(stageCode, spec, {
          recommendationCount: siblings.find((s) => s.id === id)?._count.recommendations ?? 0,
          deliverableCount,
        }),
      });

      await tx.projectStage.update({
        where: { id: plan.target.id },
        data: { ...reset(plan.target.id, plan.target.code), status: "active" },
      });
      for (const s of plan.laterToReset) {
        await tx.projectStage.update({ where: { id: s.id }, data: reset(s.id, s.code) });
      }
      await tx.project.update({
        where: { id: fresh.id },
        data: {
          globalSpec: spec as unknown as Prisma.InputJsonValue,
          currentStageIndex: plan.target.orderIndex,
          ...(plan.reopensProject ? { status: "in_progress" as const } : {}),
          updatedAt: new Date(),
        },
      });
      return {
        kind: "ok" as const,
        projectId: fresh.id,
        stage: plan.target.code,
        reopened: [plan.target.code, ...pending],
        projectReopened: plan.reopensProject,
      };
    });

    if (outcome.kind === "notFound") {
      return NextResponse.json({ error: "NOT_FOUND", message: "Not found" }, { status: 404 });
    }
    if (outcome.kind === "refused") {
      if (outcome.error === "NOT_FOUND") {
        return NextResponse.json({ error: "NOT_FOUND", message: "Not found" }, { status: 404 });
      }
      return NextResponse.json({ error: outcome.error, message: reopenMessages[outcome.error] }, { status: 409 });
    }
    if (outcome.kind === "noop") {
      return NextResponse.json({ ok: true, reopened: [], noop: true });
    }

    await writeAudit(userId, "REOPEN_STAGE", {
      projectId: outcome.projectId,
      stage: outcome.stage,
      reopened: outcome.reopened,
      projectReopened: outcome.projectReopened,
    }, requestIp(request));

    return NextResponse.json({ ok: true, reopened: outcome.reopened });
  } catch (err) {
    console.error("[api/stages/reopen]", err);
    return NextResponse.json({ error: "Failed to reopen the stage." }, { status: 500 });
  }
}
