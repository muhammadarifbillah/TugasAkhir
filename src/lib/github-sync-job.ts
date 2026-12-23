import { Octokit } from "octokit";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { writeAudit } from "@/lib/audit";
import { decryptSecret } from "@/lib/crypto";
import { buildProjectFiles } from "@/lib/export-files";
import { parseRepoUrl } from "@/lib/github-push";
import { githubErrorLogLine, syncErrorCode, type SyncErrorCode } from "@/lib/github-push-error";
import {
  autoSaveDecision,
  commitStage,
  parseGithubSync,
  stageCommitMessage,
  syncForRepo,
  withProjectLock,
  type GithubSync,
  type GithubSyncPatch,
} from "@/lib/github-sync";
import { prisma } from "@/lib/prisma";
import { stageCommits } from "@/lib/stage-commits";

const SYNC_TIMEOUT_MS = 60_000;

const OBJECT_OR_EMPTY = Prisma.sql`(CASE WHEN jsonb_typeof("githubSync") = 'object' THEN "githubSync" ELSE '{}'::jsonb END)`;

/**
 * One atomic statement that changes only the patch's keys, so concurrent writers (the job,
 * the switch, connect, manual push) never undo each other. Mirrors mergeGithubSync.
 * `whenRepo`: only while the project is still connected to that repo. `githubRepo`: also
 * sets the column in the same statement. Returns the number of rows changed.
 */
export async function patchGithubSync(
  projectId: string,
  patch: GithubSyncPatch,
  opts: { whenRepo?: string; githubRepo?: string | null; onlyIfUnset?: boolean } = {},
  db: Pick<PrismaClient, "$executeRaw"> = prisma,
): Promise<number> {
  // In SET, "githubRepo" is the value before this statement: a row without `repo` belongs to it.
  // A repo change drops branch, last and a yes; only an explicit false survives (mergeGithubSync).
  const base =
    patch.resetFor !== undefined
      ? Prisma.sql`(CASE WHEN COALESCE(${OBJECT_OR_EMPTY}->>'repo', "githubRepo") IS DISTINCT FROM ${patch.resetFor}
          THEN (${OBJECT_OR_EMPTY} - 'branch' - 'last' - 'auto') || (CASE WHEN ${OBJECT_OR_EMPTY}->'auto' = 'false'::jsonb THEN '{"auto":false}'::jsonb ELSE '{}'::jsonb END)
          ELSE ${OBJECT_OR_EMPTY} END)`
      : OBJECT_OR_EMPTY;
  // patch.drop (only 'auto' today) removes keys before the new ones are added, as in mergeGithubSync.
  const dropped = patch.drop?.includes("auto") ? Prisma.sql`(${base} - 'auto')` : base;
  const json = JSON.stringify(patch.set);
  // Connecting or disconnecting a repo is a project change, so it bumps updatedAt like a Prisma update
  // would; TIMESTAMP(3) holds UTC there, so the session time zone must not leak in.
  const setRepo =
    opts.githubRepo !== undefined
      ? Prisma.sql`, "githubRepo" = ${opts.githubRepo}, "updatedAt" = now() AT TIME ZONE 'UTC'`
      : Prisma.empty;
  const whenRepo = opts.whenRepo !== undefined ? Prisma.sql` AND "githubRepo" = ${opts.whenRepo}` : Prisma.empty;
  const unset =
    opts.onlyIfUnset && opts.githubRepo ? Prisma.sql` AND ("githubRepo" IS NULL OR "githubRepo" = ${opts.githubRepo})` : Prisma.empty;
  return db.$executeRaw`UPDATE projects SET "githubSync" = ${dropped} || ${json}::jsonb${setRepo} WHERE id = ${projectId}${whenRepo}${unset}`;
}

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
    const repoUrl = project.githubRepo;
    // A yes, branch or result recorded for another repo means nothing here.
    const current = syncForRepo(parseGithubSync(project.githubSync), repoUrl);
    const decision = autoSaveDecision({
      githubRepo: repoUrl,
      hasToken: Boolean(user?.githubAccessTokenEncrypted),
      sync: current,
      retry: opts.retry,
    });
    const target = repoUrl ? parseRepoUrl(repoUrl) : null;
    if (decision !== "push" && decision !== "no_token") return null;
    if (!repoUrl || !target) return null;

    let code: SyncErrorCode | undefined;
    let result: Awaited<ReturnType<typeof commitStage>> | undefined;
    if (decision === "no_token" || !user?.githubAccessTokenEncrypted) {
      code = "NO_TOKEN";
    } else {
      // Recorded before the first GitHub call: a job cut off by a restart shows as unfinished, not as the previous result.
      await patchGithubSync(
        projectId,
        { resetFor: repoUrl, set: { repo: repoUrl, last: { stage: stage.code, at: new Date().toISOString(), ok: false, code: "PENDING" } } },
        { whenRepo: repoUrl },
      );
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), SYNC_TIMEOUT_MS);
      try {
        const octokit = new Octokit({ auth: decryptSecret(user.githubAccessTokenEncrypted), request: { signal: controller.signal } });
        const { files } = await buildProjectFiles(projectId, userId);
        result = await commitStage(octokit, target, current, {
          name: `fuse/${project.currentVersion}`,
          files,
          message: stageCommitMessage(stage),
          history: () => loadStageCommits(projectId, stage.orderIndex),
        });
      } catch (err) {
        code = syncErrorCode(err);
        console.warn(`[github-sync] auto-save failed: ${githubErrorLogLine(err)}`);
      } finally {
        clearTimeout(timer);
      }
    }

    const last: NonNullable<GithubSync["last"]> = {
      stage: stage.code,
      at: new Date().toISOString(),
      ok: !code,
      ...(code && { code }),
      ...(result?.committed && result.sha && { commitUrl: `${repoUrl}/commit/${result.sha}` }),
    };
    // Only this job's keys, and only while the same repo is connected; the user's switch is never touched.
    await patchGithubSync(
      projectId,
      { resetFor: repoUrl, set: { repo: repoUrl, last, ...(result?.branch && { branch: result.branch }) } },
      { whenRepo: repoUrl },
    );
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
