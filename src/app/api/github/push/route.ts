import { NextResponse } from "next/server";
import { z } from "zod";
import { Octokit } from "octokit";
import { auth } from "@/auth";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { prepareRepoFiles, pushFiles, pushViaPullRequest, resolveTarget } from "@/lib/github-push";
import { connectErrorCode, githubErrorLogLine, githubPushError } from "@/lib/github-push-error";
import {
  commitOnBranch,
  hasStageCommits,
  needsStampedName,
  openOrReusePullRequest,
  parseGithubSync,
  syncForRepo,
  usableRecordedBranch,
  withProjectLock,
  type GithubSync,
} from "@/lib/github-sync";
import { loadStageCommits, patchGithubSync } from "@/lib/github-sync-job";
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
  const userId = session.user.id;

  // A push can create repos and commits; keep it tight per user.
  if (rateLimited(`push:${userId}`, 5, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) return raw.response;
  const parsed = bodySchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid payload" }, { status: 400 });
  }
  const { projectId, repoName, visibility, commitMessage, pat, existingRepoUrl } = parsed.data;

  const user = await prisma.user.findUnique({ where: { id: userId } });
  const patProvided = Boolean(pat && pat.trim());

  let token: string;
  if (patProvided) {
    token = pat!.trim();
  } else if (user?.githubAccessTokenEncrypted) {
    try {
      token = decryptSecret(user.githubAccessTokenEncrypted);
    } catch {
      return NextResponse.json({ error: "Failed to decrypt GitHub token.", code: "NO_TOKEN" }, { status: 500 });
    }
  } else {
    return NextResponse.json(
      { error: "GitHub account not linked and no Personal Access Token provided. Paste a PAT in the panel below: classic needs repo + workflow scopes; fine-grained needs Contents + Workflows + Pull requests (read/write).", code: "NO_TOKEN" },
      { status: 400 },
    );
  }

  let hasWorkflows = false;
  try {
    // An auto-save of this project may be running; wait for it so both build on the same branch head.
    return await withProjectLock(projectId, async () => {
      const { project, files, secretsDropped } = await buildProjectFiles(projectId, userId);
      hasWorkflows = Object.keys(files).some((path) => path.startsWith(".github/workflows/"));
      const octokit = new Octokit({ auth: token });

      const me = await octokit.rest.users.getAuthenticated();

      // Persist the PAT encrypted so future pushes don't require re-pasting it.
      if (patProvided) {
        await prisma.user.update({
          where: { id: userId },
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
        let parent = baseSha;
        for (const commit of await loadStageCommits(projectId)) {
          // Snapshots need no README fitting (all repository reads ran before this loop); pushFiles still filters them.
          parent = await pushFiles(octokit, target.owner, target.repo, branch, parent, commit.files, commit.message, {
            keepExisting: true,
            prepared: true,
          });
        }
        return parent;
      };
      // The recorded branch belongs to the repo it was recorded for; another target starts without it.
      const sameRepo = project.githubRepo === target.repoUrl;
      const stored = parseGithubSync(project.githubSync);
      // A row without `repo` belongs to the project's current repo.
      const sync: GithubSync = stored.repo === undefined && !sameRepo ? {} : syncForRepo(stored, target.repoUrl);
      let work: { branch: string } | undefined;
      if (target.created || !target.baseSha) {
        const parent = await replay(target.branch, target.baseSha);
        await pushFiles(octokit, target.owner, target.repo, target.branch, parent, files, message);
      } else {
        const pr = {
          title: `FUSE ${project.currentVersion}: security deliverables`,
          body: `Generated by FUSE (${project.currentVersion}). Review the changes before merging; files not listed in this PR were left untouched.`,
        };
        // The auto-saved branch already holds the stage commits: continue it so its PR shows that history.
        const name = `fuse/${project.currentVersion}`;
        const recorded = await usableRecordedBranch(octokit, target.owner, target.repo, sync, target.branch, name);
        if (recorded) {
          await commitOnBranch(octokit, target.owner, target.repo, recorded.branch, recorded.head, files, message);
          work = { branch: recorded.branch };
          prUrl = await openOrReusePullRequest(octokit, target.owner, target.repo, recorded.branch, target.branch, pr);
        } else {
          // After a merge (branch kept or deleted by GitHub) the plain name is never reused.
          // (needsStampedName = a recorded version branch, or mergedWorkBranchExists for this version.)
          const stampedOnly = await needsStampedName(octokit, target.owner, target.repo, sync, target.branch, name);
          prUrl = await pushViaPullRequest(
            octokit,
            { owner: target.owner, repo: target.repo, branch: target.branch, baseSha: target.baseSha },
            name,
            pr,
            async (branch, parent, fresh) => {
              // Every read of the repository happens before the first write (the replayed stages).
              const ready = await prepareRepoFiles(octokit, target.owner, target.repo, parent, files);
              // Stage commits already on the default branch (a merged auto-save branch) are not replayed again.
              const head =
                fresh && !sync.branch && !(await hasStageCommits(octokit, target.owner, target.repo, target.branch))
                  ? await replay(branch, parent)
                  : parent;
              await pushFiles(octokit, target.owner, target.repo, branch, head, ready, message, { keepExisting: true, prepared: true });
              work = { branch };
            },
            new Date(),
            stampedOnly,
          );
        }
      }
      const repoUrl = target.repoUrl;
      // The first pushed repo, new or typed in, becomes the project's repo so later pushes reuse its PR,
      // and auto-save continues the branch this push used. `auto` is not touched: this screen asks nothing.
      // A first repo is recorded only while githubRepo is still NULL (or already this repo) at write time.
      if (!project.githubRepo || sameRepo) {
        await patchGithubSync(
          projectId,
          { resetFor: repoUrl, set: { repo: repoUrl, ...(work && { branch: work.branch }) } },
          sameRepo ? { whenRepo: repoUrl } : { githubRepo: repoUrl, onlyIfUnset: true },
        );
      }
      const stored2 = await prisma.project.findUnique({ where: { id: projectId }, select: { githubRepo: true, githubSync: true } });

      await prisma.deliverable.create({
        data: {
          projectId,
          type: "github_repo",
          title: `${repoToUse ? `Pushed to` : `Created`} ${target.owner}/${target.repo}`,
          githubRepoUrl: repoUrl,
          version: project.currentVersion,
        },
      });

      await writeAudit(userId, "PUSH_GITHUB", { projectId, repo: repoUrl }, requestIp(request));

      return NextResponse.json({
        ok: true,
        repoUrl,
        owner: target.owner,
        repo: target.repo,
        ...(prUrl && { prUrl }),
        // The project's repo and its stored auto-save state, so the panel mirrors what was saved.
        githubRepo: stored2?.githubRepo ?? null,
        githubSync: syncForRepo(parseGithubSync(stored2?.githubSync), stored2?.githubRepo ?? null),
        ...(secretsDropped.length > 0 && {
          warning: `Secret files were not pushed: ${secretsDropped.join(", ")}`,
        }),
      });
    });
  } catch (err) {
    console.error(`[api/github/push] ${githubErrorLogLine(err)}`);
    return NextResponse.json(
      { error: githubPushError(err, { hasWorkflows }), code: connectErrorCode(err) },
      { status: 400 },
    );
  }
}
