import { NextResponse } from "next/server";
import { z } from "zod";
import { Octokit } from "octokit";
import { auth } from "@/auth";
import { decryptSecret } from "@/lib/crypto";
import { parseRepoUrl, resolveTarget } from "@/lib/github-push";
import { githubErrorLogLine, githubPushError, githubPushErrorCode } from "@/lib/github-push-error";
import { DISCONNECT_PATCH, parseGithubSync, syncForRepo } from "@/lib/github-sync";
import { patchGithubSync } from "@/lib/github-sync-job";
import { requestIp, writeAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { parseJsonBody } from "@/lib/http";
import { rateLimited } from "@/lib/rate-limit";

interface RouteProps {
  params: Promise<{ id: string }>;
}

const bodySchema = z
  .object({
    existingRepoUrl: z.string().url().optional(),
    repoName: z
      .string()
      .min(1)
      .max(100)
      .regex(/^[a-zA-Z0-9._-]+$/, "Invalid repository name")
      .optional(),
    visibility: z.enum(["public", "private"]).default("private"),
    /** The user's answer under the auto-save notice; absent when no notice was shown. */
    autoSave: z.boolean().optional(),
  })
  .refine((b) => b.existingRepoUrl || b.repoName, "Provide an existing repository URL or a new repository name.")
  .refine((b) => !b.existingRepoUrl || parseRepoUrl(b.existingRepoUrl), "Invalid GitHub repository URL.");

/** Connects a GitHub repo to the project: verifies an existing one or creates a new one, then saves its URL. */
export async function POST(request: Request, { params }: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]/github");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(`push:${session.user.id}`, 5, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  }

  const { id } = await params;
  const project = await prisma.project.findUnique({ where: { id }, select: { userId: true, name: true } });
  if (!project || project.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) return raw.response;
  const parsed = bodySchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid payload" }, { status: 400 });
  }
  const { existingRepoUrl, repoName, visibility, autoSave } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { githubAccessTokenEncrypted: true },
  });
  if (!user?.githubAccessTokenEncrypted) {
    return NextResponse.json(
      { error: "GitHub account not linked. Save a Personal Access Token first.", code: "GITHUB_NOT_LINKED" },
      { status: 400 },
    );
  }
  let token: string;
  try {
    token = decryptSecret(user.githubAccessTokenEncrypted);
  } catch {
    return NextResponse.json({ error: "Failed to decrypt GitHub token." }, { status: 500 });
  }

  try {
    const target = await resolveTarget(new Octokit({ auth: token }), {
      existingRepoUrl,
      repoName: repoName ?? "",
      visibility,
      projectName: project.name,
    });
    // One statement: the repo column plus only these keys. The same repo (also after a
    // disconnect) keeps its branch; another repo forgets it. `auto` is written only when the
    // connecting screen showed the notice and sent the user's answer.
    await patchGithubSync(
      id,
      { resetFor: target.repoUrl, set: { repo: target.repoUrl, ...(autoSave !== undefined && { auto: autoSave }) } },
      { githubRepo: target.repoUrl },
    );
    await writeAudit(
      session.user.id,
      "UPDATE_PROJECT",
      { projectId: id, action: "connect_repo", repo: target.repoUrl, created: target.created, ...(autoSave !== undefined && { autoSave }) },
      requestIp(request),
    );
    // The panel shows exactly what is stored now (e.g. an earlier explicit off), never an assumed value.
    const stored = await prisma.project.findUnique({ where: { id }, select: { githubSync: true } });
    return NextResponse.json({
      ok: true,
      githubRepo: target.repoUrl,
      created: target.created,
      githubSync: syncForRepo(parseGithubSync(stored?.githubSync), target.repoUrl),
    });
  } catch (err) {
    console.error(`[api/projects/github] ${githubErrorLogLine(err)}`);
    return NextResponse.json(
      { error: githubPushError(err, { connecting: true }), code: githubPushErrorCode(err) },
      { status: 400 },
    );
  }
}

/** Disconnects the repo from the project; the repo itself on GitHub is left untouched. */
export async function DELETE(request: Request, { params }: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]/github");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (rateLimited(`push:${session.user.id}`, 5, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  }
  const project = await prisma.project.findUnique({ where: { id }, select: { userId: true, githubRepo: true } });
  if (!project || project.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  // Disconnecting means stop: the answer is dropped, repo and branch stay so a reconnect continues the history.
  if (project.githubRepo) {
    const rows = await patchGithubSync(id, DISCONNECT_PATCH(project.githubRepo), {
      githubRepo: null,
      whenRepo: project.githubRepo,
    });
    if (rows === 0) {
      return NextResponse.json({ error: "The repository changed meanwhile. Reload the page.", code: "REPO_CHANGED" }, { status: 409 });
    }
  }
  const stored = await prisma.project.findUnique({ where: { id }, select: { githubSync: true } });
  await writeAudit(session.user.id, "UPDATE_PROJECT", { projectId: id, action: "disconnect_repo" }, requestIp(request));
  // What is stored now, as it applies while no repo is connected (presets the connect checkbox).
  return NextResponse.json({ ok: true, githubSync: syncForRepo(parseGithubSync(stored?.githubSync), null) });
}
