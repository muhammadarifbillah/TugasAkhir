import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { parseGithubSync, syncForRepo } from "@/lib/github-sync";
import { patchGithubSync, runStageSync } from "@/lib/github-sync-job";
import { parseJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { rateLimited } from "@/lib/rate-limit";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { loadBlockingThrough } from "@/lib/stage-guard";

interface RouteProps {
  params: Promise<{ id: string }>;
}

async function owned(request: Request, params: RouteProps["params"], bucket: string, limit: number) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]/github/sync");
  if (csrfError) return { error: csrfError };
  const session = await auth();
  if (!session?.user?.id) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (rateLimited(`${bucket}${session.user.id}`, limit, 60_000)) {
    return { error: NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 }) };
  }
  const { id } = await params;
  const project = await prisma.project.findUnique({ where: { id }, select: { userId: true, githubRepo: true, githubSync: true } });
  if (!project || project.userId !== session.user.id || !project.githubRepo) {
    return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  }
  return {
    userId: session.user.id,
    id,
    repo: project.githubRepo,
    sync: syncForRepo(parseGithubSync(project.githubSync), project.githubRepo),
  };
}

/** "Try again": runs the auto-save of the last recorded stage now and answers with its outcome. */
export async function POST(request: Request, { params }: RouteProps) {
  const ctx = await owned(request, params, "push:", 5);
  if ("error" in ctx) return ctx.error;
  // A project that was never asked answers the offer first; a retry is no way around it.
  if (ctx.sync.auto === undefined) {
    return NextResponse.json({ error: "Answer the auto-save question first.", code: "NOT_ANSWERED" }, { status: 409 });
  }
  const code = ctx.sync.last?.stage;
  const stage = code ? await prisma.stage.findUnique({ where: { code }, select: { code: true, orderIndex: true } }) : null;
  if (!stage) return NextResponse.json({ error: "Nothing to retry." }, { status: 409 });
  // The push sends the current code as this stage's save: refuse while that stage (or an earlier one)
  // is no longer complete, e.g. code saved after the last scan.
  const blocked = await loadBlockingThrough(ctx.id, stage.orderIndex);
  if (blocked) {
    return NextResponse.json(
      { error: "STAGE_BLOCKED", stage: blocked.stage, ...(blocked.reason ? { reason: blocked.reason } : {}), message: "Complete or rescan that stage first." },
      { status: 409 },
    );
  }
  const last = await runStageSync(ctx.id, ctx.userId, stage, { retry: true });
  return NextResponse.json({ ok: Boolean(last?.ok), last });
}

const patchSchema = z.object({ auto: z.boolean() });

/** The per-project auto-save switch, also the answer to the studio's one-time offer. */
export async function PATCH(request: Request, { params }: RouteProps) {
  // Flipping the switch pushes nothing, so it must not use up the push budget.
  const ctx = await owned(request, params, "github-auto-save:", 20);
  if ("error" in ctx) return ctx.error;
  const raw = await parseJsonBody(request);
  if (!raw.ok) return raw.response;
  const parsed = patchSchema.safeParse(raw.data);
  if (!parsed.success) return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  // Only `auto` changes, in one statement: a running auto-save keeps its branch and result.
  // The answer is for the connected repo, so it is stored with that repo.
  const rows = await patchGithubSync(ctx.id, { resetFor: ctx.repo, set: { repo: ctx.repo, auto: parsed.data.auto } }, { whenRepo: ctx.repo });
  if (rows === 0) {
    return NextResponse.json({ error: "The repository changed meanwhile. Reload the page.", code: "REPO_CHANGED" }, { status: 409 });
  }
  await writeAudit(ctx.userId, "UPDATE_PROJECT", { projectId: ctx.id, action: "github_auto_save", auto: parsed.data.auto }, requestIp(request));
  return NextResponse.json({ ok: true, auto: parsed.data.auto });
}
