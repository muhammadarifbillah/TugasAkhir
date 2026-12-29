import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { runBuildTurn } from "@/lib/ai/engine";
import { classifyProviderError, logAiError } from "@/lib/ai/errors";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { planResultSchema } from "@/lib/ai/result";
import { scanPromptInjection } from "@/lib/sanitize";
import { loadStageGuard, StageLockedError, stageWriteError } from "@/lib/stage-guard";
import { briefChatError } from "@/lib/stage-one";

export async function POST(request: Request) {
  const csrfError = await validateCsrfRequest(request, "/api/chat/build");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized", code: "SESSION_EXPIRED" }, { status: 401 });
  }

  if (rateLimited(session.user.id)) {
    return NextResponse.json({ error: "Rate limit exceeded. Slow down.", code: "RATE_LIMITED" }, { status: 429 });
  }

  const raw = await parseJsonBody<{
    projectId?: string;
    projectStageId?: string;
    prompt?: string;
    approvedPlan?: unknown;
    retry?: unknown;
  }>(request);
  if (!raw.ok) return raw.response;
  const body = raw.data;

  if (!body.projectStageId || typeof body.prompt !== "string" || !body.prompt.trim()) {
    return NextResponse.json({ error: "Invalid payload", code: "INVALID_INPUT" }, { status: 400 });
  }

  if (!body.approvedPlan) {
    return NextResponse.json({ error: "Approved plan is required", code: "INVALID_INPUT" }, { status: 400 });
  }

  // Validate plan structure
  const planParse = planResultSchema.safeParse(body.approvedPlan);
  if (!planParse.success) {
    return NextResponse.json({ error: "Invalid plan structure", code: "INVALID_INPUT" }, { status: 400 });
  }

  if (body.prompt.length > 8000) {
    return NextResponse.json({ error: "Prompt too long", code: "INVALID_INPUT" }, { status: 400 });
  }

  if (scanPromptInjection(body.prompt).length > 0) {
    return NextResponse.json(
      { error: "That prompt looks like an instruction-override attempt. Rephrase it as a normal request.", code: "PROMPT_REJECTED" },
      { status: 422 },
    );
  }

  const guard = await loadStageGuard(body.projectStageId, session.user.id);
  const stageError = stageWriteError(guard);
  if (stageError) return NextResponse.json(stageError.body, { status: stageError.status });
  const briefError = briefChatError(guard?.brief, "build");
  if (briefError) return NextResponse.json(briefError, { status: 409 });

  try {
    const result = await runBuildTurn({
      userId: session.user.id,
      projectId: body.projectId!,
      projectStageId: body.projectStageId,
      userPrompt: body.prompt,
      approvedPlan: planParse.data,
      retry: body.retry === true,
      signal: request.signal,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof StageLockedError) return NextResponse.json(err.body, { status: err.status });
    const classified = classifyProviderError(err);
    if (classified) {
      return NextResponse.json(
        { error: classified.code, message: classified.message },
        { status: classified.status },
      );
    }
    logAiError("[api/chat/build]", err);
    return NextResponse.json(
      { error: "AI request failed. Please try again." },
      { status: 500 },
    );
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}
