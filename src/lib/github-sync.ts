import type { Octokit } from "octokit";
import { z } from "zod";
import {
  defaultBranchHead,
  deleteIfEmpty,
  findOpenWorkBranch,
  prepareRepoFiles,
  openPullRequest,
  openWorkBranch,
  pushFiles,
  workBranchPattern,
} from "./github-push";
import { isNonFastForward } from "./github-push-error";

/** Project.githubSync: every field is optional and a broken one is dropped on its own, so old rows stay readable. */
export const githubSyncSchema = z
  .object({
    /** Only an explicit true pushes; undefined means the user was never asked. */
    auto: z.boolean().optional().catch(undefined),
    /** The repo `branch` and `last` belong to. */
    repo: z.string().max(300).optional().catch(undefined),
    branch: z.string().min(1).max(255).optional().catch(undefined),
    last: z
      .object({
        stage: z.string().min(1).max(50),
        at: z.string().max(40),
        ok: z.boolean(),
        code: z.string().max(40).optional().catch(undefined),
        // Rendered as a link, so only GitHub addresses survive.
        commitUrl: z.string().startsWith("https://github.com/").max(300).optional().catch(undefined),
      })
      .optional()
      .catch(undefined),
  })
  .catch({});

export type GithubSync = z.infer<typeof githubSyncSchema>;

export function parseGithubSync(raw: unknown): GithubSync {
  // The JSON round trip drops the keys a .catch() left as undefined.
  return JSON.parse(JSON.stringify(githubSyncSchema.parse(raw ?? {}))) as GithubSync;
}

/**
 * What one writer does to the column: its own keys in `set`; with `resetFor`, a different
 * (or unknown) repo first drops `branch` and `last`. `auto` is never dropped.
 * patchGithubSync (github-sync-job.ts) runs exactly this as one SQL statement.
 */
export type GithubSyncPatch = { set: GithubSync; resetFor?: string; drop?: "auto"[] };

/** Disconnecting means stop: the answer is dropped (the next connect or push asks again); repo and branch stay for the history. */
export const DISCONNECT_PATCH = (repo: string): GithubSyncPatch => ({ resetFor: repo, set: { repo }, drop: ["auto"] });

/** The connect checkbox under the notice: an explicit off stays off; nothing stored or a yes is ticked. */
export function connectAutoPreset(sync: GithubSync): boolean {
  return sync.auto !== false;
}

/** Switching the visibility picker to public unticks the pre-ticked auto-save box; private leaves the answer alone. */
export function autoSaveAfterVisibility(autoSave: boolean, visibility: "private" | "public"): boolean {
  return visibility === "public" ? false : autoSave;
}

/**
 * `projectRepo` is the project's githubRepo before the write: a row without a `repo` key
 * (written before it was stored) belongs to that repo. On a repo change a yes is dropped
 * (it was given for the other repo) unless the patch carries the user's new answer.
 */
export function mergeGithubSync(current: unknown, patch: GithubSyncPatch, projectRepo: string | null = null): GithubSync {
  const base: Record<string, unknown> =
    current && typeof current === "object" && !Array.isArray(current) ? { ...(current as Record<string, unknown>) } : {};
  const storedRepo = typeof base.repo === "string" ? base.repo : projectRepo;
  if (patch.resetFor !== undefined && storedRepo !== patch.resetFor) {
    delete base.branch;
    delete base.last;
    if (base.auto !== false) delete base.auto;
  }
  for (const key of patch.drop ?? []) delete base[key];
  return { ...base, ...patch.set } as GithubSync;
}

/** The stored state as it applies to `repoUrl`: all of it for its own repo, otherwise only an explicit off. */
export function syncForRepo(sync: GithubSync, repoUrl: string | null): GithubSync {
  if (sync.repo === undefined || sync.repo === repoUrl) return sync;
  return sync.auto === false ? { auto: false } : {};
}

export type AutoSaveDecision = "push" | "no_repo" | "ask" | "off" | "no_token";

/**
 * Pushes only after an explicit yes; a project that never answered (e.g. connected before
 * auto-save existed) is asked. `retry` is a clicked "Try again": it runs once even while
 * the switch is off, but never for a project that was not asked yet.
 */
export function autoSaveDecision(p: { githubRepo: string | null; hasToken: boolean; sync: GithubSync; retry?: boolean }): AutoSaveDecision {
  if (!p.githubRepo) return "no_repo";
  if (p.sync.auto === undefined) return "ask";
  if (!p.sync.auto && !p.retry) return "off";
  return p.hasToken ? "push" : "no_token";
}

