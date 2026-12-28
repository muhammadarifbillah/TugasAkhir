import { readFileSync } from "node:fs";
import { test } from "vitest";
import assert from "node:assert/strict";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { PAT_ERROR_CODES, githubConnection, patErrorText } from "./github-connection";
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

test("a rejected token, GitHub's own limits and an unreachable GitHub get different codes", () => {
  const err = (status?: number) => Object.assign(new Error("x"), status ? { status } : {});
  assert.equal(patCheckErrorCode(err(401)), "TOKEN_INVALID");
  assert.equal(patCheckErrorCode(err(404)), "TOKEN_INVALID");
  assert.equal(patCheckErrorCode(err(403)), "GITHUB_LIMITED");
  assert.equal(patCheckErrorCode(err(429)), "GITHUB_LIMITED");
  assert.equal(patCheckErrorCode(err()), "GITHUB_UNREACHABLE");
  assert.equal(patCheckErrorCode(err(502)), "GITHUB_UNREACHABLE");
  assert.equal(patCheckErrorCode(new TypeError("fetch failed")), "GITHUB_UNREACHABLE");
});

test("every token-check code has its own localized sentence, used by Settings and the wizard", () => {
  for (const dict of [en, id] as unknown as Dictionary[]) {
    const texts = PAT_ERROR_CODES.map((code) => patErrorText(code, dict));
    assert.equal(new Set(texts).size, texts.length);
    for (const t of texts) assert.ok(t && t.length > 10);
    assert.equal(patErrorText("SOMETHING_ELSE", dict), dict.studio.requestFailed);
  }
  const route = readFileSync("src/app/api/user/github/route.ts", "utf8");
  for (const code of ["TOKEN_TOO_SHORT", "RATE_LIMITED"]) assert.match(route, new RegExp(`code: "${code}"`));
  for (const [check, field] of [
    ["src/components/settings/github-actions.tsx", "src/components/settings/github-actions.tsx"],
    ["src/components/new-project/use-create-project.ts", "src/components/new-project-dialog.tsx"],
  ]) {
    assert.match(readFileSync(check, "utf8"), /patErrorText\(/, check);
    assert.match(readFileSync(field, "utf8"), /autoComplete="new-password"/, field);
  }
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
