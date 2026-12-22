import { Octokit } from "octokit";
import type { Prisma } from "@/generated/prisma/client";
import { writeAudit } from "@/lib/audit";
import { decryptSecret } from "@/lib/crypto";
import { buildProjectFiles } from "@/lib/export-files";
import { parseRepoUrl } from "@/lib/github-push";
import { syncErrorCode, type SyncErrorCode } from "@/lib/github-push-error";
import {
  autoSaveDecision,
  commitStage,
  parseGithubSync,
  stageCommitMessage,
  withProjectLock,
  type GithubSync,
} from "@/lib/github-sync";
import { prisma } from "@/lib/prisma";
import { stageCommits } from "@/lib/stage-commits";

const SYNC_TIMEOUT_MS = 60_000;

/** One commit per stage from the stored snapshots, optionally only the stages before `beforeOrderIndex`. */
export async function loadStageCommits(projectId: string, beforeOrderIndex?: number) {
  const snapshots = await prisma.websiteSnapshot.findMany({
    where: {
      projectStage: { projectId, ...(beforeOrderIndex !== undefined && { stage: { orderIndex: { lt: beforeOrderIndex } } }) },
    },
    distinct: ["projectStageId"],
    orderBy: { createdAt: "desc" },
    select: { codeArtifacts: true, createdAt: true, projectStage: { select: { stage: { select: { code: true, orderIndex: true } } } } },
  });
  return stageCommits(
    snapshots.map((s) => ({
      stageCode: s.projectStage.stage.code,
      orderIndex: s.projectStage.stage.orderIndex,
      createdAt: s.createdAt,
      codeArtifacts: (s.codeArtifacts ?? {}) as Record<string, string>,
    })),
  );
}

/**
 * Auto-save of a completed stage to the project's repo. Runs after the response, so it
 * never changes the stage result; the outcome lands in Project.githubSync.last and the
 * audit log. `retry` is the user's "Try again", which also runs while the switch is off.
 */
export async function runStageSync(
  projectId: string,
  userId: string,
  stage: { code: string; orderIndex: number },
  opts: { retry?: boolean } = {},
): Promise<GithubSync["last"] | null> {
  return withProjectLock(projectId, async () => {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { userId: true, githubRepo: true, githubSync: true, currentVersion: true },
    });
    if (!project || project.userId !== userId) return null;
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { githubAccessTokenEncrypted: true } });
    const sync = parseGithubSync(project.githubSync);
    const decision = autoSaveDecision({
      githubRepo: project.githubRepo,
      hasToken: Boolean(user?.githubAccessTokenEncrypted),
      sync: opts.retry ? { ...sync, auto: true } : sync,
    });
    const target = project.githubRepo ? parseRepoUrl(project.githubRepo) : null;
    if (decision === "no_repo" || decision === "off" || !target) return null;

    let code: SyncErrorCode | undefined;
    let result: { branch: string; sha: string; committed: boolean } | undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SYNC_TIMEOUT_MS);
    try {
      if (decision === "no_token" || !user?.githubAccessTokenEncrypted) {
        code = "NO_TOKEN";
      } else {
        const octokit = new Octokit({ auth: decryptSecret(user.githubAccessTokenEncrypted), request: { signal: controller.signal } });
        const { files } = await buildProjectFiles(projectId, userId);
        result = await commitStage(octokit, target, sync, {
          name: `fuse/${project.currentVersion}`,
          files,
          message: stageCommitMessage(stage),
          history: () => loadStageCommits(projectId, stage.orderIndex),
        });
      }
    } catch (err) {
      code = syncErrorCode(err);
      console.warn(`[github-sync] auto-save failed: ${code}`);
    } finally {
      clearTimeout(timer);
    }

    const last: NonNullable<GithubSync["last"]> = {
      stage: stage.code,
      at: new Date().toISOString(),
      ok: !code,
      ...(code && { code }),
      ...(result?.committed && { commitUrl: `${project.githubRepo}/commit/${result.sha}` }),
    };
    // Read again: the switch may have changed meanwhile, and a repo swapped during the job owns a fresh state.
    const now = await prisma.project.findUnique({ where: { id: projectId }, select: { githubRepo: true, githubSync: true } });
    if (now?.githubRepo === project.githubRepo) {
      const next: GithubSync = {
        ...parseGithubSync(now.githubSync),
        ...(result && { branch: result.branch, sha: result.sha }),
        last,
      };
      await prisma.project.update({ where: { id: projectId }, data: { githubSync: next as Prisma.InputJsonValue } });
    }
    await writeAudit(userId, "PUSH_GITHUB", {
      projectId,
      auto: true,
      ok: last.ok,
      stage: stage.code,
      ...(code && { code }),
      ...(result && { branch: result.branch, committed: result.committed }),
    });
    return last;
  });
}
