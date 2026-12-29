import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import { NO_ADDITIONS } from "@/lib/analysis-seed";
import { analysisOf, analysisWriteError, applyBriefPatch, lockedProject } from "@/lib/brief-patch";
import { getDictionary, locales } from "@/lib/i18n";
import { normalRequirement } from "@/lib/requirement-id";
import { briefIsUsed, isBriefFirst, record, strings } from "@/lib/stage-one";

interface RouteProps {
  params: Promise<{ id: string }>;
}

/** Suggestions hold at most 300 characters, but texts an earlier version took from the AI as they came can be here too. */
const bodySchema = z.object({ kind: z.enum(["requirements", "data"]), text: z.string().min(1).max(20_000) }).strict();

/** Removes an accepted suggestion the brief has no field for, and applies the brief to Stage 1 as accepting one does. */
export async function DELETE(request: Request, { params }: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]/analysis/additions");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized", code: "SESSION_EXPIRED" }, { status: 401 });
  }
  const userId = session.user.id;
  if (rateLimited(`analysis-additions:${userId}`, 30)) {
    return NextResponse.json({ error: "Too many requests. Slow down.", code: "RATE_LIMITED" }, { status: 429 });
  }

  const { id } = await params;
  const parsed = await parseJsonBody(request, bodySchema);
  if (!parsed.ok) return parsed.response;
  const { kind, text } = parsed.data;

  try {
    const dicts = await Promise.all(locales.map(getDictionary));
    const outcome = await prisma.$transaction(async (tx) => {
      const project = await lockedProject(tx, id, userId);
      if (!project) return { kind: "notFound" as const };
      const stageError = await analysisWriteError(tx, id, userId);
      if (stageError) return { kind: "refused" as const, ...stageError };
      const analysis = analysisOf(project);
      if (!isBriefFirst(analysis)) return { kind: "notFound" as const };
      if (!briefIsUsed(analysis)) {
        return { kind: "refused" as const, status: 409, body: { error: "Use the brief first.", code: "BRIEF_NOT_USED" } };
      }
      const stored = strings(record(analysis.additions)[kind]);
      if (!stored.some((addition) => normalRequirement(addition) === normalRequirement(text))) return { kind: "notFound" as const };
      return applyBriefPatch(tx, { projectId: id, userId, fields: {}, dicts, applyNow: true, removed: { ...NO_ADDITIONS, [kind]: [text] } });
    }, { timeout: 20_000 });

    if (outcome.kind === "notFound") return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
    if (outcome.kind === "refused") return NextResponse.json(outcome.body, { status: outcome.status });

    await writeAudit(userId, "UPDATE_PROJECT", { projectId: id, fields: ["analysisAdditions"] }, requestIp(request));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/projects/[id]/analysis/additions]", err);
    return NextResponse.json({ error: "Failed to remove the addition." }, { status: 500 });
  }
}
