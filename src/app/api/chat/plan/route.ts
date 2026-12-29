import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { runPlanTurn } from "@/lib/ai/engine";
import { classifyProviderError, logAiError } from "@/lib/ai/errors";
import { rateLimited } from "@/lib/rate-limit";
import { chatPromptSchema } from "@/lib/api-schemas";
import { parseJsonBody } from "@/lib/http";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { scanPromptInjection } from "@/lib/sanitize";
import { loadStageGuard, stageWriteError } from "@/lib/stage-guard";
import { briefChatError } from "@/lib/stage-one";

export async function POST(request: Request) {
  const csrfError = await validateCsrfRequest(request, "/api/chat/plan");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized", code: "SESSION_EXPIRED" }, { status: 401 });
  }

  if (rateLimited(session.user.id)) {
    return NextResponse.json({ error: "Rate limit exceeded. Slow down.", code: "RATE_LIMITED" }, { status: 429 });
  }

  const parsed = await parseJsonBody(request, chatPromptSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  if (scanPromptInjection(body.prompt).length > 0) {
    return NextResponse.json(
      { error: "That prompt looks like an instruction-override attempt. Rephrase it as a normal request.", code: "PROMPT_REJECTED" },
      { status: 422 },
    );
  }

  const guard = await loadStageGuard(body.projectStageId, session.user.id);
  const stageError = stageWriteError(guard);
  if (stageError) return NextResponse.json(stageError.body, { status: stageError.status });
  const briefError = briefChatError(guard?.brief, "plan");
  if (briefError) return NextResponse.json(briefError, { status: 409 });

  try {
    const result = await runPlanTurn({
      userId: session.user.id,
      projectId: body.projectId!,
      projectStageId: body.projectStageId,
      userPrompt: body.prompt,
      retry: body.retry,
      signal: request.signal,
    });
    return NextResponse.json(result);
  } catch (err) {
    const classified = classifyProviderError(err);
    if (classified) {
      return NextResponse.json(
        { error: classified.code, message: classified.message },
        { status: classified.status },
      );
    }
    logAiError("[api/chat/plan]", err);
    return NextResponse.json(
      { error: "AI request failed. Please try again." },
      { status: 500 },
    );
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}
