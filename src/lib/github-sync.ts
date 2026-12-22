import type { Octokit } from "octokit";
import { z } from "zod";
import { deleteIfEmpty, findOpenWorkBranch, openPullRequest, openWorkBranch, pushFiles } from "./github-push";
import { isNonFastForward } from "./github-push-error";

/** Project.githubSync: every field is optional and a broken one is dropped on its own, so old rows stay readable. */
export const githubSyncSchema = z
  .object({
    auto: z.boolean().optional().catch(undefined),
    branch: z.string().min(1).max(255).optional().catch(undefined),
    sha: z.string().min(1).max(100).optional().catch(undefined),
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

export type AutoSaveDecision = "push" | "no_repo" | "off" | "no_token";

/** Auto-save is on by default once a repo is connected; the per-project switch wins over a missing token. */
export function autoSaveDecision(p: { githubRepo: string | null; hasToken: boolean; sync: GithubSync }): AutoSaveDecision {
  if (!p.githubRepo) return "no_repo";
  if (p.sync.auto === false) return "off";
  return p.hasToken ? "push" : "no_token";
}

export function stageCommitMessage(stage: { code: string; orderIndex: number }): string {
  return `stage/${stage.orderIndex + 1}-${stage.code}: ${stage.code} completed`;
}

/** A recorded branch belongs to one repo; another repo starts clean but keeps an explicit "off". */
export function resetSyncForRepo(sync: GithubSync): GithubSync {
  return sync.auto === false ? { auto: false } : {};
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

/** The recorded work branch while it still exists, is not the default branch and no pull request from it was merged. */
export async function usableRecordedBranch(
  octokit: Octokit,
  owner: string,
  repo: string,
  sync: GithubSync,
  defaultBranch: string,
): Promise<{ branch: string; head: string } | null> {
  const branch = sync.branch;
  if (!branch || branch === defaultBranch) return null;
  const head = await headOf(octokit, owner, repo, branch);
  if (!head) return null;
  const closed = await octokit.rest.pulls.list({ owner, repo, state: "closed", head: `${owner}:${branch}`, per_page: 100 });
  return closed.data.some((p) => p.merged_at) ? null : { branch, head };
}

/** Where an auto-save commits: the recorded branch, else an open FUSE pull request's branch, else a new work branch. */
async function chooseSyncBranch(
  octokit: Octokit,
  owner: string,
  repo: string,
  sync: GithubSync,
  name: string,
  now: Date,
): Promise<{ branch: string; head: string; fresh: boolean }> {
  const defaultBranch = (await octokit.rest.repos.get({ owner, repo })).data.default_branch ?? "main";
  const recorded = await usableRecordedBranch(octokit, owner, repo, sync, defaultBranch);
  if (recorded) return { ...recorded, fresh: false };
  const open = await findOpenWorkBranch(octokit, owner, repo, defaultBranch, name);
  if (open && open.branch !== defaultBranch) return { branch: open.branch, head: open.sha, fresh: false };
  const base = (await octokit.rest.git.getRef({ owner, repo, ref: `heads/${defaultBranch}` })).data.object.sha;
  const branch = await openWorkBranch(octokit, owner, repo, { branch: defaultBranch, sha: base }, name, now);
  return { branch, head: base, fresh: true };
}

/**
 * Commits one completed stage to the work branch, on top of its current head and keeping
 * every other file. The first branch for a repo gets the earlier stages (`history`). Never forces,
 * never opens a pull request, never touches the default branch.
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
): Promise<{ branch: string; sha: string; committed: boolean }> {
  const { owner, repo } = target;
  const pick = await chooseSyncBranch(octokit, owner, repo, sync, opts.name, opts.now ?? new Date());
  const keep = { keepExisting: true, skipUnchanged: true };
  try {
    let parent = pick.head;
    let made = false;
    // Only a repo that never got stage commits gets the earlier stages; after a merge they are already there.
    if (pick.fresh && !sync.branch) {
      for (const c of await opts.history()) {
        const next = await pushFiles(octokit, owner, repo, pick.branch, parent, c.files, c.message, keep);
        made ||= next !== parent;
        parent = next;
      }
    }
    for (let attempt = 0; ; attempt++) {
      try {
        const sha = await pushFiles(octokit, owner, repo, pick.branch, parent, opts.files, opts.message, keep);
        return { branch: pick.branch, sha, committed: made || sha !== parent };
      } catch (err) {
        if (attempt > 0 || !isNonFastForward(err)) throw err;
        // Somebody pushed meanwhile: build once more on the new head.
        parent = (await octokit.rest.git.getRef({ owner, repo, ref: `heads/${pick.branch}` })).data.object.sha;
      }
    }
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
