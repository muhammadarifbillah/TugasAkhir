import { NextResponse } from "next/server";
import { z } from "zod";
import { Octokit } from "octokit";
import { auth } from "@/auth";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { pushFiles, pushViaPullRequest, resolveTarget } from "@/lib/github-push";
import { stageCommits } from "@/lib/stage-commits";
import { githubPushError, githubPushErrorCode } from "@/lib/github-push-error";
import { requestIp, writeAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { buildProjectFiles } from "@/lib/export-files";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { parseJsonBody } from "@/lib/http";
import { rateLimited } from "@/lib/rate-limit";

const bodySchema = z.object({
  projectId: z.string().min(1),
  repoName: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-zA-Z0-9._-]+$/, "Invalid repository name"),
  visibility: z.enum(["public", "private"]).default("private"),
  commitMessage: z.string().max(200).optional(),
  pat: z.string().min(1).max(200).optional(),
  existingRepoUrl: z.string().url().optional(),
});

export async function POST(request: Request) {
  const csrfError = await validateCsrfRequest(request, "/api/github/push");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // A push can create repos and commits; keep it tight per user.
  if (rateLimited(`push:${session.user.id}`, 5, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) return raw.response;
  const parsed = bodySchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid payload" }, { status: 400 });
  }
  const { projectId, repoName, visibility, commitMessage, pat, existingRepoUrl } = parsed.data;

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  const patProvided = Boolean(pat && pat.trim());

  let token: string;
  if (patProvided) {
    token = pat!.trim();
  } else if (user?.githubAccessTokenEncrypted) {
    try {
      token = decryptSecret(user.githubAccessTokenEncrypted);
    } catch {
      return NextResponse.json({ error: "Failed to decrypt GitHub token." }, { status: 500 });
    }
  } else {
    return NextResponse.json(
      { error: "GitHub account not linked and no Personal Access Token provided. Paste a PAT in the panel below: classic needs repo + workflow scopes; fine-grained needs Contents + Workflows + Pull requests (read/write)." },
      { status: 400 },
    );
  }

  let hasWorkflows = false;
  try {
    const { project, files, secretsDropped } = await buildProjectFiles(projectId, session.user.id);
    hasWorkflows = Object.keys(files).some((path) => path.startsWith(".github/workflows/"));
    const octokit = new Octokit({ auth: token });

    const me = await octokit.rest.users.getAuthenticated();

    // Persist the PAT encrypted so future pushes don't require re-pasting it.
    if (patProvided) {
      await prisma.user.update({
        where: { id: session.user.id },
        data: {
          githubAccessTokenEncrypted: encryptSecret(token),
          githubUsername: me.data.login,
          githubAvatarUrl: me.data.avatar_url,
        },
      });
    }

    // A repo saved on the project is the default target, so later pushes go through a PR.
    const repoToUse = existingRepoUrl ?? project.githubRepo ?? undefined;
    const target = await resolveTarget(octokit, {
      existingRepoUrl: repoToUse,
      repoName,
      visibility,
      projectName: project.name,
    });

    const message =
      commitMessage?.trim() || `feat: ${target.created ? `initial release` : `update`} ${project.currentVersion} via FUSE`;

    // An existing repo is never overwritten: push to a work branch on top of its tree and open a PR.
    let prUrl: string | undefined;
    // Only a fresh repo or fresh work branch gets the per-stage history replayed; a reused branch gets one commit.
    const replay = async (branch: string, baseSha: string | null) => {
      const snapshots = await prisma.websiteSnapshot.findMany({
        where: { projectStage: { projectId } },
        distinct: ["projectStageId"],
        orderBy: { createdAt: "desc" },
        select: { codeArtifacts: true, createdAt: true, projectStage: { select: { stage: { select: { code: true, orderIndex: true } } } } },
      });
      let parent = baseSha;
      for (const commit of stageCommits(
        snapshots.map((s) => ({
          stageCode: s.projectStage.stage.code,
          orderIndex: s.projectStage.stage.orderIndex,
          createdAt: s.createdAt,
          codeArtifacts: (s.codeArtifacts ?? {}) as Record<string, string>,
        })),
      )) {
        parent = await pushFiles(octokit, target.owner, target.repo, branch, parent, commit.files, commit.message, {
          keepExisting: true,
        });
      }
      return parent;
    };
    if (target.created || !target.baseSha) {
      const parent = await replay(target.branch, target.baseSha);
      await pushFiles(octokit, target.owner, target.repo, target.branch, parent, files, message);
    } else {
      prUrl = await pushViaPullRequest(
        octokit,
        { owner: target.owner, repo: target.repo, branch: target.branch, baseSha: target.baseSha },
        `fuse/${project.currentVersion}`,
        {
          title: `FUSE ${project.currentVersion}: security deliverables`,
          body: `Generated by FUSE (${project.currentVersion}). Review the changes before merging; files not listed in this PR were left untouched.`,
        },
        async (branch, parent, fresh) => {
          const head = fresh ? await replay(branch, parent) : parent;
          await pushFiles(octokit, target.owner, target.repo, branch, head, files, message, { keepExisting: true });
        },
      );
    }
    const repoUrl = target.repoUrl;
    // The first pushed repo, new or typed in, becomes the project's repo so later pushes reuse its PR.
    if (!project.githubRepo) {
      await prisma.project.update({ where: { id: projectId }, data: { githubRepo: target.repoUrl } });
    }

    await prisma.deliverable.create({
      data: {
        projectId,
        type: "github_repo",
        title: `${repoToUse ? `Pushed to` : `Created`} ${target.owner}/${target.repo}`,
        githubRepoUrl: repoUrl,
        version: project.currentVersion,
      },
    });

    await writeAudit(session.user.id, "PUSH_GITHUB", { projectId, repo: repoUrl }, requestIp(request));

    return NextResponse.json({
      ok: true,
      repoUrl,
      owner: target.owner,
      repo: target.repo,
      ...(prUrl && { prUrl }),
      ...(secretsDropped.length > 0 && {
        warning: `Secret files were not pushed: ${secretsDropped.join(", ")}`,
      }),
    });
  } catch (err) {
    console.error("[api/github/push]", err);
    return NextResponse.json(
      { error: githubPushError(err, { hasWorkflows }), code: githubPushErrorCode(err) },
      { status: 400 },
    );
  }
}
