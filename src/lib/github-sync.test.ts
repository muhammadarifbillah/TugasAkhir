import { readFileSync } from "node:fs";
import { test } from "vitest";
import assert from "node:assert/strict";
import { autoSaveAfterVisibility, connectAutoPreset } from "./github-auto-save";
import {
  DISCONNECT_PATCH,
  autoSaveDecision,
  mergeGithubSync,
  parseGithubSync,
  stageCommitMessage,
  syncForRepo,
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

test("switching the visibility picker to public unticks the pre-ticked auto-save box", () => {
  assert.equal(autoSaveAfterVisibility(true, "public"), false);
  assert.equal(autoSaveAfterVisibility(false, "public"), false);
  assert.equal(autoSaveAfterVisibility(true, "private"), true);
  assert.equal(autoSaveAfterVisibility(false, "private"), false);
  for (const file of ["src/components/new-project/github-choice.tsx", "src/components/studio/deliverables-panel.tsx"]) {
    assert.match(readFileSync(file, "utf8"), /autoSaveAfterVisibility\(/);
  }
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
  assert.deepEqual(mergeGithubSync(cur, { resetFor: other, set: { repo: other } }, REPO), { auto: false, repo: other });
  assert.deepEqual(mergeGithubSync(cur, { resetFor: REPO, set: { repo: REPO } }, REPO), cur);
});

test("mergeGithubSync: a yes for one repo never carries over to another repo", () => {
  const other = "https://github.com/me/other";
  const yes = { auto: true, repo: REPO, branch: "fuse/v1.0" };
  assert.deepEqual(mergeGithubSync(yes, { resetFor: other, set: { repo: other } }, null), { repo: other });
  // The connecting screen's own answer still wins.
  assert.deepEqual(mergeGithubSync(yes, { resetFor: other, set: { repo: other, auto: true } }, null), { repo: other, auto: true });
});

test("mergeGithubSync: a row without `repo` belongs to the project's current repo, so its branch is kept", () => {
  const old = { auto: true, branch: "fuse/v1.0" };
  assert.deepEqual(mergeGithubSync(old, { resetFor: REPO, set: { repo: REPO } }, REPO), { ...old, repo: REPO });
  assert.deepEqual(mergeGithubSync(old, { resetFor: REPO, set: { repo: REPO } }, null), { repo: REPO });
});

test("syncForRepo: the stored state only counts for its own repo; elsewhere only an explicit off survives", () => {
  const other = "https://github.com/me/other";
  const s = { auto: true, repo: REPO, branch: "fuse/v1.0", last: { stage: "design", at: "t", ok: true } };
  assert.deepEqual(syncForRepo(s, REPO), s);
  assert.deepEqual(syncForRepo(s, other), {});
  assert.deepEqual(syncForRepo({ ...s, auto: false }, other), { auto: false });
  // No repo key: treated as the project's repo.
  assert.deepEqual(syncForRepo({ auto: true, branch: "fuse/v1.0" }, REPO), { auto: true, branch: "fuse/v1.0" });
});

test("disconnecting means stop: the answer is dropped, repo and branch stay so the history continues", () => {
  for (const auto of [true, false]) {
    const out = mergeGithubSync({ auto, repo: REPO, branch: "fuse/v1.0" }, DISCONNECT_PATCH(REPO), REPO);
    assert.deepEqual(out, { repo: REPO, branch: "fuse/v1.0" });
    // Pushing to the same repo again by URL asks again instead of silently resuming.
    assert.equal(autoSaveDecision({ githubRepo: REPO, hasToken: true, sync: syncForRepo(out, REPO) }), "ask");
    // The connect checkbox starts ticked under the notice.
    assert.equal(connectAutoPreset(syncForRepo(out, null)), true);
  }
});

test("connectAutoPreset: off stays off, nothing stored or yes is ticked", () => {
  assert.equal(connectAutoPreset({}), true);
  assert.equal(connectAutoPreset({ auto: true }), true);
  assert.equal(connectAutoPreset({ auto: false }), false);
});

test("the panel takes the stored state after a disconnect and after a toggle; both switch instances follow it", () => {
  const panel = readFileSync("src/components/studio/deliverables-panel.tsx", "utf8");
  assert.match(panel, /setSync\(data\?\.githubSync \?\? \{\}\);\s*setConnectAuto\(connectAutoPreset\(data\?\.githubSync \?\? \{\}\)\)/);
  assert.match(panel, /useState\(connectAutoPreset\(githubSync\)\)/);
  assert.match(panel, /onChange=\{setSync\}/);
  const status = readFileSync("src/components/studio/github-sync-status.tsx", "utf8");
  assert.match(status, /onChange\?\.\(\{ \.\.\.sync, auto: next \}\);\s*router\.refresh\(\);/);
  const studio = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
  assert.match(studio, /const syncRepo = isHandover \? null : project\.githubRepo;/);
  assert.match(studio, /key=\{`\$\{syncRepo\}\|\$\{String\(project\.githubSync\.auto\)\}`\}/);
  const route = readFileSync("src/app/api/projects/[id]/github/route.ts", "utf8");
  assert.match(route, /githubSync: syncForRepo\(parseGithubSync\(stored\?\.githubSync\), null\)/);
  assert.match(route, /DISCONNECT_PATCH\(project\.githubRepo\)/);
});

test("PATCH and DELETE refuse with REPO_CHANGED when the repo changed meanwhile (0 rows), localized in the UI", () => {
  for (const file of ["src/app/api/projects/[id]/github/route.ts", "src/app/api/projects/[id]/github/sync/route.ts"]) {
    const src = readFileSync(file, "utf8");
    assert.match(src, /=== 0\)[\s\S]{0,200}code: "REPO_CHANGED"[\s\S]{0,40}status: 409/, file);
  }
  for (const file of ["src/components/studio/deliverables-panel.tsx", "src/components/studio/github-sync-status.tsx"]) {
    assert.match(readFileSync(file, "utf8"), /REPO_CHANGED[\s\S]{0,80}syncRepoChanged/, file);
  }
});

test("disconnect A, manual push to B, complete a stage: the project is asked, nothing is pushed", () => {
  const other = "https://github.com/me/other";
  let stored: unknown = { auto: true, repo: REPO, branch: "fuse/v1.0" };
  // Disconnect keeps the state tied to A (repo key written, githubRepo becomes NULL).
  stored = mergeGithubSync(stored, DISCONNECT_PATCH(REPO), REPO);
  // The first manual push records B and its branch; it asks nothing, so it writes no `auto`.
  stored = mergeGithubSync(stored, { resetFor: other, set: { repo: other, branch: "fuse/v1.0" } }, null);
  const sync = syncForRepo(parseGithubSync(stored), other);
  assert.equal(autoSaveDecision({ githubRepo: other, hasToken: true, sync }), "ask");
});

test("Try again only runs for a project that answered; an explicit off still allows the one clicked retry", () => {
  assert.equal(autoSaveDecision({ githubRepo: REPO, hasToken: true, sync: {}, retry: true }), "ask");
  assert.equal(autoSaveDecision({ githubRepo: REPO, hasToken: true, sync: { auto: false }, retry: true }), "push");
  const route = readFileSync("src/app/api/projects/[id]/github/sync/route.ts", "utf8");
  assert.match(route, /code: "NOT_ANSWERED"/);
});

test("routes hand the stored, repo-aware sync state back to the panel; the panel never assumes a value", () => {
  for (const file of ["src/app/api/projects/[id]/github/route.ts", "src/app/api/github/push/route.ts"]) {
    assert.match(readFileSync(file, "utf8"), /githubSync: syncForRepo\(/, file);
  }
  const panel = readFileSync("src/components/studio/deliverables-panel.tsx", "utf8");
  assert.doesNotMatch(panel, /\{ auto: true \}/);
  const page = readFileSync("src/app/[lang]/studio/[projectId]/[stage]/page.tsx", "utf8");
  assert.match(page, /githubSync: syncForRepo\(parseGithubSync\(project\.githubSync\), project\.githubRepo\)/);
});

test("the SQL mirrors the merge rules: missing repo = current githubRepo, true dropped on a repo change, updatedAt bumped", () => {
  const job = readFileSync("src/lib/github-sync-job.ts", "utf8");
  assert.match(job, /COALESCE\(\$\{OBJECT_OR_EMPTY\}->>'repo', "githubRepo"\)/);
  assert.match(job, /- 'auto'\) \|\| \(CASE WHEN \$\{OBJECT_OR_EMPTY\}->'auto' = 'false'::jsonb/);
  assert.match(job, /"updatedAt" = now\(\) AT TIME ZONE 'UTC'/);
  // patch.drop removes keys in the same statement (the disconnect drops the answer).
  assert.match(job, /patch\.drop/);
  assert.match(job, /"githubRepo" IS NULL OR "githubRepo" = /);
  const schema = readFileSync("prisma/schema.prisma", "utf8");
  assert.doesNotMatch(schema.match(/githubSync\s+Json\?.*$/m)?.[0] ?? "", /sha/);
});

test("no writer reads githubSync and writes the whole column back", () => {
  for (const file of [
    "src/lib/github-sync-job.ts",
    "src/app/api/github/push/route.ts",
    "src/app/api/projects/[id]/github/route.ts",
    "src/app/api/projects/[id]/github/sync/route.ts",
  ]) {
    const src = readFileSync(file, "utf8");
    // Allowed: selecting the column and returning the repo-aware state in a response.
    assert.doesNotMatch(src, /githubSync:(?!\s*true\b|\s*syncForRepo\()/, file);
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
