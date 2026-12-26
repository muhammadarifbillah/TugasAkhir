import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import { loadStageGuardByCode, StageLockedError, stageWriteError, writeErrorUnderLock } from "@/lib/stage-guard";
import { getDictionary } from "@/lib/i18n";
import { readLanguagePlan } from "@/lib/language-plan";
import { catalogRecommendations, defaultStackFor } from "@/lib/catalog-recommendations";

interface RouteProps {
  params: Promise<{ id: string }>;
}

const bodySchema = z.object({ kind: z.enum(["recommendations", "stack"]) }).strict();

export async function POST(request: Request, { params }: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]/analysis/catalog");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized", code: "SESSION_EXPIRED" }, { status: 401 });
  }
  const userId = session.user.id;
  if (rateLimited(`analysis-catalog:${userId}`, 20)) {
    return NextResponse.json({ error: "Too many requests. Slow down.", code: "RATE_LIMITED" }, { status: 429 });
  }

  const { id } = await params;
  const parsed = await parseJsonBody(request, bodySchema);
  if (!parsed.ok) return parsed.response;

  const guard = await loadStageGuardByCode(id, "analysis", userId);
  const guardError = stageWriteError(guard);
  if (guardError) return NextResponse.json(guardError.body, { status: guardError.status });
  const stageId = guard!.projectStageId;

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string; userId: string }[]>`
        SELECT "id", "userId" FROM "projects" WHERE "id" = ${id} FOR UPDATE
      `;
      if (!locked[0] || locked[0].userId !== userId) return { kind: "notFound" as const };
      const refused = await writeErrorUnderLock(stageId, userId, tx);
      if (refused) return { kind: "stage" as const, refused };

      const fresh = await tx.project.findUniqueOrThrow({ where: { id } });
      const spec = (fresh.globalSpec as Record<string, unknown> | null) ?? {};
      const analysis = (spec.analysis as Record<string, unknown> | null) ?? {};

      if (parsed.data.kind === "stack") {
        const hasStack = Boolean(analysis.recommendedStack) || readLanguagePlan(fresh.languagePlan) !== null;
        if (hasStack) return { kind: "ok" as const, created: 0, skippedStack: true };
        const stack = defaultStackFor(fresh.template);
        const briefItems = Array.isArray(analysis.briefItems)
          ? (analysis.briefItems as unknown[]).filter((v): v is string => typeof v === "string")
          : [];
        if (!briefItems.includes("ai:stack")) briefItems.push("ai:stack");
        const nextAnalysis = { ...analysis, recommendedStack: stack, briefItems, reviewed: false };
        await tx.project.update({
          where: { id },
          data: {
            globalSpec: { ...spec, analysis: nextAnalysis } as unknown as Prisma.InputJsonValue,
            languagePlan: {
              recommendedStack: stack,
              securityRequirements: Array.isArray(analysis.securityRequirements)
                ? (analysis.securityRequirements as string[])
                : [],
              decidedByUser: true,
            } as unknown as Prisma.InputJsonValue,
          },
        });
        return { kind: "ok" as const, created: 0, stack };
      }

      const dict = await getDictionary(fresh.outputLanguage);
      const recommendations = catalogRecommendations(fresh, dict);
      const existing = await tx.aiRecommendation.findMany({
        where: { projectStageId: stageId },
        select: { title: true },
      });
      const titles = new Set(existing.map((r) => r.title.trim().toLowerCase()));
      const taskCodes = [...new Set(recommendations.map((r) => r.nistTask))];
      const nistRows = await tx.nistSsdfControl.findMany({
        where: { taskCode: { in: taskCodes } },
        select: { id: true, taskCode: true },
      });
      const nistByCode = new Map(nistRows.map((r) => [r.taskCode, r.id]));
      let created = 0;
      for (const rec of recommendations) {
        const key = rec.title.trim().toLowerCase();
        if (titles.has(key)) continue;
        titles.add(key);
        await tx.aiRecommendation.create({
          data: {
            projectStageId: stageId,
            category: rec.category,
            severity: rec.severity,
            nistControlId: nistByCode.get(rec.nistTask) ?? null,
            title: rec.title,
            content: rec.content,
            requirementIds: [],
            basis: rec.basis,
          },
        });
        created += 1;
      }
      return { kind: "ok" as const, created };
    });

    if (outcome.kind === "notFound") return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
    if (outcome.kind === "stage") return NextResponse.json(outcome.refused.body, { status: outcome.refused.status });

    await writeAudit(
      userId,
      "UPDATE_PROJECT",
      { projectId: id, fields: [`analysisCatalog.${parsed.data.kind}`], created: outcome.created },
      requestIp(request),
    );
    return NextResponse.json({ ok: true, ...outcome });
  } catch (err) {
    if (err instanceof StageLockedError) return NextResponse.json(err.body, { status: err.status });
    console.error("[api/projects/[id]/analysis/catalog]", err);
    return NextResponse.json({ error: "Failed to build from catalog." }, { status: 500 });
  }
}
