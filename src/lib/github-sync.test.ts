import { readFileSync } from "node:fs";
import { test } from "vitest";
import assert from "node:assert/strict";
import {
  autoSaveDecision,
  parseGithubSync,
  resetSyncForRepo,
  stageCommitMessage,
  withProjectLock,
} from "./github-sync";
import { syncErrorCode } from "./github-push-error";

test("parseGithubSync keeps valid fields and drops unknown or broken ones", () => {
  assert.deepEqual(parseGithubSync(null), {});
  assert.deepEqual(parseGithubSync("old string value"), {});
  assert.deepEqual(parseGithubSync([1, 2]), {});
  assert.deepEqual(
    parseGithubSync({
      auto: false,
      branch: "fuse/v1.0",
      sha: "abc123",
      last: { stage: "design", at: "2026-12-22T10:00:00.000Z", ok: true, commitUrl: "https://github.com/me/app/commit/abc123" },
      extra: "ignored",
    }),
    {
      auto: false,
      branch: "fuse/v1.0",
      sha: "abc123",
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

test("autoSaveDecision: repo first, then the per-project switch, then the token", () => {
  const repo = "https://github.com/me/app";
  assert.equal(autoSaveDecision({ githubRepo: null, hasToken: true, sync: {} }), "no_repo");
  assert.equal(autoSaveDecision({ githubRepo: repo, hasToken: true, sync: { auto: false } }), "off");
  assert.equal(autoSaveDecision({ githubRepo: repo, hasToken: false, sync: { auto: false } }), "off");
  assert.equal(autoSaveDecision({ githubRepo: repo, hasToken: false, sync: {} }), "no_token");
  // On by default once a repo is connected.
  assert.equal(autoSaveDecision({ githubRepo: repo, hasToken: true, sync: {} }), "push");
  assert.equal(autoSaveDecision({ githubRepo: repo, hasToken: true, sync: { auto: true } }), "push");
});

test("stage commit messages follow stage/<n>-<code>", () => {
  assert.equal(stageCommitMessage({ code: "analysis", orderIndex: 0 }), "stage/1-analysis: analysis completed");
  assert.equal(stageCommitMessage({ code: "testing", orderIndex: 3 }), "stage/4-testing: testing completed");
});

test("connecting another repo forgets the old branch but keeps an explicit off switch", () => {
  const old = { auto: false, branch: "fuse/v1.0", sha: "s", last: { stage: "design", at: "t", ok: true } };
  assert.deepEqual(resetSyncForRepo(old), { auto: false });
  assert.deepEqual(resetSyncForRepo({ auto: true, branch: "fuse/v1.0" }), {});
  assert.deepEqual(resetSyncForRepo({}), {});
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
  assert.match(route, /after\(\(\) => runStageSync\(/);
});

test("a manual push replays the stage history only when the repo has no stage commits yet", () => {
  const push = readFileSync("src/app/api/github/push/route.ts", "utf8");
  assert.match(push, /fresh && !sync\.branch \? await replay\(branch, parent\) : parent/);
});
