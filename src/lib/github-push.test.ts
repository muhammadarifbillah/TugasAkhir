import { test } from "vitest";
import assert from "node:assert/strict";
import type { Octokit } from "octokit";

import {
  findOpenWorkBranch,
  openPullRequest,
  openWorkBranch,
  prepareRepoFiles,
  pushFiles,
  pushViaPullRequest,
  resolveTarget,
} from "./github-push";
import {
  commitOnBranch,
  commitStage,
  mergedWorkBranchExists,
  openOrReusePullRequest,
  usableRecordedBranch,
  type GithubSync,
} from "./github-sync";
import { readFileSync } from "node:fs";
import { githubPushError, githubPushErrorCode, syncErrorCode } from "./github-push-error";
import { DEFAULT_ENV_EXAMPLE, WORKFLOW_REPLACED, fuseReadme, isUneditedFuseReadme, withFuseReadmeSection } from "./docs";

const fail = (status: number, message: string) => Object.assign(new Error(message), { status });
const TOO_LARGE = "\u0000too-large";

/**
 * Mimics the GitHub rules that matter here: the Git database API answers 409 while a
 * repository is empty or still being created, and updateRef needs an existing ref.
 */
function fakeGitHub(opts: { unavailableReads?: number; contents?: Record<string, string | Error> } = {}) {
  const refs = new Map<string, string>();
  const parents: string[][] = [];
  const calls: string[] = [];
  const trees: { base_tree?: string; tree: Record<string, unknown>[] }[] = [];
  const pulls: Record<string, unknown>[] = [];
  const updates: Record<string, unknown>[] = [];
  const commitParents = new Map<string, string[]>();
  /** basehead → compare status, when it should differ from the ahead/identical default. */
  const compare = new Map<string, string>();
  /** Commit messages of the default branch, newest first. */
  const baseLog: string[] = [];
  let unavailable = 0;
  let n = 0;
  const key = (owner: string, repo: string, ref: string) => `${owner}/${repo}:${ref}`;
  const guard = (owner: string, repo: string) => {
    if (unavailable > 0) {
      unavailable--;
      throw fail(409, "Git Repository is unavailable.");
    }
    if (![...refs.keys()].some((k) => k.startsWith(`${owner}/${repo}:`))) {
      throw fail(409, "Git Repository is empty.");
    }
  };
  const octokit = {
    rest: {
      users: { getAuthenticated: async () => ({ data: { login: "me" } }) },
      repos: {
        createForAuthenticatedUser: async ({ name, auto_init }: { name: string; auto_init?: boolean }) => {
          if (auto_init) refs.set(key("me", name, "heads/main"), "init");
          unavailable = opts.unavailableReads ?? 0;
          return { data: { name, owner: { login: "me" }, default_branch: "main", html_url: `https://github.com/me/${name}` } };
        },
        get: async ({ owner, repo }: { owner: string; repo: string }) => ({
          data: { default_branch: "main", html_url: `https://github.com/${owner}/${repo}` },
        }),
        compareCommitsWithBasehead: async ({ owner, repo, basehead }: { owner: string; repo: string; basehead: string }) => {
          const [base, head] = basehead.split("...");
          const same = refs.get(key(owner, repo, `heads/${base}`)) === refs.get(key(owner, repo, `heads/${head}`));
          return { data: { status: compare.get(basehead) ?? (same ? "identical" : "ahead") } };
        },
        listCommits: async () => ({ data: baseLog.map((message) => ({ commit: { message } })) }),
        getContent: async ({ path, ref }: { path: string; ref?: string }) => {
          calls.push(`getContent:${path}@${ref}`);
          if (path === "") {
            const names = Object.keys(opts.contents ?? {}).filter((p) => !p.includes("/"));
            return { data: names.map((name) => ({ name, path: name, type: "file" })) };
          }
          const value = opts.contents?.[path];
          if (value instanceof Error) throw value;
          if (value === undefined) throw fail(404, "Not Found");
          // GitHub's contents API leaves files over 1 MB empty with encoding "none".
          if (value === TOO_LARGE) return { data: { type: "file", encoding: "none", content: "" } };
          return { data: { type: "file", encoding: "base64", content: Buffer.from(value).toString("base64") } };
        },
      },
      git: {
        getRef: async ({ owner, repo, ref }: { owner: string; repo: string; ref: string }) => {
          guard(owner, repo);
          const sha = refs.get(key(owner, repo, ref));
          if (!sha) throw fail(404, "Not Found");
          return { data: { object: { sha } } };
        },
        getCommit: async ({ commit_sha }: { commit_sha: string }) => ({ data: { tree: { sha: `tree-of-${commit_sha}` } } }),
        createRef: async ({ owner, repo, ref, sha }: { owner: string; repo: string; ref: string; sha: string }) => {
          if (refs.has(key(owner, repo, ref.replace(/^refs\//, "")))) throw fail(422, "Reference already exists");
          refs.set(key(owner, repo, ref.replace(/^refs\//, "")), sha);
          return { data: {} };
        },
        deleteRef: async ({ owner, repo, ref }: { owner: string; repo: string; ref: string }) => {
          calls.push("deleteRef");
          refs.delete(key(owner, repo, ref));
          return { data: {} };
        },
        createBlob: async ({ owner, repo }: { owner: string; repo: string }) => {
          calls.push("createBlob");
          guard(owner, repo);
          return { data: { sha: `blob${++n}` } };
        },
        createTree: async (params: { owner: string; repo: string; base_tree?: string; tree: Record<string, unknown>[] }) => {
          calls.push("createTree");
          guard(params.owner, params.repo);
          trees.push({ base_tree: params.base_tree, tree: params.tree });
          return { data: { sha: `tree${++n}` } };
        },
        createCommit: async ({ parents: p }: { parents: string[] }) => {
          parents.push(p);
          const sha = `commit${++n}`;
          commitParents.set(sha, p);
          return { data: { sha } };
        },
        updateRef: async (params: { owner: string; repo: string; ref: string; sha: string; force?: boolean }) => {
          const { owner, repo, ref, sha } = params;
          updates.push(params);
          if (!refs.has(key(owner, repo, ref))) throw fail(422, "Reference does not exist");
          // Without force GitHub only moves a ref forward: the new commit must sit on the current head.
          if (!params.force && commitParents.get(sha)?.[0] !== refs.get(key(owner, repo, ref))) {
            throw fail(422, "Update is not a fast forward");
          }
          refs.set(key(owner, repo, ref), sha);
          return { data: {} };
        },
      },
      pulls: {
        create: async (params: Record<string, unknown>) => {
          pulls.push(params);
          return { data: { html_url: `https://github.com/me/old/pull/${6 + pulls.length}` } };
        },
        list: async ({ owner, repo, base, head, state = "open" }: { owner: string; repo: string; base?: string; head?: string; state?: string }) => ({
          data: pulls
            .map((p, i) => ({ p, url: `https://github.com/me/old/pull/${7 + i}` }))
            .filter(
              ({ p }) =>
                p.owner === owner &&
                p.repo === repo &&
                (!base || p.base === base) &&
                (!head || `${owner}:${p.head}` === head) &&
                (state === "all" || (p.state ?? "open") === state),
            )
            .map(({ p, url }) => ({
              html_url: url,
              merged_at: p.merged_at ?? null,
              head: { ref: p.head, sha: p.head_sha ?? refs.get(key(owner, repo, `heads/${p.head}`)), repo: { full_name: `${owner}/${repo}` } },
              base: { ref: p.base },
            })),
        }),
      },
    },
  };
  return { octokit: octokit as unknown as Octokit, refs, parents, calls, trees, pulls, updates, compare, baseLog };
}

const files = { "index.html": "<h1>hi</h1>", "README.md": "# app" };

test("pushing to a freshly created repository lands a commit on its default branch", async () => {
  const gh = fakeGitHub({ unavailableReads: 2 });
  const target = await resolveTarget(gh.octokit, { repoName: "app", visibility: "private", projectName: "App" }, 0);
  const sha = await pushFiles(gh.octokit, target.owner, target.repo, target.branch, target.baseSha, files, "init");
  assert.equal(gh.refs.get("me/app:heads/main"), sha);
  assert.deepEqual(gh.parents.at(-1), ["init"]);
  assert.equal(target.created, true);
});

test("pushing to an existing repository builds on its current head", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  const target = await resolveTarget(
    gh.octokit,
    { existingRepoUrl: "https://github.com/me/old.git", repoName: "ignored", visibility: "private", projectName: "App" },
    0,
  );
  assert.equal(target.baseSha, "head1");
  const sha = await pushFiles(gh.octokit, target.owner, target.repo, target.branch, target.baseSha, files, "update");
  assert.equal(gh.refs.get("me/old:heads/main"), sha);
  assert.deepEqual(gh.parents.at(-1), ["head1"]);
  assert.equal(target.created, false);
});

test("pushFiles sends file text inline, without creating blobs", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  await pushFiles(gh.octokit, "me", "old", "main", "head1", files, "update");
  assert.equal(gh.calls.includes("createBlob"), false);
  assert.deepEqual(gh.trees.at(-1)?.tree[0], { path: "index.html", mode: "100644", type: "blob", content: "<h1>hi</h1>" });
  assert.equal(gh.trees.at(-1)?.base_tree, undefined);
});

test("pushFiles with keepExisting builds on the tree of the base commit", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/fuse/v1.0", "head1");
  await pushFiles(gh.octokit, "me", "old", "fuse/v1.0", "head1", files, "update", { keepExisting: true });
  assert.equal(gh.trees.at(-1)?.base_tree, "tree-of-head1");
});

const NOW = new Date("2026-12-22T14:30:45Z");

test("openWorkBranch uses fuse/<version> while it is free", async () => {
  const gh = fakeGitHub();
  const name = await openWorkBranch(gh.octokit, "me", "old", { branch: "main", sha: "head1" }, "fuse/v1.0", NOW);
  assert.equal(name, "fuse/v1.0");
  assert.equal(gh.refs.get("me/old:heads/fuse/v1.0"), "head1");
});

test("openWorkBranch stamps the UTC time when the name is taken and never deletes a ref", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/fuse/v1.0", "other");
  const name = await openWorkBranch(gh.octokit, "me", "old", { branch: "main", sha: "head1" }, "fuse/v1.0", NOW);
  assert.equal(name, "fuse/v1.0-20261222-1430");
  assert.equal(gh.refs.get("me/old:heads/fuse/v1.0-20261222-1430"), "head1");
  assert.equal(gh.refs.get("me/old:heads/fuse/v1.0"), "other");
  assert.equal(gh.calls.includes("deleteRef"), false);
});

test("openWorkBranch adds -N only for the same stamp, with no cap at 10", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/fuse/v1.0", "other");
  gh.refs.set("me/old:heads/fuse/v1.0-20261222-1430", "other");
  for (let i = 2; i <= 11; i++) gh.refs.set(`me/old:heads/fuse/v1.0-20261222-1430-${i}`, "other");
  const name = await openWorkBranch(gh.octokit, "me", "old", { branch: "main", sha: "head1" }, "fuse/v1.0", NOW);
  assert.equal(name, "fuse/v1.0-20261222-1430-12");
});

test("findOpenWorkBranch recognises stamped FUSE branches but not look-alike user branches", async () => {
  const gh = fakeGitHub();
  const open = (head: string) => {
    gh.refs.set(`me/old:heads/${head}`, `sha-${head}`);
    return gh.octokit.rest.pulls.create({ owner: "me", repo: "old", head, base: "main", title: "t", body: "b" });
  };
  await open("fuse/v1.0-my-feature");
  await open("fuse/v1.01");
  assert.equal(await findOpenWorkBranch(gh.octokit, "me", "old", "main", "fuse/v1.0"), null);
  await open("fuse/v1.0-20261222-1430-2");
  assert.deepEqual(await findOpenWorkBranch(gh.octokit, "me", "old", "main", "fuse/v1.0"), {
    branch: "fuse/v1.0-20261222-1430-2",
    sha: "sha-fuse/v1.0-20261222-1430-2",
    prUrl: "https://github.com/me/old/pull/9",
  });
});

const failingPush = (gh: ReturnType<typeof fakeGitHub>, withCommit: boolean) =>
  pushViaPullRequest(
    gh.octokit,
    { owner: "me", repo: "old", branch: "main", baseSha: "head1" },
    "fuse/v1.0",
    { title: "t", body: "b" },
    async (branch, parent) => {
      if (withCommit) await pushFiles(gh.octokit, "me", "old", branch, parent, files, "push", { keepExisting: true });
      throw new Error("push broke");
    },
    NOW,
  );

test("a failed push deletes the work branch it created while it is still empty", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  await assert.rejects(failingPush(gh, false), /push broke/);
  assert.equal(gh.refs.has("me/old:heads/fuse/v1.0"), false);
  assert.equal(gh.pulls.length, 0);
});

test("a failed push keeps a work branch that already has commits", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  await assert.rejects(failingPush(gh, true), /push broke/);
  assert.ok(gh.refs.get("me/old:heads/fuse/v1.0")?.startsWith("commit"));
  assert.equal(gh.calls.includes("deleteRef"), false);
});

