import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import { fillFromBrief } from "@/lib/brief-patch";
import { getDictionary, locales } from "@/lib/i18n";

interface RouteProps {
  params: Promise<{ id: string }>;
}

/** Fills Stage 1 from the brief, or applies a brief that changed after the approval. No AI. */
export async function POST(request: Request, { params }: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]/analysis/brief");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized", code: "SESSION_EXPIRED" }, { status: 401 });
  }
  const userId = session.user.id;
  if (rateLimited(`analysis-brief:${userId}`, 20)) {
    return NextResponse.json({ error: "Too many requests. Slow down.", code: "RATE_LIMITED" }, { status: 429 });
  }

  const { id } = await params;
  try {
    const dicts = await Promise.all(locales.map(getDictionary));
    const outcome = await prisma.$transaction((tx) => fillFromBrief(tx, { projectId: id, userId, dicts }), { timeout: 20_000 });
    if (outcome.kind === "notFound") return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
    if (outcome.kind === "refused") return NextResponse.json(outcome.body, { status: outcome.status });

    if (outcome.updated.length > 0) {
      await writeAudit(userId, "UPDATE_PROJECT", { projectId: id, fields: ["analysisBrief"] }, requestIp(request));
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/projects/[id]/analysis/brief]", err);
    return NextResponse.json({ error: "Failed to use the brief." }, { status: 500 });
  }
}
