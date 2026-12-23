import type { Octokit } from "octokit";
import { filterExportFiles } from "@/lib/artifact-paths";
import {
  DEFAULT_ENV_EXAMPLE,
  FUSE_README_MARK,
  WORKFLOW_REPLACED,
  isUneditedFuseReadme,
  markWorkflowReplaced,
  withFuseReadmeSection,
} from "@/lib/docs";

/** Parses https://github.com/owner/repo (optional ".git" / trailing slash); null for anything else. */
export function parseRepoUrl(url: string): { owner: string; repo: string } | null {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (parsed.hostname !== "github.com" && parsed.hostname !== "www.github.com") return null;
  const [owner, repo] = parsed.pathname.replace(/^\/+|\/+$/g, "").replace(/\.git$/, "").split("/");
  return owner && repo ? { owner, repo } : null;
}

/** Resolves where to push: either an existing repo (owner/repo) or a freshly created one. */
export async function resolveTarget(
  octokit: Octokit,
  opts: {
    existingRepoUrl?: string;
    repoName: string;
    visibility: string;
    projectName: string;
  },
  waitMs = 1000,
): Promise<{ owner: string; repo: string; branch: string; baseSha: string | null; repoUrl: string; created: boolean }> {
  if (opts.existingRepoUrl?.trim()) {
    const parsed = parseRepoUrl(opts.existingRepoUrl);
    if (!parsed) throw new Error("Invalid GitHub repository URL.");
    const { owner, repo } = parsed;
    const info = await octokit.rest.repos.get({ owner, repo });
    const branch = info.data.default_branch ?? "main";
    const baseSha = await defaultBranchHead(octokit, owner, repo, branch);
    return { owner, repo, branch, baseSha, repoUrl: info.data.html_url, created: false };
  }

  const me = await octokit.rest.users.getAuthenticated();
  // The Git database API answers 409 on an empty repository, so let GitHub create the
  // first commit and build on top of it.
  const created = await octokit.rest.repos.createForAuthenticatedUser({
    name: opts.repoName,
    private: opts.visibility === "private",
    auto_init: true,
    description: `${opts.projectName} — generated with FUSE (NIST SP 800-218 / ISO 27001:2022).`,
  });
  const owner = created.data.owner?.login ?? me.data.login;
  const repo = created.data.name;
  const branch = created.data.default_branch ?? "main";
  return {
    owner,
    repo,
    branch,
    baseSha: await initialHead(octokit, owner, repo, branch, waitMs),
    repoUrl: created.data.html_url,
    created: true,
  };
}

/** An existing repository without any commit: the Git database API cannot build on it. */
export class RepoEmptyError extends Error {
  name = "RepoEmptyError";
  status = 409;
  constructor() {
    super("The repository has no commits yet.");
  }
}

/** Head of an existing repository's default branch; GitHub answers 409 while the repository is empty. */
export async function defaultBranchHead(octokit: Octokit, owner: string, repo: string, branch: string): Promise<string> {
  try {
    return (await octokit.rest.git.getRef({ owner, repo, ref: `heads/${branch}` })).data.object.sha;
  } catch (err) {
    if ((err as { status?: unknown }).status === 409) throw new RepoEmptyError();
    throw err;
  }
}