test("a pull request that fails to open after commits were pushed keeps the work branch", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  gh.octokit.rest.pulls.create = (async () => {
    throw fail(422, "Validation Failed");
  }) as unknown as typeof gh.octokit.rest.pulls.create;
  await assert.rejects(
    pushViaPullRequest(
      gh.octokit,
      { owner: "me", repo: "old", branch: "main", baseSha: "head1" },
      "fuse/v1.0",
      { title: "t", body: "b" },
      (branch, parent) => pushFiles(gh.octokit, "me", "old", branch, parent, files, "push", { keepExisting: true }),
      NOW,
    ),
    /Validation Failed/,
  );
  assert.ok(gh.refs.get("me/old:heads/fuse/v1.0")?.startsWith("commit"));
  assert.equal(gh.calls.includes("deleteRef"), false);
});

test("a failed push never deletes the reused branch of an open FUSE pull request", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  gh.refs.set("me/old:heads/fuse/v1.0", "head1");
  await gh.octokit.rest.pulls.create({ owner: "me", repo: "old", head: "fuse/v1.0", base: "main", title: "t", body: "b" });
  await assert.rejects(failingPush(gh, false), /push broke/);
  assert.equal(gh.refs.get("me/old:heads/fuse/v1.0"), "head1");
  assert.equal(gh.calls.includes("deleteRef"), false);
});

