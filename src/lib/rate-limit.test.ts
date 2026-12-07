import { test } from "vitest";
import assert from "node:assert/strict";

import { getRemainingRequests, rateLimited, rateLimitedAny } from "./rate-limit";

test("rateLimited blocks after the limit within the window", () => {
  const key = `test:${Math.random()}`;
  assert.equal(rateLimited(key, 2, 60_000), false);
  assert.equal(rateLimited(key, 2, 60_000), false);
  assert.equal(rateLimited(key, 2, 60_000), true);
});

test("getRemainingRequests decreases after a hit", () => {
  const key = `remain:${Math.random()}`;
  assert.equal(getRemainingRequests(key, 3, 60_000), 3);
  rateLimited(key, 3, 60_000);
  assert.equal(getRemainingRequests(key, 3, 60_000), 2);
});

test("rateLimitedAny reports when any bucket is exceeded", () => {
  const key = `any:${Math.random()}`;
  assert.equal(rateLimitedAny([{ key, limit: 1, windowMs: 60_000 }]), false);
  assert.equal(rateLimitedAny([{ key, limit: 1, windowMs: 60_000 }]), true);
});

test("rateLimitedAny blocks on the account budget before the address budget", () => {
  const email = `login:email:${Math.random()}`;
  const ip = `login:ip:${Math.random()}`;
  const checks = () => [
    { key: email, limit: 1, windowMs: 60_000 },
    { key: ip, limit: 5, windowMs: 60_000 },
  ];
  assert.equal(rateLimitedAny(checks()), false);
  assert.equal(rateLimitedAny(checks()), true);
  // Both buckets recorded the hit, so the address budget keeps shrinking.
  assert.equal(getRemainingRequests(ip, 5, 60_000), 3);
});

test("rateLimitedAny blocks on the address budget when the account has room", () => {
  const email = `login:email:${Math.random()}`;
  const ip = `login:ip:${Math.random()}`;
  const checks = () => [
    { key: email, limit: 5, windowMs: 60_000 },
    { key: ip, limit: 1, windowMs: 60_000 },
  ];
  assert.equal(rateLimitedAny(checks()), false);
  assert.equal(rateLimitedAny(checks()), true);
  assert.equal(getRemainingRequests(email, 5, 60_000), 3);
});
