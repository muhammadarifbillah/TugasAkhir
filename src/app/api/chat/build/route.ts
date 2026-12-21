import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { runBuildTurn } from "@/lib/ai/engine";
import { classifyProviderError } from "@/lib/ai/errors";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { planResultSchema } from "@/lib/ai/result";
import { scanPromptInjection } from "@/lib/sanitize";
import { loadStageGuard } from "@/lib/stage-guard";

export async function POST(request: Request) {
  const csrfError = await validateCsrfRequest(request, "/api/chat/build");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(session.user.id)) {
    return NextResponse.json({ error: "Rate limit exceeded. Slow down." }, { status: 429 });
  }

  const raw = await parseJsonBody<{
    projectId?: string;
    projectStageId?: string;
    prompt?: string;
    approvedPlan?: unknown;
  }>(request);
  if (!raw.ok) return raw.response;
  const body = raw.data;

  if (!body.projectStageId || typeof body.prompt !== "string" || !body.prompt.trim()) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  if (!body.approvedPlan) {
    return NextResponse.json({ error: "Approved plan is required" }, { status: 400 });
  }

  // Validate plan structure
  const planParse = planResultSchema.safeParse(body.approvedPlan);
  if (!planParse.success) {
    return NextResponse.json({ error: "Invalid plan structure" }, { status: 400 });
  }

  if (body.prompt.length > 8000) {
    return NextResponse.json({ error: "Prompt too long" }, { status: 400 });
  }

  if (scanPromptInjection(body.prompt).length > 0) {
    return NextResponse.json(
      { error: "That prompt looks like an instruction-override attempt. Rephrase it as a normal request." },
      { status: 422 },
    );
  }

  const guard = await loadStageGuard(body.projectStageId, session.user.id);
  if (!guard) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (guard.blockingStage) {
    return NextResponse.json(
      { error: "Complete the previous stage first.", stage: guard.blockingStage },
      { status: 409 },
    );
  }
  if (guard.completed) {
    return NextResponse.json(
      { error: "This stage is completed. Go back to this stage to change it." },
      { status: 409 },
    );
  }

  try {
    const result = await runBuildTurn({
      userId: session.user.id,
      projectId: body.projectId!,
      projectStageId: body.projectStageId,
      userPrompt: body.prompt,
      approvedPlan: planParse.data,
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
    console.error("[api/chat/build]", err);
    return NextResponse.json(
      { error: "AI request failed. Please try again." },
      { status: 500 },
    );
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}