test("a failing cleanup does not hide the original push error", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  gh.octokit.rest.git.deleteRef = (async () => {
    throw fail(403, "Forbidden");
  }) as unknown as typeof gh.octokit.rest.git.deleteRef;
  await assert.rejects(failingPush(gh, false), /push broke/);
  assert.equal(gh.refs.get("me/old:heads/fuse/v1.0"), "head1");
});

test("repeated pushes reuse the open FUSE branch and its pull request instead of opening new ones", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  const target = { owner: "me", repo: "old", branch: "main", baseSha: "head1" };
  const fresh: boolean[] = [];
  const urls: string[] = [];
  for (let i = 0; i < 12; i++) {
    urls.push(
      await pushViaPullRequest(gh.octokit, target, "fuse/v1.0", { title: "t", body: "b" }, async (branch, parent, isFresh) => {
        fresh.push(isFresh);
        await pushFiles(gh.octokit, "me", "old", branch, parent, files, `push ${i}`, { keepExisting: true });
      }),
    );
  }
  assert.deepEqual(fresh, [true, ...Array(11).fill(false)]);
  assert.equal(gh.pulls.length, 1);
  assert.ok(urls.every((u) => u === "https://github.com/me/old/pull/7"));
  assert.deepEqual([...gh.refs.keys()].filter((k) => k.includes("fuse/")), ["me/old:heads/fuse/v1.0"]);
  // Each later commit builds on the branch head, not on main.
  assert.deepEqual(gh.parents[0], ["head1"]);
  assert.deepEqual(gh.parents[1], ["commit2"]);
  assert.equal(gh.refs.get("me/old:heads/main"), "head1");
  assert.equal(gh.calls.includes("deleteRef"), false);
});