/** A just-created repository answers 404/409 until GitHub finishes initialising it. */
async function initialHead(octokit: Octokit, owner: string, repo: string, branch: string, waitMs: number) {
  for (let attempt = 1; ; attempt++) {
    try {
      const ref = await octokit.rest.git.getRef({ owner, repo, ref: `heads/${branch}` });
      return ref.data.object.sha;
    } catch (err) {
      const status = (err as { status?: unknown }).status;
      if (attempt >= 10 || (status !== 404 && status !== 409)) throw err;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
}

const UNREADABLE = Symbol("unreadable");
const WORKFLOW = ".github/workflows/security.yml";

/**
 * A file of the repository at `ref`: its text, null when there is none, UNREADABLE when the
 * contents API sends no content (files over 1 MB come with encoding "none"). Any other error
 * is thrown, so nothing is overwritten blindly.
 */
async function readRepoFile(
  octokit: Octokit,
  owner: string,
  repo: string,
  ref: string,
  path: string,
): Promise<string | null | typeof UNREADABLE> {
  try {
    const { data } = await octokit.rest.repos.getContent({ owner, repo, path, ref });
    if (Array.isArray(data) || data.type !== "file") return null;
    if (!("encoding" in data) || data.encoding !== "base64" || typeof data.content !== "string") return UNREADABLE;
    return Buffer.from(data.content, "base64").toString("utf8");
  } catch (err) {
    if ((err as { status?: unknown }).status === 404) return null;
    throw err;
  }
}

/** Names of the files at the repository root at `ref`. */
async function repoRootNames(octokit: Octokit, owner: string, repo: string, ref: string): Promise<string[]> {
  try {
    const { data } = await octokit.rest.repos.getContent({ owner, repo, path: "", ref });
    return Array.isArray(data) ? data.map((entry) => entry.name) : [];
  } catch (err) {
    if ((err as { status?: unknown }).status === 404) return [];
    throw err;
  }
}

/**
 * Fits the export to an existing repository at `ref`; read once, before any write of a push.
 * FUSE writes README.md and .env.example only because the project has none, so the repository's
 * own ones win: its README gets the FUSE block (an unedited README FUSE wrote earlier is simply
 * refreshed), a README under another name or one too large to read stays untouched, and its
 * .env.example is left out of the tree (base_tree keeps it). The FUSE text says so when the
 * push replaces a different security.yml.
 */
export async function prepareRepoFiles(
  octokit: Octokit,
  owner: string,
  repo: string,
  ref: string,
  files: Record<string, string>,
): Promise<Record<string, string>> {
  const readme = files["README.md"];
  const fallbackReadme = readme?.startsWith(FUSE_README_MARK) === true;
  const fallbackEnv = files[".env.example"] === DEFAULT_ENV_EXAMPLE;
  const checkWorkflow = readme !== undefined && files[WORKFLOW] !== undefined;
  if (!fallbackReadme && !fallbackEnv && !checkWorkflow) return files;

  const names = fallbackReadme || fallbackEnv ? await repoRootNames(octokit, owner, repo, ref) : [];
  const repoReadme = fallbackReadme && names.includes("README.md") ? await readRepoFile(octokit, owner, repo, ref, "README.md") : null;
  const repoWorkflow = checkWorkflow ? await readRepoFile(octokit, owner, repo, ref, WORKFLOW) : null;
  const replaced = repoWorkflow !== null && repoWorkflow !== files[WORKFLOW];

  const out = { ...files };
  if (fallbackReadme) {
    if (repoReadme === UNREADABLE) delete out["README.md"];
    else if (typeof repoReadme === "string" && !isUneditedFuseReadme(repoReadme)) {
      out["README.md"] = withFuseReadmeSection(repoReadme, replaced || readme.includes(WORKFLOW_REPLACED));
    } else if (repoReadme === null && names.some((n) => /^readme(\.|$)/i.test(n))) delete out["README.md"];
    else if (replaced) out["README.md"] = markWorkflowReplaced(readme);
  } else if (readme !== undefined && replaced && readme.includes("<!-- FUSE:BEGIN -->")) {
    out["README.md"] = markWorkflowReplaced(readme);
  }
  if (fallbackEnv && names.includes(".env.example")) delete out[".env.example"];
  return out;
}

export async function pushFiles(
  octokit: Octokit,
  owner: string,
  repo: string,
  branch: string,
  baseSha: string | null,
  files: Record<string, string>,
  message: string,
  /** prepared: the caller already ran prepareRepoFiles (before replaying stage commits). */
  opts: { keepExisting?: boolean; skipUnchanged?: boolean; prepared?: boolean } = {},
): Promise<string> {
  // Last gate for every Git write (push, auto-save, replayed stages): no secret file, no raw env template.
  files = filterExportFiles(files).files;
  if (opts.keepExisting && baseSha && !opts.prepared) files = await prepareRepoFiles(octokit, owner, repo, baseSha, files);
  const treeItems = Object.entries(files).map(([path, content]) => ({
    path,
    mode: "100644" as const,
    type: "blob" as const,
    content,
  }));

  // With base_tree the new tree only adds/overwrites these paths; the owner's other files stay.
  let baseTree: string | undefined;
  if (opts.keepExisting && baseSha) {
    baseTree = (await octokit.rest.git.getCommit({ owner, repo, commit_sha: baseSha })).data.tree.sha;
  }
  const tree = await octokit.rest.git.createTree({ owner, repo, tree: treeItems, base_tree: baseTree });
  // Trees are content-addressed: the same SHA means these files change nothing, so the head stays.
  if (opts.skipUnchanged && baseTree && baseSha && tree.data.sha === baseTree) return baseSha;
  const commit = await octokit.rest.git.createCommit({
    owner,
    repo,
    message,
    tree: tree.data.sha,
    parents: baseSha ? [baseSha] : [],
  });
  const sha = commit.data.sha;
  await octokit.rest.git.updateRef({ owner, repo, ref: `heads/${branch}`, sha });
  return sha;
}

/**
 * Creates refs/heads/<name>; when taken, <name>-<YYYYMMDD-HHmm> (UTC), then that
 * stamp with -2, -3 … Never touches an existing ref.
 */
export async function openWorkBranch(
  octokit: Octokit,
  owner: string,
  repo: string,
  base: { branch: string; sha: string },
  name: string,
  now: Date = new Date(),
  /** Skip the plain name, e.g. after its branch was merged: a reused name would look merged again. */
  stampedOnly = false,
): Promise<string> {
  const stamped = `${name}-${now.toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "-")}`;
  for (let attempt = stampedOnly ? 1 : 0; ; attempt++) {
    const candidate = attempt === 0 ? name : attempt === 1 ? stamped : `${stamped}-${attempt}`;
    try {
      await octokit.rest.git.createRef({ owner, repo, ref: `refs/heads/${candidate}`, sha: base.sha });
      return candidate;
    } catch (err) {
      const { status, message } = err as { status?: unknown; message?: unknown };
      // Without a cap, only a taken name may continue; other 422s (e.g. a bad SHA) would loop forever.
      if (status !== 422 || (attempt > 0 && !/already exists/i.test(String(message)))) throw err;
    }
  }
}

/** <name>, <name>-N or <name>-<stamp>[-N]: the branches openWorkBranch creates for this name. */
export function workBranchPattern(name: string): RegExp {
  return new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(-\\d{8}-\\d{4})?(-\\d+)?$`);
}

/** The open pull request from a FUSE work branch (<name>, <name>-N or <name>-<stamp>[-N]) of this repo into base, if any. */
export async function findOpenWorkBranch(
  octokit: Octokit,
  owner: string,
  repo: string,
  base: string,
  name: string,
): Promise<{ branch: string; sha: string; prUrl: string } | null> {
  // shortcut: only the first 100 open PRs are searched, paginate if repos with more open PRs show up.
  const pulls = await octokit.rest.pulls.list({ owner, repo, state: "open", base, per_page: 100 });
  const ours = workBranchPattern(name);
  const pr = pulls.data.find(
    (p) => p.head.repo?.full_name?.toLowerCase() === `${owner}/${repo}`.toLowerCase() && ours.test(p.head.ref),
  );
  return pr ? { branch: pr.head.ref, sha: pr.head.sha, prUrl: pr.html_url } : null;
}

/**
 * Pushes to an existing repo through a pull request: on top of the open FUSE
 * work branch when there is one (its PR is kept), otherwise on a new branch
 * with a new PR. `commit` receives the branch, its parent and whether it is new.
 */
export async function pushViaPullRequest(
  octokit: Octokit,
  target: { owner: string; repo: string; branch: string; baseSha: string },
  name: string,
  pr: { title: string; body: string },
  commit: (branch: string, parent: string, fresh: boolean) => Promise<unknown>,
  now: Date = new Date(),
  stampedOnly = false,
): Promise<string> {
  const { owner, repo } = target;
  const open = await findOpenWorkBranch(octokit, owner, repo, target.branch, name);
  if (open) {
    await commit(open.branch, open.sha, false);
    return open.prUrl;
  }
  const branch = await openWorkBranch(octokit, owner, repo, { branch: target.branch, sha: target.baseSha }, name, now, stampedOnly);
  try {
    await commit(branch, target.baseSha, true);
    return await openPullRequest(octokit, owner, repo, branch, target.branch, pr.title, pr.body);
  } catch (err) {
    await deleteIfEmpty(octokit, owner, repo, branch, target.baseSha);
    throw err;
  }
}

/** Deletes a branch this push created only while it still points at its base; any doubt keeps it. */
export async function deleteIfEmpty(octokit: Octokit, owner: string, repo: string, branch: string, baseSha: string) {
  try {
    const ref = await octokit.rest.git.getRef({ owner, repo, ref: `heads/${branch}` });
    if (ref.data.object.sha === baseSha) await octokit.rest.git.deleteRef({ owner, repo, ref: `heads/${branch}` });
  } catch {
    // The push error is what the user needs to see; a leftover empty branch is harmless.
  }
}

export async function openPullRequest(
  octokit: Octokit,
  owner: string,
  repo: string,
  head: string,
  base: string,
  title: string,
  body: string,
): Promise<string> {
  const pr = await octokit.rest.pulls.create({ owner, repo, head, base, title, body });
  return pr.data.html_url;
}
