import { NextResponse } from "next/server";
import { generateText } from "ai";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import { effectiveDesignPlan } from "@/lib/design";
import { resolveUserModel } from "@/lib/ai/resolve-model";
import { classifyProviderError, logAiError } from "@/lib/ai/errors";
import { recordAiUsage } from "@/lib/ai/usage";
import { buildProcessesPrompt, parseProcesses } from "@/lib/ai/processes";
import { reopenNote } from "@/lib/reopen";

interface RouteProps {
  params: Promise<{ id: string }>;
}

const asStrings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && v.trim().length > 0) : [];

/**
 * Generates the business processes (rendered as BPMN) for a project whose
 * design stage ran before processes existed. Only `globalSpec.design.processes`
 * is written: no code, stage status or recommendation changes, so it is allowed
 * on a completed design stage.
 */
export async function POST(request: Request, ctx: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]/processes");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized", code: "SESSION_EXPIRED" }, { status: 401 });
  }
  const userId = session.user.id;

  if (rateLimited(`processes:${userId}`, 5, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Slow down.", code: "RATE_LIMITED" }, { status: 429 });
  }

  const { id } = await ctx.params;
  const project = await prisma.project.findUnique({
    where: { id },
    select: { id: true, userId: true, name: true, description: true, outputLanguage: true, globalSpec: true },
  });
  if (!project || project.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const spec = (project.globalSpec as Record<string, unknown> | null) ?? {};
  const analysis = (spec.analysis as Record<string, unknown> | null) ?? {};
  const summary = typeof analysis.summary === "string" ? analysis.summary.trim() : "";
  const plan = effectiveDesignPlan(project.globalSpec);
  if (!summary && plan.roles.length === 0) {
    return NextResponse.json({ error: "Run the analysis stage first." }, { status: 400 });
  }

  const note = reopenNote(project.globalSpec, "design");
  const prompt = [
    buildProcessesPrompt({
      name: project.name,
      description: project.description,
      outputLanguage: project.outputLanguage,
      analysisSummary: summary || null,
      securityRequirements: asStrings(analysis.securityRequirements),
      roles: plan.roles.map((r) => r.name),
      pagesByRole: plan.roles
        .filter((r) => r.pages.length > 0)
        .map((r) => ({ role: r.name, pages: r.pages.map((p) => p.name) })),
      tables: asStrings((spec.design as Record<string, unknown> | null)?.databaseSchema),
    }),
    note,
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const resolved = await resolveUserModel(userId);
    const { text, usage } = await generateText({
      model: resolved.model,
      prompt,
      temperature: 0.2,
      maxOutputTokens: 12_000,
      maxRetries: 2,
      abortSignal: AbortSignal.timeout(120_000),
    });
    await recordAiUsage({
      userId,
      projectId: id,
      source: "processes",
      providerCode: resolved.providerCode,
      modelName: resolved.modelName,
      promptTokens: usage.inputTokens,
      completionTokens: usage.outputTokens,
    });

    const processes = parseProcesses(text);
    if (!processes) {
      return NextResponse.json({ error: "The model did not return usable processes." }, { status: 400 });
    }

    // Re-read inside the transaction so a concurrent stage write is not overwritten.
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${id} FOR UPDATE`;
      const fresh = await tx.project.findUniqueOrThrow({ where: { id }, select: { globalSpec: true } });
      const current = (fresh.globalSpec as Record<string, unknown> | null) ?? {};
      const design = (current.design as Record<string, unknown> | null) ?? {};
      await tx.project.update({
        where: { id },
        data: { globalSpec: { ...current, design: { ...design, processes } } as never },
      });
    });

    await writeAudit(
      userId,
      "UPDATE_PROJECT",
      { projectId: id, part: "processes", count: processes.length },
      requestIp(request),
    );

    return NextResponse.json({ ok: true, processes });
  } catch (err) {
    const classified = classifyProviderError(err);
    if (classified) {
      return NextResponse.json(
        { error: classified.code, message: classified.message },
        { status: classified.status },
      );
    }
    logAiError("[api/projects/[id]/processes]", err);
    return NextResponse.json({ error: "Failed to generate business processes." }, { status: 500 });
  }
}