test("a branch without an open pull request is left alone and a new branch is opened", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  gh.refs.set("me/old:heads/fuse/v1.0", "orphan");
  const url = await pushViaPullRequest(
    gh.octokit,
    { owner: "me", repo: "old", branch: "main", baseSha: "head1" },
    "fuse/v1.0",
    { title: "t", body: "b" },
    async (branch, parent) => {
      await pushFiles(gh.octokit, "me", "old", branch, parent, files, "push", { keepExisting: true });
    },
    NOW,
  );
  assert.equal(url, "https://github.com/me/old/pull/7");
  assert.equal(gh.pulls[0].head, "fuse/v1.0-20261222-1430");
  assert.equal(gh.refs.get("me/old:heads/fuse/v1.0"), "orphan");
});

test("openPullRequest returns the pull request URL", async () => {
  const gh = fakeGitHub();
  const url = await openPullRequest(gh.octokit, "me", "old", "fuse/v1.0", "main", "title", "body");
  assert.equal(url, "https://github.com/me/old/pull/7");
  assert.deepEqual(gh.pulls.at(-1), { owner: "me", repo: "old", head: "fuse/v1.0", base: "main", title: "title", body: "body" });
});

// --- Auto-save per completed stage (github-sync) ---

const repoOld = { owner: "me", repo: "old" };
const stageFiles = { "index.html": "<h1>stage</h1>" };
const autoCommit = (
  gh: ReturnType<typeof fakeGitHub>,
  sync: GithubSync,
  history?: { message: string; files: Record<string, string> }[],
  name = "fuse/v1.0",
) =>
  commitStage(gh.octokit, repoOld, sync, {
    name,
    files: stageFiles,
    message: "stage/2-design: design completed",
    history: async () => history ?? [],
    now: NOW,
  });
const noForce = (gh: ReturnType<typeof fakeGitHub>) => assert.ok(gh.updates.every((u) => !u.force), "updateRef was forced");

test("auto-save continues the recorded branch on top of its current head, even when somebody pushed to it", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  gh.refs.set("me/old:heads/fuse/v1.0", "user-push");
  const out = await autoCommit(gh, { branch: "fuse/v1.0" }, [{ message: "old", files }]);
  assert.equal(out.branch, "fuse/v1.0");
  assert.equal(out.committed, true);
  assert.deepEqual(gh.parents, [["user-push"]]);
  assert.equal(gh.trees[0].base_tree, "tree-of-user-push");
  assert.equal(gh.refs.get("me/old:heads/fuse/v1.0"), out.sha);
  assert.equal(gh.refs.get("me/old:heads/main"), "head1");
  assert.equal(gh.pulls.length, 0, "auto-save never opens a pull request");
  noForce(gh);
});

test("a recorded branch whose pull request was merged is left alone; a new stamped branch starts without replaying history", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "merged-head");
  gh.refs.set("me/old:heads/fuse/v1.0", "old-tip");
  gh.pulls.push({ owner: "me", repo: "old", head: "fuse/v1.0", head_sha: "old-tip", base: "main", state: "closed", merged_at: "2026-12-20T00:00:00Z" });
  const out = await autoCommit(gh, { branch: "fuse/v1.0" }, [{ message: "stage/1-analysis: analysis snapshot", files }]);
  assert.equal(out.branch, "fuse/v1.0-20261222-1430");
  assert.equal(gh.refs.get("me/old:heads/fuse/v1.0"), "old-tip");
  // The merged history is already on main; replaying old snapshots would only add reverting commits.
  assert.deepEqual(gh.parents, [["merged-head"]]);
  assert.equal(gh.pulls.length, 1);
  noForce(gh);
});

test("after a merge whose branch GitHub deleted, the plain name is not reused (an old merged PR would mark it merged)", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "merged-head");
  gh.pulls.push({ owner: "me", repo: "old", head: "fuse/v1.0", head_sha: "old-tip", base: "main", state: "closed", merged_at: "2026-12-20T00:00:00Z" });
  const out = await autoCommit(gh, { branch: "fuse/v1.0" });
  assert.equal(out.branch, "fuse/v1.0-20261222-1430");
  assert.equal(gh.refs.has("me/old:heads/fuse/v1.0"), false);
});

test("a branch merged locally into the default branch (compare: behind or identical) is not continued", async () => {
  for (const status of ["behind", "identical"]) {
    const gh = fakeGitHub();
    gh.refs.set("me/old:heads/main", "merged-head");
    gh.refs.set("me/old:heads/fuse/v1.0", "old-tip");
    gh.compare.set("main...fuse/v1.0", status);
    const out = await autoCommit(gh, { branch: "fuse/v1.0" });
    assert.equal(out.branch, "fuse/v1.0-20261222-1430", status);
    assert.equal(gh.refs.get("me/old:heads/fuse/v1.0"), "old-tip", status);
  }
});

test("a merged pull request from an older tip of the same branch name does not stop a branch that moved on", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  gh.refs.set("me/old:heads/fuse/v1.0", "new-tip");
  gh.pulls.push({ owner: "me", repo: "old", head: "fuse/v1.0", head_sha: "ancient", base: "main", state: "closed", merged_at: "2026-01-01T00:00:00Z" });
  const out = await autoCommit(gh, { branch: "fuse/v1.0" });
  assert.equal(out.branch, "fuse/v1.0");
  assert.deepEqual(gh.parents, [["new-tip"]]);
});

test("auto-save without a recorded branch still skips the plain name once a FUSE PR of this version was merged", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "merged-head");
  gh.pulls.push({ owner: "me", repo: "old", head: "fuse/v1.0", head_sha: "x", base: "main", state: "closed", merged_at: "2026-12-20T00:00:00Z" });
  const out = await autoCommit(gh, {});
  assert.equal(out.branch, "fuse/v1.0-20261222-1430");
});

