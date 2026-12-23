import { test } from "vitest";
import assert from "node:assert/strict";

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { connectErrorText, githubPushError, githubPushErrorCode } from "./github-push-error";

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
  assert.match(route, /code: githubPushErrorCode\(err\)/);
  const panel = readFileSync(join(process.cwd(), "src/components/studio/deliverables-panel.tsx"), "utf8");
  assert.match(panel, /data\.code === "REPO_NOT_FOUND"\s*\?\s*dict\.deliverables\.errRepoNotFound/);
  for (const lang of ["id", "en"]) {
    const dict = JSON.parse(readFileSync(join(process.cwd(), `src/dictionaries/${lang}.json`), "utf8"));
    assert.ok(dict.deliverables.errRepoNotFound, lang);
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

test("the connect route returns the error code and both connect forms localize it", () => {
  const route = readFileSync(join(process.cwd(), "src/app/api/projects/[id]/github/route.ts"), "utf8");
  assert.match(route, /error: githubPushError\(err, \{ connecting: true \}\), code: githubPushErrorCode\(err\)/);
  const panel = readFileSync(join(process.cwd(), "src/components/studio/deliverables-panel.tsx"), "utf8");
  assert.match(panel, /connectErrorText\(data\.code, dict\) \?\? data\.error/);
  const wizard = readFileSync(join(process.cwd(), "src/components/new-project/github-choice.tsx"), "utf8");
  // FW-B7: without a known code the wizard says it by status, never the server's English sentence.
  assert.match(wizard, /connectErrorText\(data\?\.code, dict\) \?\?\s*byCode \?\?\s*\(res\.status === 429 \? dict\.studio\.rateLimited/);
});
