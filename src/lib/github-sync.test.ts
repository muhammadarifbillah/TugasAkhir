import { readFileSync } from "node:fs";
import { test } from "vitest";
import assert from "node:assert/strict";
import {
  autoSaveDecision,
  mergeGithubSync,
  parseGithubSync,
  stageCommitMessage,
  withProjectLock,
} from "./github-sync";
import { githubErrorLogLine, githubPushError, syncErrorCode } from "./github-push-error";

const REPO = "https://github.com/me/app";

test("parseGithubSync keeps valid fields and drops unknown or broken ones", () => {
  assert.deepEqual(parseGithubSync(null), {});
  assert.deepEqual(parseGithubSync("old string value"), {});
  assert.deepEqual(parseGithubSync([1, 2]), {});
  assert.deepEqual(
    parseGithubSync({
      auto: false,
      repo: REPO,
      branch: "fuse/v1.0",
      sha: "abc123",
      last: { stage: "design", at: "2026-12-22T10:00:00.000Z", ok: true, commitUrl: "https://github.com/me/app/commit/abc123" },
      extra: "ignored",
    }),
    {
      auto: false,
      repo: REPO,
      branch: "fuse/v1.0",
      last: { stage: "design", at: "2026-12-22T10:00:00.000Z", ok: true, commitUrl: "https://github.com/me/app/commit/abc123" },
    },
  );
  // One broken field does not cost the others.
  assert.deepEqual(parseGithubSync({ auto: "yes", branch: "fuse/v1.0" }), { branch: "fuse/v1.0" });
  assert.deepEqual(parseGithubSync({ last: { stage: "x" } }), {});
});

test("a commit link is only kept when it points at github.com", () => {
  const last = { stage: "design", at: "2026-12-22T10:00:00.000Z", ok: true, commitUrl: "javascript:alert(1)" };
  assert.equal(parseGithubSync({ last }).last?.commitUrl, undefined);
  assert.equal(parseGithubSync({ last }).last?.ok, true);
});

test("autoSaveDecision pushes only after an explicit yes; a project that never answered is asked", () => {
  assert.equal(autoSaveDecision({ githubRepo: null, hasToken: true, sync: { auto: true } }), "no_repo");
  // Projects that connected a repo before auto-save existed have no answer: nothing is pushed.
  assert.equal(autoSaveDecision({ githubRepo: REPO, hasToken: true, sync: {} }), "ask");
  assert.equal(autoSaveDecision({ githubRepo: REPO, hasToken: false, sync: {} }), "ask");
  assert.equal(autoSaveDecision({ githubRepo: REPO, hasToken: true, sync: { auto: false } }), "off");
  assert.equal(autoSaveDecision({ githubRepo: REPO, hasToken: false, sync: { auto: false } }), "off");
  assert.equal(autoSaveDecision({ githubRepo: REPO, hasToken: false, sync: { auto: true } }), "no_token");
  assert.equal(autoSaveDecision({ githubRepo: REPO, hasToken: true, sync: { auto: true } }), "push");
});

test("stage commit messages follow stage/<n>-<code>", () => {
  assert.equal(stageCommitMessage({ code: "analysis", orderIndex: 0 }), "stage/1-analysis: analysis completed");
  assert.equal(stageCommitMessage({ code: "testing", orderIndex: 3 }), "stage/4-testing: testing completed");
});

// mergeGithubSync is the TypeScript twin of the SQL in patchGithubSync (github-sync-job.ts).
test("mergeGithubSync: each writer changes only its own keys", () => {
  const last = { stage: "design", at: "t", ok: true };
  const cur = { auto: false, repo: REPO, branch: "fuse/v1.0", last };
  // The job writes branch/last; the user's switch survives.
  assert.deepEqual(mergeGithubSync(cur, { set: { branch: "fuse/v1.0-x", last: { ...last, stage: "testing" } } }), {
    auto: false,
    repo: REPO,
    branch: "fuse/v1.0-x",
    last: { ...last, stage: "testing" },
  });
  // The switch writes auto; the job's branch/last survive.
  assert.deepEqual(mergeGithubSync(cur, { set: { auto: true } }), { ...cur, auto: true });
  // A non-object old value counts as empty.
  assert.deepEqual(mergeGithubSync("old", { set: { auto: true } }), { auto: true });
  assert.deepEqual(mergeGithubSync(null, { set: {} }), {});
});