test("mergedWorkBranchExists: only a merged PR from a branch of this version in this repo counts", async () => {
  const gh = fakeGitHub();
  const closed = (head: string, merged: boolean) =>
    gh.pulls.push({ owner: "me", repo: "old", head, base: "main", state: "closed", merged_at: merged ? "2026-12-20T00:00:00Z" : null });
  closed("fuse/v1.0", false);
  closed("fuse/v1.0-feature", true);
  closed("fuse/v1.1", true);
  assert.equal(await mergedWorkBranchExists(gh.octokit, "me", "old", "main", "fuse/v1.0"), false);
  closed("fuse/v1.0-20261220-0900", true);
  assert.equal(await mergedWorkBranchExists(gh.octokit, "me", "old", "main", "fuse/v1.0"), true);
});

test("manual push: pushViaPullRequest with stampedOnly opens the stamped name even when the plain one is free", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  await pushViaPullRequest(
    gh.octokit,
    { owner: "me", repo: "old", branch: "main", baseSha: "head1" },
    "fuse/v1.0",
    { title: "t", body: "b" },
    (branch, parent) => pushFiles(gh.octokit, "me", "old", branch, parent, files, "push", { keepExisting: true }),
    NOW,
    true,
  );
  assert.equal(gh.pulls[0].head, "fuse/v1.0-20261222-1430");
  assert.equal(gh.refs.has("me/old:heads/fuse/v1.0"), false);
  const route = readFileSync("src/app/api/github/push/route.ts", "utf8");
  assert.match(route, /needsStampedName\(/);
  assert.match(route, /new Date\(\),\s*stampedOnly,/);
});

test("the first auto-save for a repo replays the earlier stages before the stage commit (connected late)", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  const out = await autoCommit(gh, {}, [{ message: "stage/1-analysis: analysis snapshot", files }]);
  assert.equal(out.branch, "fuse/v1.0");
  assert.equal(gh.parents.length, 2, "history commit, then the stage commit");
  assert.deepEqual(gh.parents[0], ["head1"]);
});

test("no replay when the default branch already carries stage commits (e.g. merged before the repo was reconnected)", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  gh.baseLog.push("Merge pull request #7", "stage/3-development: development completed");
  await autoCommit(gh, {}, [{ message: "stage/1-analysis: analysis snapshot", files }]);
  assert.deepEqual(gh.parents, [["head1"]]);
});

test("a recorded branch that no longer exists is replaced by a new stamped work branch from the default branch", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  const out = await autoCommit(gh, { branch: "fuse/v1.0" });
  assert.equal(out.branch, "fuse/v1.0-20261222-1430");
  assert.deepEqual(gh.parents, [["head1"]]);
  assert.equal(gh.refs.get("me/old:heads/main"), "head1");
});

test("a new version starts its own branch; the previous version's branch is left alone", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  gh.refs.set("me/old:heads/fuse/v1.0", "v10-tip");
  const out = await autoCommit(gh, { branch: "fuse/v1.0" }, [], "fuse/v1.1");
  assert.equal(out.branch, "fuse/v1.1");
  assert.deepEqual(gh.parents, [["head1"]]);
  assert.equal(gh.refs.get("me/old:heads/fuse/v1.0"), "v10-tip");
});

test("a new branch whose first save changes nothing is removed again and not recorded", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  gh.octokit.rest.git.createTree = (async (p: { base_tree?: string }) => ({ data: { sha: p.base_tree } })) as unknown as typeof gh.octokit.rest.git.createTree;
  const out = await autoCommit(gh, {});
  assert.deepEqual(out, { branch: null, sha: null, committed: false });
  assert.equal(gh.refs.has("me/old:heads/fuse/v1.0"), false);
});

test("commitOnBranch (manual push on the recorded branch) skips unchanged trees and retries a moved head once", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/fuse/v1.0", "tip");
  const create = gh.octokit.rest.git.createCommit;
  let raced = false;
  gh.octokit.rest.git.createCommit = (async (p: Parameters<typeof create>[0]) => {
    if (!raced) {
      raced = true;
      gh.refs.set("me/old:heads/fuse/v1.0", "someone-else");
    }
    return create(p);
  }) as typeof create;
  const sha = await commitOnBranch(gh.octokit, "me", "old", "fuse/v1.0", "tip", files, "push");
  assert.deepEqual(gh.parents, [["tip"], ["someone-else"]]);
  assert.equal(gh.refs.get("me/old:heads/fuse/v1.0"), sha);
  noForce(gh);

  const same = fakeGitHub();
  same.refs.set("me/old:heads/fuse/v1.0", "tip");
  same.octokit.rest.git.createTree = (async (p: { base_tree?: string }) => ({ data: { sha: p.base_tree } })) as unknown as typeof same.octokit.rest.git.createTree;
  assert.equal(await commitOnBranch(same.octokit, "me", "old", "fuse/v1.0", "tip", files, "push"), "tip");
  assert.equal(same.parents.length, 0);
});

test("auto-save never writes to the default branch, even when it was recorded", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  const out = await autoCommit(gh, { branch: "main" });
  assert.notEqual(out.branch, "main");
  assert.equal(gh.refs.get("me/old:heads/main"), "head1");
  assert.ok(gh.updates.every((u) => u.ref !== "heads/main"));
});

