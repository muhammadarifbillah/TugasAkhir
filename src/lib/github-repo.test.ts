import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { parseRepoUrl } from "./github-push";

test("parseRepoUrl accepts github.com URLs with optional .git and trailing slash", () => {
  assert.deepEqual(parseRepoUrl("https://github.com/a/b.git"), { owner: "a", repo: "b" });
  assert.deepEqual(parseRepoUrl("https://github.com/a/b"), { owner: "a", repo: "b" });
  assert.deepEqual(parseRepoUrl("https://github.com/a/b/"), { owner: "a", repo: "b" });
  assert.deepEqual(parseRepoUrl("  https://github.com/a/b.git/  "), { owner: "a", repo: "b" });
});

test("parseRepoUrl rejects a missing repo, other hosts and junk", () => {
  assert.equal(parseRepoUrl("https://github.com/a"), null);
  assert.equal(parseRepoUrl("https://gitlab.com/a/b"), null);
  assert.equal(parseRepoUrl("https://github.com.evil.io/a/b"), null);
  assert.equal(parseRepoUrl("not a url"), null);
  assert.equal(parseRepoUrl(""), null);
});

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

test("connect route guards CSRF, auth, the push rate limit, ownership and a missing token", () => {
  const src = read("src/app/api/projects/[id]/github/route.ts");
  assert.match(src, /validateCsrfRequest/);
  assert.match(src, /auth\(\)/);
  assert.match(src, /rateLimited\(`push:/);
  assert.match(src, /userId !== session\.user\.id/);
  assert.match(src, /GITHUB_NOT_LINKED/);
  assert.match(src, /githubRepo: target\.repoUrl/);
  assert.match(src, /export async function DELETE/);
});

test("push route reuses the saved project repo and saves the first pushed one, new or typed", () => {
  const src = read("src/app/api/github/push/route.ts");
  assert.match(src, /project\.githubRepo/);
  assert.match(src, /if \(!project\.githubRepo \|\| sameRepo\) \{\s*await patchGithubSync\(/);
  assert.match(src, /sameRepo \? \{ whenRepo: repoUrl \} : \{ githubRepo: repoUrl, onlyIfUnset: true \}/);
  assert.doesNotMatch(src, /if \(target\.created\)/);
  const panel = read("src/components/studio/deliverables-panel.tsx");
  assert.match(panel, /if \(data\.githubRepo !== undefined\) setConnectedRepo\(data\.githubRepo\)/);
});