export function stageCommitMessage(stage: { code: string; orderIndex: number }): string {
  return `stage/${stage.orderIndex + 1}-${stage.code}: ${stage.code} completed`;
}

// On globalThis so every route bundle of this process shares one lock table.
const locks: Map<string, Promise<unknown>> = ((globalThis as { __fuseGithubLocks?: Map<string, Promise<unknown>> }).__fuseGithubLocks ??= new Map());

/** One GitHub write per project at a time in this process; later jobs wait their turn. */
export function withProjectLock<T>(projectId: string, job: () => Promise<T>): Promise<T> {
  const run = (locks.get(projectId) ?? Promise.resolve()).then(job);
  const tail = run.then(
    () => undefined,
    () => undefined,
  );
  locks.set(projectId, tail);
  void tail.then(() => {
    if (locks.get(projectId) === tail) locks.delete(projectId);
  });
  return run;
}

async function headOf(octokit: Octokit, owner: string, repo: string, branch: string): Promise<string | null> {
  try {
    return (await octokit.rest.git.getRef({ owner, repo, ref: `heads/${branch}` })).data.object.sha;
  } catch (err) {
    if ((err as { status?: unknown }).status === 404) return null;
    throw err;
  }
}

/**
 * The recorded work branch while it exists, belongs to this version (`name`), is not the
 * default branch and is not merged: neither a merged pull request from its current tip
 * nor a local merge (compare default...branch is behind or identical).
 */
export async function usableRecordedBranch(
  octokit: Octokit,
  owner: string,
  repo: string,
  sync: GithubSync,
  defaultBranch: string,
  name: string,
): Promise<{ branch: string; head: string } | null> {
  const branch = sync.branch;
  if (!branch || branch === defaultBranch || !workBranchPattern(name).test(branch)) return null;
  const head = await headOf(octokit, owner, repo, branch);
  if (!head) return null;
  const closed = await octokit.rest.pulls.list({ owner, repo, state: "closed", head: `${owner}:${branch}`, per_page: 100 });
  if (closed.data.some((p) => p.merged_at && p.head.sha === head)) return null;
  const cmp = await octokit.rest.repos.compareCommitsWithBasehead({ owner, repo, basehead: `${defaultBranch}...${branch}` });
  return cmp.data.status === "behind" || cmp.data.status === "identical" ? null : { branch, head };
}

/** Whether a pull request from a FUSE branch of this version (`name`, `name-stamp`…) in this repo was merged into `base`. */
export async function mergedWorkBranchExists(octokit: Octokit, owner: string, repo: string, base: string, name: string): Promise<boolean> {
  // shortcut: reads only the newest 100 closed PRs into `base`, so a merge older than that is missed (plain name reused); paginate if repos with that many PRs use FUSE.
  const closed = await octokit.rest.pulls.list({ owner, repo, state: "closed", base, per_page: 100 });
  const ours = workBranchPattern(name);
  return closed.data.some(
    (p) => p.merged_at && p.head.repo?.full_name?.toLowerCase() === `${owner}/${repo}`.toLowerCase() && ours.test(p.head.ref),
  );
}

/** Whether a version branch was recorded (and is therefore merged or gone when it is not usable) or one was merged. */
export async function needsStampedName(
  octokit: Octokit,
  owner: string,
  repo: string,
  sync: GithubSync,
  base: string,
  name: string,
): Promise<boolean> {
  return Boolean(sync.branch && workBranchPattern(name).test(sync.branch)) || (await mergedWorkBranchExists(octokit, owner, repo, base, name));
}

/** Whether recent commits of `branch` already include FUSE stage commits (e.g. a merged auto-save branch). */
export async function hasStageCommits(octokit: Octokit, owner: string, repo: string, branch: string): Promise<boolean> {
  // shortcut: only the last 100 commits are read, paginate if stage commits sit deeper in real histories.
  const log = await octokit.rest.repos.listCommits({ owner, repo, sha: branch, per_page: 100 });
  return log.data.some((c) => c.commit.message.startsWith("stage/"));
}

/**
 * Commits on top of `head` without force, skipping a commit when the tree is unchanged.
 * A head that moved meanwhile gets one more attempt on the new head.
 */