test("without a recorded branch, the branch of an open FUSE pull request is reused without replaying history", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  gh.refs.set("me/old:heads/fuse/v1.0", "pr-tip");
  gh.pulls.push({ owner: "me", repo: "old", head: "fuse/v1.0", base: "main" });
  const out = await autoCommit(gh, {}, [{ message: "old", files }]);
  assert.equal(out.branch, "fuse/v1.0");
  assert.deepEqual(gh.parents, [["pr-tip"]]);
});

test("when the tree equals the branch head's tree no commit is made and the head stays", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  gh.refs.set("me/old:heads/fuse/v1.0", "tip");
  gh.octokit.rest.git.createTree = (async (p: { base_tree?: string }) => ({ data: { sha: p.base_tree } })) as unknown as typeof gh.octokit.rest.git.createTree;
  const out = await autoCommit(gh, { branch: "fuse/v1.0" });
  assert.deepEqual(out, { branch: "fuse/v1.0", sha: "tip", committed: false });
  assert.equal(gh.parents.length, 0);
  assert.equal(gh.updates.length, 0);
});

test("a head that moves during the push is retried once on the new head", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  gh.refs.set("me/old:heads/fuse/v1.0", "tip");
  const create = gh.octokit.rest.git.createCommit;
  let raced = false;
  gh.octokit.rest.git.createCommit = (async (p: Parameters<typeof create>[0]) => {
    if (!raced) {
      raced = true;
      gh.refs.set("me/old:heads/fuse/v1.0", "someone-else");
    }
    return create(p);
  }) as typeof create;
  const out = await autoCommit(gh, { branch: "fuse/v1.0" });
  assert.deepEqual(gh.parents, [["tip"], ["someone-else"]]);
  assert.equal(gh.refs.get("me/old:heads/fuse/v1.0"), out.sha);
  noForce(gh);
});

test("a head that keeps moving fails after one retry with a conflict, never forcing", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  gh.refs.set("me/old:heads/fuse/v1.0", "tip");
  const create = gh.octokit.rest.git.createCommit;
  let k = 0;
  gh.octokit.rest.git.createCommit = (async (p: Parameters<typeof create>[0]) => {
    gh.refs.set("me/old:heads/fuse/v1.0", `moved${++k}`);
    return create(p);
  }) as typeof create;
  const err = await autoCommit(gh, { branch: "fuse/v1.0" }).catch((e: unknown) => e);
  assert.equal(syncErrorCode(err), "CONFLICT");
  assert.equal(gh.parents.length, 2);
  assert.equal(gh.refs.get("me/old:heads/fuse/v1.0"), "moved2");
  noForce(gh);
});

test("a failed first commit on a new work branch removes that still-empty branch", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  gh.octokit.rest.git.createTree = (async () => {
    throw fail(403, "Resource not accessible by personal access token");
  }) as unknown as typeof gh.octokit.rest.git.createTree;
  await assert.rejects(autoCommit(gh, {}), /not accessible/);
  assert.equal(gh.refs.has("me/old:heads/fuse/v1.0"), false);
  assert.equal(gh.refs.get("me/old:heads/main"), "head1");
});

test("manual push: openOrReusePullRequest reuses the open pull request of the branch", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/fuse/v1.0", "tip");
  const first = await openOrReusePullRequest(gh.octokit, "me", "old", "fuse/v1.0", "main", { title: "t", body: "b" });
  const again = await openOrReusePullRequest(gh.octokit, "me", "old", "fuse/v1.0", "main", { title: "t", body: "b" });
  assert.equal(first, again);
  assert.equal(gh.pulls.length, 1);
});

test("usableRecordedBranch only returns an existing, unmerged, non-default branch of this version", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/main", "head1");
  gh.refs.set("me/old:heads/fuse/v1.0", "tip");
  gh.refs.set("me/old:heads/fuse/v1.0-20261222-1430", "tip2");
  const usable = (sync: GithubSync, name = "fuse/v1.0") => usableRecordedBranch(gh.octokit, "me", "old", sync, "main", name);
  assert.deepEqual(await usable({ branch: "fuse/v1.0" }), { branch: "fuse/v1.0", head: "tip" });
  assert.deepEqual(await usable({ branch: "fuse/v1.0-20261222-1430" }), { branch: "fuse/v1.0-20261222-1430", head: "tip2" });
  assert.equal(await usable({}), null);
  assert.equal(await usable({ branch: "main" }), null);
  assert.equal(await usable({ branch: "fuse/gone" }), null);
  assert.equal(await usable({ branch: "fuse/v1.0" }, "fuse/v1.1"), null);
  gh.pulls.push({ owner: "me", repo: "old", head: "fuse/v1.0", head_sha: "tip", base: "main", state: "closed", merged_at: "2026-12-20T00:00:00Z" });
  assert.equal(await usable({ branch: "fuse/v1.0" }), null);
});

// FUSE's fallback README and .env.example exist only because the project had none.
const fallbackFiles = {
  "index.html": "<h1>hi</h1>",
  "README.md": fuseReadme("# app\n\nGenerated by FUSE\n\nA security pipeline (`.github/workflows/security.yml`) runs on pushes.\n"),
  ".env.example": DEFAULT_ENV_EXAMPLE,
};
const pushed = (gh: ReturnType<typeof fakeGitHub>) =>
  Object.fromEntries(gh.trees.at(-1)!.tree.map((t) => [t.path as string, t.content as string]));

