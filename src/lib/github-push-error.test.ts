import { test } from "vitest";
import assert from "node:assert/strict";

import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  SYNC_ERROR_CODES,
  connectErrorCode,
  connectErrorText,
  connectFailureText,
  githubPushError,
  githubPushErrorCode,
  pushFailureText,
} from "./github-push-error";

const fail = (status: number, message: string) => Object.assign(new Error(message), { status });

test("githubPushError maps Octokit failures by status, not only by message text", () => {
  // Fine-grained PATs without Administration: write get this 403, whose message has no "403".
  assert.match(githubPushError(fail(403, "Resource not accessible by personal access token")), /refused \(403\)/);
  assert.match(githubPushError(fail(401, "Requires authentication")), /authentication failed/);
  assert.match(
    githubPushError(fail(422, 'Repository creation failed.: {"message":"name already exists on this account"}')),
    /already exists/,
  );
  assert.match(githubPushError(new Error("Bad credentials")), /authentication failed/);
  assert.match(githubPushError(fail(500, "Server Error")), /GitHub push failed/);
  assert.match(githubPushError("boom"), /GitHub push failed/);
});

test("githubPushError names the Workflows permission when the project ships a CI file", () => {
  // GitHub answers 403 with an empty body and `contents=write` in the headers for
  // .github/workflows/* writes, so the token gap is invisible without this hint.
  const err = fail(403, "Resource not accessible by personal access token");
  assert.match(githubPushError(err, { hasWorkflows: true }), /Workflows: Read and write/);
  assert.doesNotMatch(githubPushError(err), /Workflows/);
  assert.match(githubPushError(fail(500, "Server Error"), { hasWorkflows: true }), /GitHub push failed/);
});

test("a 404 says the repository is gone or access was revoked, with a stable code for the UI", () => {
  const notFound = fail(404, "Not Found");
  assert.equal(
    githubPushError(notFound, { hasWorkflows: true }),
    "Repository not found or access was revoked. Disconnect it, then connect another repository.",
  );
  assert.equal(githubPushErrorCode(notFound), "REPO_NOT_FOUND");
  assert.equal(githubPushErrorCode(fail(403, "Forbidden")), undefined);
  assert.equal(githubPushErrorCode("boom"), undefined);
});

test("the push route returns the error code and the panel shows the dictionary text for it", () => {
  const route = readFileSync(join(process.cwd(), "src/app/api/github/push/route.ts"), "utf8");
  assert.match(route, /code: connectErrorCode\(err\)/);
  assert.equal(route.match(/code: "NO_TOKEN"/g)?.length, 2, "no token and an unreadable token");
  const panel = readFileSync(join(process.cwd(), "src/components/studio/deliverables-panel.tsx"), "utf8");
  assert.match(panel, /setError\(pushFailureText\(data\.code, res\.status, dict\)\)/);
  // The server's sentences are English; none of them reaches this panel.
  assert.doesNotMatch(panel, /data\??\.error/);
  for (const lang of ["id", "en"]) {
    const dict = JSON.parse(readFileSync(join(process.cwd(), `src/dictionaries/${lang}.json`), "utf8"));
    assert.ok(dict.deliverables.errRepoNotFound, lang);
  }
});

test("pushFailureText: push has its own sentences for a lost, empty or failing repository, the rest is shared", () => {
  for (const lang of ["id", "en"]) {
    const dict = JSON.parse(readFileSync(join(process.cwd(), `src/dictionaries/${lang}.json`), "utf8"));
    assert.equal(pushFailureText("REPO_NOT_FOUND", 400, dict), dict.deliverables.errRepoNotFound);
    assert.equal(pushFailureText("REPO_EMPTY", 400, dict), dict.deliverables.errRepoEmpty);
    // The shared FAILED text says "push manually", which makes no sense after a manual push.
    assert.equal(pushFailureText("FAILED", 400, dict), dict.deliverables.errPushPat);
    assert.equal(pushFailureText("AUTH", 400, dict), dict.deliverables.syncReasons.AUTH);
    assert.equal(pushFailureText("FORBIDDEN", 400, dict), dict.deliverables.syncReasons.FORBIDDEN);
    assert.equal(pushFailureText("NO_TOKEN", 400, dict), dict.deliverables.syncReasons.NO_TOKEN);
    assert.equal(pushFailureText("REPO_EXISTS", 400, dict), dict.deliverables.errRepoExists);
    assert.equal(pushFailureText(undefined, 429, dict), dict.studio.rateLimited);
  }
});

