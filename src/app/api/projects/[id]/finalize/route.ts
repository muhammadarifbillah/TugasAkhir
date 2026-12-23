import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { parseJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { rateLimited } from "@/lib/rate-limit";
import { loadBlockingThrough } from "@/lib/stage-guard";

const bodySchema = z.object({
  finalized: z.boolean(),
});

interface RouteProps {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]/finalize");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(`finalize:${session.user.id}`, 10, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  }

  const { id } = await params;
  const raw = await parseJsonBody(request);
  if (!raw.ok) return raw.response;
  const parsed = bodySchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || project.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (parsed.data.finalized) {
    // Same rule as the stage gate: the project is finished and every stage still meets its checklist.
    const blocking = project.status === "completed" ? await loadBlockingThrough(id, Infinity) : null;
    if (project.status !== "completed" || blocking) {
      return NextResponse.json(
        { error: "Finish every stage before finalizing.", ...(blocking ? { stages: [blocking.stage] } : {}) },
        { status: 409 },
      );
    }
  }

  const finalizedAt = parsed.data.finalized ? project.finalizedAt ?? new Date() : null;
  const updated = await prisma.project.update({
    where: { id },
    data: { finalizedAt, updatedAt: new Date() },
  });

  await writeAudit(session.user.id, "UPDATE_PROJECT", {
    projectId: id,
    finalized: parsed.data.finalized,
  }, requestIp(request));

  return NextResponse.json({ ok: true, finalizedAt: updated.finalizedAt });
}