test("a push to an existing repository keeps its own README (plus the FUSE block) and its .env.example", async () => {
  const gh = fakeGitHub({ contents: { "README.md": "# Repo readme\n", ".env.example": "PORT=1\n" } });
  gh.refs.set("me/old:heads/fuse/v1.0", "head1");
  await pushFiles(gh.octokit, "me", "old", "fuse/v1.0", "head1", fallbackFiles, "push", { keepExisting: true });
  const tree = pushed(gh);
  assert.ok(tree["README.md"].startsWith("# Repo readme\n"));
  assert.match(tree["README.md"], /<!-- FUSE:BEGIN -->/);
  assert.doesNotMatch(tree["README.md"], /Generated by FUSE/);
  assert.equal(".env.example" in tree, false);
  assert.ok(gh.calls.includes("getContent:README.md@head1"));
});

test("an unedited README FUSE wrote in an earlier push is refreshed, not wrapped", async () => {
  const gh = fakeGitHub({ contents: { "README.md": fuseReadme("# app\n\nold\n") } });
  gh.refs.set("me/old:heads/fuse/v1.0", "head1");
  await pushFiles(gh.octokit, "me", "old", "fuse/v1.0", "head1", fallbackFiles, "push", { keepExisting: true });
  assert.equal(pushed(gh)["README.md"], fallbackFiles["README.md"]);
});

test("a README FUSE wrote and the owner then edited keeps the edits (marker kept)", async () => {
  const edited = `${fuseReadme("# app\n\nold\n")}\n## My deployment notes\n`;
  const gh = fakeGitHub({ contents: { "README.md": edited } });
  gh.refs.set("me/old:heads/fuse/v1.0", "head1");
  await pushFiles(gh.octokit, "me", "old", "fuse/v1.0", "head1", fallbackFiles, "push", { keepExisting: true });
  const readme = pushed(gh)["README.md"];
  assert.ok(readme.includes("## My deployment notes"));
  assert.match(readme, /<!-- FUSE:BEGIN -->/);
});

test("an older FUSE README marker without a hash is treated as the owner's README", async () => {
  const gh = fakeGitHub({ contents: { "README.md": "<!-- FUSE:README -->\n# app\n\nold\n" } });
  gh.refs.set("me/old:heads/fuse/v1.0", "head1");
  await pushFiles(gh.octokit, "me", "old", "fuse/v1.0", "head1", fallbackFiles, "push", { keepExisting: true });
  const readme = pushed(gh)["README.md"];
  assert.ok(readme.includes("old"));
  assert.match(readme, /<!-- FUSE:BEGIN -->/);
});

test("a README too large for the contents API is left untouched", async () => {
  const gh = fakeGitHub({ contents: { "README.md": TOO_LARGE } });
  gh.refs.set("me/old:heads/fuse/v1.0", "head1");
  await pushFiles(gh.octokit, "me", "old", "fuse/v1.0", "head1", fallbackFiles, "push", { keepExisting: true });
  assert.equal("README.md" in pushed(gh), false);
});

test("a repository README under another name keeps the front page: no second README.md", async () => {
  for (const name of ["README.rst", "readme.md", "Readme.md"]) {
    const gh = fakeGitHub({ contents: { [name]: "Own text" } });
    gh.refs.set("me/old:heads/fuse/v1.0", "head1");
    await pushFiles(gh.octokit, "me", "old", "fuse/v1.0", "head1", fallbackFiles, "push", { keepExisting: true });
    assert.equal("README.md" in pushed(gh), false, name);
  }
});

test("the FUSE text says when the push replaces the repository's own security.yml", async () => {
  const workflow = { ".github/workflows/security.yml": "name: FUSE Security Pipeline\n" };
  const repoFiles = { ".github/workflows/security.yml": "name: CI\n" };
  const own = fakeGitHub({ contents: repoFiles });
  own.refs.set("me/old:heads/fuse/v1.0", "head1");
  const ownReadme = withFuseReadmeSection("# Own app\n", false);
  await pushFiles(own.octokit, "me", "old", "fuse/v1.0", "head1", { ...workflow, "README.md": ownReadme }, "push", { keepExisting: true });
  assert.ok(pushed(own)["README.md"].includes(WORKFLOW_REPLACED));

  const fallback = fakeGitHub({ contents: repoFiles });
  fallback.refs.set("me/old:heads/fuse/v1.0", "head1");
  await pushFiles(fallback.octokit, "me", "old", "fuse/v1.0", "head1", { ...fallbackFiles, ...workflow }, "push", { keepExisting: true });
  const readme = pushed(fallback)["README.md"];
  assert.ok(readme.includes(WORKFLOW_REPLACED));
  assert.ok(isUneditedFuseReadme(readme), "still recognised as FUSE's own README");

  const same = fakeGitHub({ contents: workflow });
  same.refs.set("me/old:heads/fuse/v1.0", "head1");
  await pushFiles(same.octokit, "me", "old", "fuse/v1.0", "head1", { ...workflow, "README.md": ownReadme }, "push", { keepExisting: true });
  assert.ok(!pushed(same)["README.md"].includes(WORKFLOW_REPLACED));
});

test("an auto-save on a fresh branch reads the repository before replaying stage commits", async () => {
  const gh = fakeGitHub({ contents: { "README.md": "# Repo readme\n" } });
  gh.refs.set("me/old:heads/main", "head1");
  await commitStage(gh.octokit, repoOld, {}, {
    name: "fuse/v1.0",
    files: fallbackFiles,
    message: "stage/2-design: design completed",
    history: async () => [{ message: "stage/1-analysis", files: { "a.js": "x" } }],
    now: NOW,
  });
  const firstRead = gh.calls.findIndex((c) => c.startsWith("getContent"));
  const firstWrite = gh.calls.indexOf("createTree");
  assert.ok(firstRead >= 0 && firstRead < firstWrite, gh.calls.join(","));
  assert.ok(gh.calls.filter((c) => c.startsWith("getContent")).every((c) => c.endsWith("@head1")));
  assert.ok(pushed(gh)["README.md"].startsWith("# Repo readme\n"));
});