test("a 404 while connecting points at the URL and the token, never at disconnecting", () => {
  const text = githubPushError(fail(404, "Not Found"), { connecting: true });
  assert.equal(text, "Repository not found, or the token has no access to it. Check the repository URL and the token's access.");
  assert.doesNotMatch(text, /disconnect/i);
});

test("connectErrorText maps the connect route codes to dictionary text in both languages", () => {
  for (const lang of ["id", "en"]) {
    const dict = JSON.parse(readFileSync(join(process.cwd(), `src/dictionaries/${lang}.json`), "utf8"));
    assert.equal(connectErrorText("REPO_NOT_FOUND", dict), dict.deliverables.errConnectRepoNotFound);
    assert.ok(dict.deliverables.errConnectRepoNotFound);
    assert.doesNotMatch(dict.deliverables.errConnectRepoNotFound, /lepas|disconnect/i, lang);
    assert.equal(connectErrorText("GITHUB_NOT_LINKED", dict), dict.settings.githubNotLinked);
    assert.equal(connectErrorText(undefined, dict), null);
  }
});

test("the connect route returns a code for every failure and both connect forms use one localized mapping", () => {
  const route = readFileSync(join(process.cwd(), "src/app/api/projects/[id]/github/route.ts"), "utf8");
  assert.match(route, /error: githubPushError\(err, \{ connecting: true \}\), code: connectErrorCode\(err\)/);
  const panel = readFileSync(join(process.cwd(), "src/components/studio/deliverables-panel.tsx"), "utf8");
  assert.match(panel, /setError\(connectFailureText\(data\?\.code, res\.status, dict\)\)/);
  assert.doesNotMatch(panel.slice(panel.indexOf("async function connectRepo"), panel.indexOf("async function disconnectRepo")), /data\.error/);
  const wizard = readFileSync(join(process.cwd(), "src/components/new-project/github-choice.tsx"), "utf8");
  assert.match(wizard, /return connectFailureText\(data\?\.code, res\.status, dict\);/);
});

test("connectErrorCode: every GitHub failure of a connect gets a code, an existing name its own", () => {
  assert.equal(connectErrorCode(fail(422, 'Repository creation failed.: {"message":"name already exists on this account"}')), "REPO_EXISTS");
  assert.equal(connectErrorCode(fail(404, "Not Found")), "REPO_NOT_FOUND");
  assert.equal(connectErrorCode(fail(401, "Bad credentials")), "AUTH");
  assert.equal(connectErrorCode(fail(403, "Forbidden")), "FORBIDDEN");
  assert.equal(connectErrorCode(Object.assign(new Error("x"), { name: "TimeoutError" })), "TIMEOUT");
  assert.equal(connectErrorCode(fail(500, "Server Error")), "FAILED");
});

test("connectFailureText: a localized sentence for every code the route returns, and by status otherwise", () => {
  for (const lang of ["id", "en"]) {
    const dict = JSON.parse(readFileSync(join(process.cwd(), `src/dictionaries/${lang}.json`), "utf8"));
    // Every code connectErrorCode can return (all sync codes but PENDING/NO_TOKEN), plus the route's own GITHUB_NOT_LINKED.
    for (const code of [...SYNC_ERROR_CODES.filter((c) => c !== "PENDING" && c !== "NO_TOKEN"), "REPO_EXISTS", "GITHUB_NOT_LINKED"]) {
      const text = connectFailureText(code, 400, dict);
      assert.ok(text && text !== dict.studio.requestFailed, `${lang} ${code}`);
      assert.doesNotMatch(text, /Disconnect it/, `${lang} ${code}`);
    }
    assert.equal(connectFailureText("REPO_NOT_FOUND", 400, dict), dict.deliverables.errConnectRepoNotFound);
    assert.equal(connectFailureText(undefined, 429, dict), dict.studio.rateLimited);
    assert.equal(connectFailureText(undefined, 401, dict), dict.studio.sessionExpired);
    assert.equal(connectFailureText(undefined, 500, dict), dict.studio.requestFailed);
  }
});
