import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import { updateRecommendationSchema } from "@/lib/api-schemas";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, ctx: RouteContext) {
  const csrfError = await validateCsrfRequest(request, "/api/recommendations/[id]");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized", code: "SESSION_EXPIRED" }, { status: 401 });
  }

  if (rateLimited(`rec:${session.user.id}`, 60)) {
    return NextResponse.json({ error: "Too many updates. Slow down.", code: "RATE_LIMITED" }, { status: 429 });
  }

  const { id } = await ctx.params;
  const raw = await parseJsonBody(request);
  if (!raw.ok) return raw.response;
  const parsed = updateRecommendationSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", code: "INVALID_INPUT" }, { status: 400 });
  }

  const rec = await prisma.aiRecommendation.findUnique({
    where: { id },
    include: { projectStage: { include: { project: { select: { userId: true } } } } },
  });
  if (!rec || rec.projectStage.project.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  }

  const data: Record<string, unknown> = {};
  if (parsed.data.isApplied !== undefined) data.isApplied = parsed.data.isApplied;
  if (parsed.data.title !== undefined) data.title = parsed.data.title;
  if (parsed.data.content !== undefined) data.content = parsed.data.content;
  if (parsed.data.suggestedCode !== undefined) data.suggestedCode = parsed.data.suggestedCode;

  // A new check can have taken it away since it was read.
  const { count } = await prisma.aiRecommendation.updateMany({ where: { id }, data });
  if (count === 0) return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });

  await writeAudit(session.user.id, "UPDATE_PROJECT", {
    projectId: rec.projectStage.projectId,
    recommendation: id,
    fields: Object.keys(data),
  }, requestIp(request));

  return NextResponse.json({ ok: true, id, ...data });
}