export async function commitOnBranch(
  octokit: Octokit,
  owner: string,
  repo: string,
  branch: string,
  head: string,
  files: Record<string, string>,
  message: string,
  /** `files` already fitted to `head` by prepareRepoFiles (read before a replay); a retry fits them again at the new head. */
  prepared?: Record<string, string>,
): Promise<string> {
  let parent = head;
  for (let attempt = 0; ; attempt++) {
    try {
      const ready = attempt === 0 ? prepared : undefined;
      return await pushFiles(octokit, owner, repo, branch, parent, ready ?? files, message, {
        keepExisting: true,
        skipUnchanged: true,
        prepared: ready !== undefined,
      });
    } catch (err) {
      if (attempt > 0 || !isNonFastForward(err)) throw err;
      parent = (await octokit.rest.git.getRef({ owner, repo, ref: `heads/${branch}` })).data.object.sha;
    }
  }
}

/** Where an auto-save commits: the recorded branch, else an open FUSE pull request's branch, else a new work branch. */
async function chooseSyncBranch(
  octokit: Octokit,
  owner: string,
  repo: string,
  sync: GithubSync,
  name: string,
  now: Date,
): Promise<{ branch: string; head: string; fresh: boolean; defaultBranch: string }> {
  const defaultBranch = (await octokit.rest.repos.get({ owner, repo })).data.default_branch ?? "main";
  const recorded = await usableRecordedBranch(octokit, owner, repo, sync, defaultBranch, name);
  if (recorded) return { ...recorded, fresh: false, defaultBranch };
  const open = await findOpenWorkBranch(octokit, owner, repo, defaultBranch, name);
  if (open && open.branch !== defaultBranch) return { branch: open.branch, head: open.sha, fresh: false, defaultBranch };
  const base = await defaultBranchHead(octokit, owner, repo, defaultBranch);
  // A branch of this version was recorded but is merged or gone, or one was merged: never reuse the plain name.
  const stampedOnly = await needsStampedName(octokit, owner, repo, sync, defaultBranch, name);
  const branch = await openWorkBranch(octokit, owner, repo, { branch: defaultBranch, sha: base }, name, now, stampedOnly);
  return { branch, head: base, fresh: true, defaultBranch };
}

/**
 * Commits one completed stage to the work branch, on top of its current head and keeping
 * every other file. The first branch for a repo without stage commits gets the earlier
 * stages (`history`). Never forces, never opens a pull request, never touches the default
 * branch. A new branch that would stay empty is removed again (`branch: null`).
 */
export async function commitStage(
  octokit: Octokit,
  target: { owner: string; repo: string },
  sync: GithubSync,
  opts: {
    name: string;
    files: Record<string, string>;
    message: string;
    history: () => Promise<{ message: string; files: Record<string, string> }[]>;
    now?: Date;
  },
): Promise<{ branch: string | null; sha: string | null; committed: boolean }> {
  const { owner, repo } = target;
  const pick = await chooseSyncBranch(octokit, owner, repo, sync, opts.name, opts.now ?? new Date());
  // Snapshots need no README fitting (all repository reads run before the replay); pushFiles still filters them.
  const keep = { keepExisting: true, skipUnchanged: true, prepared: true };
  try {
    let parent = pick.head;
    // Every read of the repository happens before the first write (the replayed history).
    const files = await prepareRepoFiles(octokit, owner, repo, pick.head, opts.files);
    if (pick.fresh && !sync.branch && !(await hasStageCommits(octokit, owner, repo, pick.defaultBranch))) {
      for (const c of await opts.history()) {
        parent = await pushFiles(octokit, owner, repo, pick.branch, parent, c.files, c.message, keep);
      }
    }
    const sha = await commitOnBranch(octokit, owner, repo, pick.branch, parent, opts.files, opts.message, files);
    if (pick.fresh && sha === pick.head) {
      await deleteIfEmpty(octokit, owner, repo, pick.branch, pick.head);
      return { branch: null, sha: null, committed: false };
    }
    return { branch: pick.branch, sha, committed: sha !== pick.head };
  } catch (err) {
    if (pick.fresh) await deleteIfEmpty(octokit, owner, repo, pick.branch, pick.head);
    throw err;
  }
}

/** The open pull request from this branch, or a new one. */
export async function openOrReusePullRequest(
  octokit: Octokit,
  owner: string,
  repo: string,
  branch: string,
  base: string,
  pr: { title: string; body: string },
): Promise<string> {
  const open = await octokit.rest.pulls.list({ owner, repo, state: "open", head: `${owner}:${branch}`, base, per_page: 1 });
  return open.data[0]?.html_url ?? (await openPullRequest(octokit, owner, repo, branch, base, pr.title, pr.body));
}
