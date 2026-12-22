import { NextResponse } from "next/server";
import { z } from "zod";
import { generateText } from "ai";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import { loadStageGuard, stageWriteError } from "@/lib/stage-guard";
import { resolveUserModel } from "@/lib/ai/resolve-model";
import { classifyProviderError, logAiError } from "@/lib/ai/errors";
import { recordAiUsage } from "@/lib/ai/usage";
import { buildFixPrompt, fixTargetFile, parseFixPatch } from "@/lib/fix-prompt";
import { reopenNote } from "@/lib/reopen";

const bodySchema = z.object({
  projectStageId: z.string().min(1),
  kind: z.enum(["finding", "requirement", "recommendation"]),
  targetId: z.string().min(1),
});

interface RouteProps {
  params: Promise<{ id: string }>;
}

/**
 * Generates a one-file repair patch for a scan finding, a traceability
 * requirement or a recommendation. Nothing is written here: the existing
 * /api/artifacts/apply route stores it (snapshot + implemented link).
 */
export async function POST(request: Request, ctx: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]/fix");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized", code: "SESSION_EXPIRED" }, { status: 401 });
  }

  // "Fix all" on one stage can ask for dozens of patches in a minute.
  if (rateLimited(`fix:${session.user.id}`, 60, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Slow down.", code: "RATE_LIMITED" }, { status: 429 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) return raw.response;
  const parsed = bodySchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", code: "INVALID_INPUT" }, { status: 400 });
  }
  const { projectStageId, kind, targetId } = parsed.data;
  const { id } = await ctx.params;

  const guard = await loadStageGuard(projectStageId, session.user.id);
  const stageError = stageWriteError(guard);
  if (stageError) return NextResponse.json(stageError.body, { status: stageError.status });

  const projectStage = await prisma.projectStage.findUnique({
    where: { id: projectStageId },
    include: {
      stage: { select: { code: true } },
      project: { select: { id: true, userId: true, globalSpec: true } },
    },
  });
  if (
    !projectStage ||
    projectStage.projectId !== id ||
    projectStage.project.userId !== session.user.id
  ) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const globalSpec = (projectStage.project.globalSpec as Record<string, unknown> | null) ?? {};
  const artifacts = (globalSpec.codeArtifacts as Record<string, string> | null) ?? {};
  if (Object.keys(artifacts).length === 0) {
    return NextResponse.json({ error: "This project has no generated code to patch yet." }, { status: 400 });
  }

  let title: string;
  let detail: string;
  let filePath: string | null = null;
  let line: number | null = null;

  if (kind === "finding") {
    const finding = await prisma.securityFinding.findFirst({ where: { id: targetId, projectId: id } });
    if (!finding) return NextResponse.json({ error: "Not found" }, { status: 404 });
    title = finding.title;
    detail = [finding.description, finding.ruleId ? `Rule: ${finding.ruleId}` : ""]
      .filter(Boolean)
      .join("\n");
    filePath = finding.filePath;
    line = finding.line;
  } else if (kind === "recommendation") {
    const recommendation = await prisma.aiRecommendation.findFirst({
      where: { id: targetId, projectStage: { projectId: id } },
    });
    if (!recommendation) return NextResponse.json({ error: "Not found" }, { status: 404 });
    title = recommendation.title;
    detail = [recommendation.content, recommendation.suggestedCode]
      .filter(Boolean)
      .join("\n\n");
    filePath = recommendation.filePath;
  } else {
    const requirement = await prisma.securityRequirement.findFirst({
      where: { id: targetId, projectId: id },
      include: { links: { where: { filePath: { not: null } }, select: { filePath: true } } },
    });
    if (!requirement) return NextResponse.json({ error: "Not found" }, { status: 404 });
    title = `${requirement.reqId}: ${requirement.text}`;
    detail = requirement.text;
    filePath = requirement.links[0]?.filePath ?? null;
  }

  // Dependency findings point at a scanner-built lockfile; patch the manifest instead.
  filePath = fixTargetFile(filePath, artifacts);

  // A stale location must fail loudly instead of steering the model at a file
  // that no longer exists in the generated tree.
  if (filePath && !Object.prototype.hasOwnProperty.call(artifacts, filePath)) {
    return NextResponse.json(
      { error: `The target file is no longer in the project: ${filePath}` },
      { status: 400 },
    );
  }

  const note = reopenNote(projectStage.project.globalSpec, projectStage.stage.code);
  const prompt = [buildFixPrompt({ kind, title, detail, filePath, line, artifacts }), note]
    .filter(Boolean)
    .join("\n\n");

  try {
    const resolved = await resolveUserModel(session.user.id);
    const { text, usage } = await generateText({
      model: resolved.model,
      prompt,
      temperature: 0.2,
      maxOutputTokens: 8192,
      maxRetries: 2,
      abortSignal: AbortSignal.timeout(120_000),
    });
    await recordAiUsage({
      userId: session.user.id,
      projectId: id,
      source: "fix",
      providerCode: resolved.providerCode,
      modelName: resolved.modelName,
      promptTokens: usage.inputTokens,
      completionTokens: usage.outputTokens,
    });

    const patch = parseFixPatch(text, artifacts);
    if (!patch) {
      return NextResponse.json(
        { error: "The model did not return a usable patch." },
        { status: 400 },
      );
    }

    await writeAudit(
      session.user.id,
      "UPDATE_PROJECT",
      { projectId: id, part: "fix", kind, targetId },
      requestIp(request),
    );

    return NextResponse.json({ ok: true, ...patch });
  } catch (err) {
    const classified = classifyProviderError(err);
    if (classified) {
      return NextResponse.json(
        { error: classified.code, message: classified.message },
        { status: classified.status },
      );
    }
    logAiError("[api/projects/[id]/fix]", err);
    return NextResponse.json({ error: "Failed to generate a patch." }, { status: 500 });
  }
}
