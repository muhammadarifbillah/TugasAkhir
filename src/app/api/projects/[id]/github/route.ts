import { NextResponse } from "next/server";
import { z } from "zod";
import { Octokit } from "octokit";
import { auth } from "@/auth";
import { decryptSecret } from "@/lib/crypto";
import { parseRepoUrl, resolveTarget } from "@/lib/github-push";
import { githubPushError, githubPushErrorCode } from "@/lib/github-push-error";
import { parseGithubSync, resetSyncForRepo } from "@/lib/github-sync";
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
  const project = await prisma.project.findUnique({ where: { id }, select: { userId: true, name: true, githubRepo: true, githubSync: true } });
  if (!project || project.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) return raw.response;
  const parsed = bodySchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid payload" }, { status: 400 });
  }
  const { existingRepoUrl, repoName, visibility } = parsed.data;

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
    await prisma.project.update({
      where: { id },
      data: {
        githubRepo: target.repoUrl,
        // Reconnecting the same repo keeps its work branch.
        ...(target.repoUrl !== project.githubRepo && { githubSync: resetSyncForRepo(parseGithubSync(project.githubSync)) }),
      },
    });
    await writeAudit(
      session.user.id,
      "UPDATE_PROJECT",
      { projectId: id, action: "connect_repo", repo: target.repoUrl, created: target.created },
      requestIp(request),
    );
    return NextResponse.json({ ok: true, githubRepo: target.repoUrl, created: target.created });
  } catch (err) {
    console.error("[api/projects/github]", err);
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
  const project = await prisma.project.findUnique({ where: { id }, select: { userId: true, githubSync: true } });
  if (!project || project.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.project.update({
    where: { id },
    data: { githubRepo: null, githubSync: resetSyncForRepo(parseGithubSync(project.githubSync)) },
  });
  await writeAudit(session.user.id, "UPDATE_PROJECT", { projectId: id, action: "disconnect_repo" }, requestIp(request));
  return NextResponse.json({ ok: true });
}
