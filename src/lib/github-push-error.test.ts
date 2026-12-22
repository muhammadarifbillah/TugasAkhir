import { test } from "vitest";
import assert from "node:assert/strict";

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { githubPushError, githubPushErrorCode } from "./github-push-error";

const fail = (status: number, message: string) => Object.assign(new Error(message), { status });

test("githubPushError maps Octokit failures by status, not only by message text", () => {
  // Fine-grained PATs without Administration: write get this 403, whose message has no "403".
  assert.match(githubPushError(fail(403, "Resource not accessible by personal access token")), /denied write access/);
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