test("replayed stage commits never read the repository: all reads come before the first write", async () => {
  const gh = fakeGitHub({ contents: { "README.md": "# Repo readme\n", ".github/workflows/security.yml": "name: CI\n" } });
  gh.refs.set("me/old:heads/main", "head1");
  const snapshot = { "README.md": "# app", ".github/workflows/security.yml": "name: stage\n", "a.js": "x" };
  await commitStage(gh.octokit, repoOld, {}, {
    name: "fuse/v1.0",
    files: fallbackFiles,
    message: "stage/3-development: development completed",
    history: async () => [
      { message: "stage/1-analysis", files: snapshot },
      { message: "stage/2-design", files: snapshot },
    ],
    now: NOW,
  });
  const firstWrite = gh.calls.indexOf("createTree");
  assert.ok(firstWrite > 0);
  assert.equal(gh.calls.slice(firstWrite).some((c) => c.startsWith("getContent")), false, gh.calls.join(","));
  assert.equal(gh.calls.filter((c) => c === "createTree").length, 3);
});

test("a commit retried on a moved head fits the README again at the new head", async () => {
  const gh = fakeGitHub({ contents: { "README.md": "# Repo readme\n" } });
  gh.refs.set("me/old:heads/fuse/v1.0", "tip");
  const create = gh.octokit.rest.git.createCommit;
  let raced = false;
  gh.octokit.rest.git.createCommit = (async (p: Parameters<typeof create>[0]) => {
    if (!raced) {
      raced = true;
      gh.refs.set("me/old:heads/fuse/v1.0", "someone-else");
    }
    return create(p);
  }) as typeof create;
  const ready = await prepareRepoFiles(gh.octokit, "me", "old", "tip", fallbackFiles);
  await commitOnBranch(gh.octokit, "me", "old", "fuse/v1.0", "tip", fallbackFiles, "push", ready);
  const reads = gh.calls.filter((c) => c.startsWith("getContent"));
  assert.ok(reads.some((c) => c.endsWith("@tip")));
  assert.ok(reads.some((c) => c.endsWith("@someone-else")), gh.calls.join(","));
  const trees = gh.calls.map((c, i) => (c === "createTree" ? i : -1)).filter((i) => i >= 0);
  const retryRead = gh.calls.findIndex((c) => c.endsWith("@someone-else"));
  assert.ok(trees[0] < retryRead && retryRead < trees[1]);
  assert.ok(pushed(gh)["README.md"].startsWith("# Repo readme\n"));
});

test("an empty repository without commits gets a clear error code", async () => {
  const gh = fakeGitHub();
  const err = await resolveTarget(gh.octokit, { existingRepoUrl: "https://github.com/me/empty", repoName: "x", visibility: "private", projectName: "p" }).then(
    () => null,
    (e: unknown) => e,
  );
  assert.equal((err as { name?: string }).name, "RepoEmptyError");
  assert.equal(syncErrorCode(err), "REPO_EMPTY");
  assert.equal(githubPushErrorCode(err), "REPO_EMPTY");
  assert.match(githubPushError(err), /empty/i);
});

test("every push filters its files: env templates cleaned, real env files never written", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/new:heads/main", "init");
  await pushFiles(gh.octokit, "me", "new", "main", "init", { ".env.example": "API_KEY=abc\nPORT=1", ".env": "API_KEY=real", "a.js": "x" }, "init");
  const tree = pushed(gh);
  assert.equal(tree[".env.example"], "API_KEY=\nPORT=1");
  assert.equal(".env" in tree, false);
});

test("a repository without README or .env.example gets FUSE's", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/fuse/v1.0", "head1");
  await pushFiles(gh.octokit, "me", "old", "fuse/v1.0", "head1", fallbackFiles, "push", { keepExisting: true });
  const tree = pushed(gh);
  assert.equal(tree["README.md"], fallbackFiles["README.md"]);
  assert.equal(tree[".env.example"], DEFAULT_ENV_EXAMPLE);
});

test("a failed read of the repository's README stops the push instead of overwriting", async () => {
  const gh = fakeGitHub({ contents: { "README.md": fail(500, "Server Error") } });
  gh.refs.set("me/old:heads/fuse/v1.0", "head1");
  await assert.rejects(
    pushFiles(gh.octokit, "me", "old", "fuse/v1.0", "head1", fallbackFiles, "push", { keepExisting: true }),
    /Server Error/,
  );
  assert.equal(gh.trees.length, 0);
});

test("a project's own README is pushed as it is, and a fresh repository is not read", async () => {
  const gh = fakeGitHub({ contents: { "README.md": "# Repo readme\n" } });
  gh.refs.set("me/old:heads/fuse/v1.0", "head1");
  await pushFiles(gh.octokit, "me", "old", "fuse/v1.0", "head1", files, "push", { keepExisting: true });
  assert.equal(pushed(gh)["README.md"], "# app");
  const fresh = fakeGitHub({ contents: { "README.md": "# auto-init\n" } });
  fresh.refs.set("me/new:heads/main", "init");
  await pushFiles(fresh.octokit, "me", "new", "main", "init", fallbackFiles, "init");
  assert.equal(pushed(fresh)["README.md"], fallbackFiles["README.md"]);
  assert.equal(fresh.calls.some((c) => c.startsWith("getContent")), false);
});
