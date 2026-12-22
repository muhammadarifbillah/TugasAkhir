import { test } from "vitest";
import assert from "node:assert/strict";
import type { Octokit } from "octokit";

import {
  findOpenWorkBranch,
  openPullRequest,
  openWorkBranch,
  pushFiles,
  pushViaPullRequest,
  resolveTarget,
} from "./github-push";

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
          return { data: { html_url: `https://github.com/me/old/pull/${6 + pulls.length}` } };
        },
        list: async ({ owner, repo, base }: { owner: string; repo: string; base?: string }) => ({
          data: pulls
            .map((p, i) => ({ p, url: `https://github.com/me/old/pull/${7 + i}` }))
            .filter(({ p }) => p.owner === owner && p.repo === repo && (!base || p.base === base))
            .map(({ p, url }) => ({
              html_url: url,
              head: { ref: p.head, sha: refs.get(key(owner, repo, `heads/${p.head}`)), repo: { full_name: `${owner}/${repo}` } },
              base: { ref: p.base },
            })),
        }),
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
