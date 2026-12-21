import { test } from "vitest";
import assert from "node:assert/strict";
import type { Octokit } from "octokit";

import { openPullRequest, openWorkBranch, pushFiles, resolveTarget } from "./github-push";

const fail = (status: number, message: string) => Object.assign(new Error(message), { status });

/**
 * Mimics the GitHub rules that matter here: the Git database API answers 409 while a
 * repository is empty or still being created, and updateRef needs an existing ref.
 */
function fakeGitHub(opts: { unavailableReads?: number } = {}) {
  const refs = new Map<string, string>();
  const parents: string[][] = [];
  const calls: string[] = [];
  const trees: { base_tree?: string; tree: Record<string, unknown>[] }[] = [];
  const pulls: Record<string, unknown>[] = [];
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
        deleteRef: async () => {
          calls.push("deleteRef");
          return { data: {} };
        },
        createBlob: async ({ owner, repo }: { owner: string; repo: string }) => {
          calls.push("createBlob");
          guard(owner, repo);
          return { data: { sha: `blob${++n}` } };
        },
        createTree: async (params: { owner: string; repo: string; base_tree?: string; tree: Record<string, unknown>[] }) => {
          guard(params.owner, params.repo);
          trees.push({ base_tree: params.base_tree, tree: params.tree });
          return { data: { sha: `tree${++n}` } };
        },
        createCommit: async ({ parents: p }: { parents: string[] }) => {
          parents.push(p);
          return { data: { sha: `commit${++n}` } };
        },
        updateRef: async ({ owner, repo, ref, sha }: { owner: string; repo: string; ref: string; sha: string }) => {
          if (!refs.has(key(owner, repo, ref))) throw fail(422, "Reference does not exist");
          refs.set(key(owner, repo, ref), sha);
          return { data: {} };
        },
      },
      pulls: {
        create: async (params: Record<string, unknown>) => {
          pulls.push(params);
          return { data: { html_url: "https://github.com/me/old/pull/7" } };
        },
      },
    },
  };
  return { octokit: octokit as unknown as Octokit, refs, parents, calls, trees, pulls };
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

test("openWorkBranch picks the next free name and never deletes a ref", async () => {
  const gh = fakeGitHub();
  gh.refs.set("me/old:heads/fuse/v1.0", "other");
  const name = await openWorkBranch(gh.octokit, "me", "old", { branch: "main", sha: "head1" }, "fuse/v1.0");
  assert.equal(name, "fuse/v1.0-2");
  assert.equal(gh.refs.get("me/old:heads/fuse/v1.0-2"), "head1");
  assert.equal(gh.refs.get("me/old:heads/fuse/v1.0"), "other");
  assert.equal(gh.calls.includes("deleteRef"), false);
});

test("openPullRequest returns the pull request URL", async () => {
  const gh = fakeGitHub();
  const url = await openPullRequest(gh.octokit, "me", "old", "fuse/v1.0", "main", "title", "body");
  assert.equal(url, "https://github.com/me/old/pull/7");
  assert.deepEqual(gh.pulls.at(-1), { owner: "me", repo: "old", head: "fuse/v1.0", base: "main", title: "title", body: "body" });
});