test("mergeGithubSync: another repo forgets branch and last, keeps an explicit off; the same repo keeps them", () => {
  const cur = { auto: false, repo: REPO, branch: "fuse/v1.0", last: { stage: "design", at: "t", ok: true } };
  const other = "https://github.com/me/other";
  assert.deepEqual(mergeGithubSync(cur, { resetFor: other, set: { repo: other } }), { auto: false, repo: other });
  assert.deepEqual(mergeGithubSync(cur, { resetFor: REPO, set: { repo: REPO } }), cur);
  // Rows from before `repo` was stored are reset once.
  assert.deepEqual(mergeGithubSync({ branch: "fuse/v1.0" }, { resetFor: REPO, set: { repo: REPO } }), { repo: REPO });
});

test("no writer reads githubSync and writes the whole column back", () => {
  for (const file of [
    "src/lib/github-sync-job.ts",
    "src/app/api/github/push/route.ts",
    "src/app/api/projects/[id]/github/route.ts",
    "src/app/api/projects/[id]/github/sync/route.ts",
  ]) {
    const src = readFileSync(file, "utf8");
    assert.doesNotMatch(src, /githubSync:(?!\s*true\b)/, file);
  }
  const job = readFileSync("src/lib/github-sync-job.ts", "utf8");
  assert.match(job, /\$executeRaw`/);
  assert.match(job, /AND "githubRepo" = \$\{/);
});

test("crashes and GitHub errors are logged without the error object or GitHub's response body", () => {
  const err = Object.assign(new Error("Bad credentials token=ghp_secret"), {
    status: 401,
    response: { data: { message: "body with secrets" } },
  });
  const line = githubErrorLogLine(err);
  assert.match(line, /status=401/);
  assert.match(line, /code=AUTH/);
  assert.doesNotMatch(line, /secret|Bad credentials/);
  for (const file of ["src/app/api/github/push/route.ts", "src/app/api/projects/[id]/github/route.ts"]) {
    assert.doesNotMatch(readFileSync(file, "utf8"), /console\.\w+\([^)]*,\s*err\)/, file);
  }
});

test("withProjectLock runs one job per project at a time, in order, and a failure does not block the next", async () => {
  const log: string[] = [];
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const first = withProjectLock("p1", async () => {
    log.push("first:start");
    await gate;
    log.push("first:end");
    throw new Error("boom");
  });
  const second = withProjectLock("p1", async () => {
    log.push("second");
    return 2;
  });
  const other = withProjectLock("p2", async () => {
    log.push("other");
  });
  await other;
  assert.deepEqual(log, ["first:start", "other"]);
  release();
  await assert.rejects(first, /boom/);
  assert.equal(await second, 2);
  assert.deepEqual(log, ["first:start", "other", "first:end", "second"]);
});

test("syncErrorCode maps GitHub answers to codes the panel can explain", () => {
  const err = (status?: number, message = "x") => Object.assign(new Error(message), status ? { status } : {});
  assert.equal(syncErrorCode(err(401)), "AUTH");
  assert.equal(syncErrorCode(err(403)), "FORBIDDEN");
  assert.equal(syncErrorCode(err(404)), "REPO_NOT_FOUND");
  assert.equal(syncErrorCode(err(422, "Update is not a fast forward")), "CONFLICT");
  assert.equal(syncErrorCode(Object.assign(new Error("aborted"), { name: "AbortError" })), "TIMEOUT");
  assert.equal(syncErrorCode(err(500)), "FAILED");
  assert.equal(syncErrorCode("weird"), "FAILED");
});

test("auto-save never records a deliverable and the stage route schedules it with after()", () => {
  const job = readFileSync("src/lib/github-sync-job.ts", "utf8");
  assert.doesNotMatch(job, /deliverable/i);
  assert.match(job, /withProjectLock\(/);
  const route = readFileSync("src/app/api/stages/complete/route.ts", "utf8");
  assert.match(route, /import \{[^}]*\bafter\b[^}]*\} from "next\/server"/);
  assert.match(route, /after\(\(\) =>\s*runStageSync\([^)]*\)\.catch\(/);
  assert.match(route, /githubErrorLogLine\(err\)/);
  // An interrupted job must show as unfinished, never as the previous success.
  assert.match(job, /code: "PENDING"/);
});

test("a manual push replays the stage history only when the repo has no stage commits yet", () => {
  const push = readFileSync("src/app/api/github/push/route.ts", "utf8");
  assert.match(push, /fresh && !sync\.branch && !\(await hasStageCommits\(/);
  // The recorded branch path skips unchanged trees and retries a moved head once, like auto-save.
  assert.match(push, /commitOnBranch\(/);
});

test("a 403 is explained as a missing permission, an organisation rule or a rate limit", () => {
  const err = Object.assign(new Error("Forbidden"), { status: 403 });
  for (const text of [githubPushError(err), githubPushError(err, { hasWorkflows: true })]) {
    assert.match(text, /permission/i);
    assert.match(text, /organi[sz]ation/i);
    assert.match(text, /rate limit/i);
  }
});
