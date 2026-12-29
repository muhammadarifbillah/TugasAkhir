import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import { analysisWriteError, applyBriefPatch, briefFieldsSchema, lockedProject, stageOneFingerprint } from "@/lib/brief-patch";
import { StageLockedError } from "@/lib/stage-guard";
import { briefIsUsed, isBriefFirst } from "@/lib/stage-one";
import { completionGaps } from "@/lib/stages";
import { getDictionary, locales } from "@/lib/i18n";

const bodySchema = z.object({
  badgePublic: z.boolean().optional(),
  ...briefFieldsSchema.shape,
  analysisReviewed: z.literal(true).optional(),
  /** With analysisReviewed: which Stage 1 content the user saw (stageOneFingerprint). */
  stageOne: z.string().max(64).optional(),
});

interface RouteProps {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized", code: "SESSION_EXPIRED" }, { status: 401 });
  }
  const userId = session.user.id;

  if (rateLimited(`project:${userId}`, 60)) {
    return NextResponse.json({ error: "Too many requests. Slow down.", code: "RATE_LIMITED" }, { status: 429 });
  }

  const { id } = await params;
  const parsed = await parseJsonBody(request, bodySchema);
  if (!parsed.ok) return parsed.response;
  const { stageOne, ...body } = parsed.data;
  if (body.analysisReviewed !== undefined && Object.keys(body).some((k) => k !== "analysisReviewed")) {
    return NextResponse.json({ error: "analysisReviewed must be sent alone" }, { status: 400 });
  }

  if (body.analysisReviewed === true) {
    try {
      const reviewed = await prisma.$transaction(async (tx) => {
        const fresh = await lockedProject(tx, id, userId);
        if (!fresh) return { kind: "notFound" as const };
        const refused = await analysisWriteError(tx, id, userId);
        if (refused) return { kind: "stage" as const, refused };
        const spec = (fresh.globalSpec as Record<string, unknown> | null) ?? {};
        const analysis = (spec.analysis as Record<string, unknown> | null) ?? {};
        if (isBriefFirst(analysis) && !briefIsUsed(analysis)) return { kind: "brief" as const, error: "Use the brief first.", code: "BRIEF_NOT_USED" };
        if (analysis.briefPending === true) return { kind: "brief" as const, error: "Apply the changed brief first.", code: "BRIEF_CHANGED" };
        // Another tab may have changed Stage 1 since this page was loaded.
        if (isBriefFirst(analysis) && stageOne !== stageOneFingerprint(fresh)) {
          return { kind: "brief" as const, error: "Stage 1 is not as it was shown.", code: "STAGE_ONE_CHANGED" };
        }
        const gaps = isBriefFirst(analysis) ? completionGaps("analysis", spec) : [];
        if (gaps.length > 0) return { kind: "gaps" as const, gaps };
        await tx.project.update({
          where: { id },
          data: { globalSpec: { ...spec, analysis: { ...analysis, reviewed: true } } as Prisma.InputJsonValue },
        });
        return { kind: "ok" as const };
      });
      if (reviewed.kind === "notFound") return NextResponse.json({ error: "Not found" }, { status: 404 });
      if (reviewed.kind === "stage") return NextResponse.json(reviewed.refused.body, { status: reviewed.refused.status });
      if (reviewed.kind === "brief") return NextResponse.json({ error: reviewed.error, code: reviewed.code }, { status: 409 });
      if (reviewed.kind === "gaps") return NextResponse.json({ error: "Stage 1 has empty parts.", code: "GAPS", gaps: reviewed.gaps }, { status: 422 });
      await writeAudit(userId, "UPDATE_PROJECT", { projectId: id, updated: ["analysisReviewed"] }, requestIp(request));
      return NextResponse.json({ ok: true });
    } catch (err) {
      if (err instanceof StageLockedError) return NextResponse.json(err.body, { status: err.status });
      console.error("[api/projects/[id]] review update", err);
      return NextResponse.json({ error: "Failed to update project" }, { status: 500 });
    }
  }

  const { badgePublic, ...fields } = body;
  try {
    const dicts = await Promise.all(locales.map(getDictionary));
    const outcome = await prisma.$transaction(async (tx) => {
      const patched = await applyBriefPatch(tx, { projectId: id, userId, fields, dicts });
      if (patched.kind !== "ok" || badgePublic === undefined) return patched;
      const project = await tx.project.update({ where: { id }, data: { badgePublic } });
      return { ...patched, project, updated: ["badgePublic", ...patched.updated] };
    }, { timeout: 20_000 });
    if (outcome.kind === "notFound") return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (outcome.kind === "refused") return NextResponse.json(outcome.body, { status: outcome.status });
    const { project, updated } = outcome;

    await writeAudit(userId, "UPDATE_PROJECT", { projectId: id, updated }, requestIp(request));

    return NextResponse.json({
      ok: true,
      project: {
        id: project.id,
        badgePublic: project.badgePublic,
        name: project.name,
        outputLanguage: project.outputLanguage,
        targets: project.targets,
      },
    });
  } catch (err) {
    console.error("[api/projects/[id]]", err);
    return NextResponse.json({ error: "Failed to update project" }, { status: 500 });
  }
}
