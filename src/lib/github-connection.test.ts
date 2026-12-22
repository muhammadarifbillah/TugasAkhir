import { readFileSync } from "node:fs";
import { test } from "vitest";
import assert from "node:assert/strict";
import { githubConnection } from "./github-connection";
import { patCheckErrorCode } from "./github-push-error";

test("connected means an encrypted token is stored", () => {
  assert.deepEqual(githubConnection({ githubAccessTokenEncrypted: "enc", githubUsername: "arif" }), {
    state: "connected",
    connected: true,
    username: "arif",
  });
  assert.deepEqual(githubConnection({ githubAccessTokenEncrypted: "enc", githubUsername: null }), {
    state: "connected",
    connected: true,
    username: null,
  });
});

test("a username without a token needs a token, it is not connected", () => {
  assert.deepEqual(githubConnection({ githubAccessTokenEncrypted: null, githubUsername: "arif" }), {
    state: "needsToken",
    connected: false,
    username: "arif",
  });
});

test("no token and no username is not connected", () => {
  for (const user of [null, undefined, { githubAccessTokenEncrypted: null, githubUsername: null }]) {
    assert.deepEqual(githubConnection(user), { state: "none", connected: false, username: null });
  }
});

test("the result never carries the token or its length", () => {
  const out = githubConnection({ githubAccessTokenEncrypted: "secret-cipher", githubUsername: "arif" });
  assert.deepEqual(Object.keys(out).sort(), ["connected", "state", "username"]);
  assert.equal(JSON.stringify(out).includes("secret-cipher"), false);
});

test("a rejected token and an unreachable GitHub get different codes", () => {
  const err = (status?: number) => Object.assign(new Error("x"), status ? { status } : {});
  assert.equal(patCheckErrorCode(err(401)), "TOKEN_INVALID");
  assert.equal(patCheckErrorCode(err(403)), "TOKEN_INVALID");
  assert.equal(patCheckErrorCode(err()), "GITHUB_UNREACHABLE");
  assert.equal(patCheckErrorCode(err(502)), "GITHUB_UNREACHABLE");
  assert.equal(patCheckErrorCode(new TypeError("fetch failed")), "GITHUB_UNREACHABLE");
});

test("settings, profile and GET /api/user/github derive the state from the shared helper", () => {
  for (const path of [
    "src/app/[lang]/settings/page.tsx",
    "src/app/[lang]/profile/page.tsx",
    "src/app/api/user/github/route.ts",
  ]) {
    const src = readFileSync(path, "utf8");
    assert.match(src, /githubConnection\(/, path);
    assert.doesNotMatch(src, /user\??\.githubUsername \?/, path);
  }
});
