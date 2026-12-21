import { test } from "vitest";
import assert from "node:assert/strict";
import type { Adapter, AdapterAccount } from "next-auth/adapters";
import { withoutStoredTokens } from "./token-less-adapter";

const account = {
  userId: "u1",
  type: "oauth",
  provider: "github",
  providerAccountId: "42",
  access_token: "gho_secret",
  refresh_token: "ghr_secret",
  id_token: "idt_secret",
  scope: "read:user repo workflow",
  token_type: "bearer",
} as AdapterAccount;

test("linkAccount drops OAuth tokens but keeps the rest of the account", async () => {
  let saved: AdapterAccount | undefined;
  const fake = {
    linkAccount: async (a: AdapterAccount) => {
      saved = a;
      return a;
    },
  } as unknown as Adapter;

  await withoutStoredTokens(fake).linkAccount!(account);

  assert.equal(saved?.access_token, null);
  assert.equal(saved?.refresh_token, null);
  assert.equal(saved?.id_token, null);
  assert.equal(saved?.provider, "github");
  assert.equal(saved?.providerAccountId, "42");
  assert.equal(saved?.scope, "read:user repo workflow");
  assert.equal(account.access_token, "gho_secret");
});

test("other adapter methods are passed through untouched", () => {
  const getUser = async () => null;
  const fake = { getUser, linkAccount: async (a: AdapterAccount) => a } as unknown as Adapter;
  assert.equal(withoutStoredTokens(fake).getUser, getUser);
});
