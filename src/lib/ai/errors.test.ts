import { test } from "vitest";
import assert from "node:assert/strict";

import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import {
  classifyProviderError,
  EmptyModelOutputError,
  EndpointBlockedError,
  NoModelConfiguredError,
  PROVIDER_ERROR_CODES,
} from "./errors";
import { BASE_URL_RULE_ERRORS } from "./key-base-url";

test("classifies missing model config and empty output", () => {
  assert.equal(classifyProviderError(new NoModelConfiguredError("x"))?.code, "NO_MODEL_CONFIGURED");
  assert.equal(classifyProviderError(new EmptyModelOutputError())?.code, "EMPTY_OUTPUT");
});

test("a missing model shows people a sentence, not the error code", () => {
  const info = classifyProviderError(new NoModelConfiguredError());
  assert.equal(info?.code, "NO_MODEL_CONFIGURED");
  assert.notEqual(info?.message, "NO_MODEL_CONFIGURED");
  assert.match(info?.message ?? "", /Settings/);
});

test("classifies a provider 503 overload, even wrapped in an AI_RetryError", () => {
  const inner = Object.assign(new Error("Service Unavailable"), {
    name: "AI_APICallError",
    statusCode: 503,
    responseBody:
      '{"error":{"code":503,"message":"This model is currently experiencing high demand."}}',
  });
  const wrapped = Object.assign(new Error("Failed after 3 attempts"), {
    name: "AI_RetryError",
    lastError: inner,
    errors: [inner],
  });

  const info = classifyProviderError(wrapped);
  assert.equal(info?.status, 503);
  assert.equal(info?.code, "AI_OVERLOADED");
});

test("classifies timeouts and rate limits", () => {
  const timeout = Object.assign(new Error("aborted"), { name: "TimeoutError" });
  assert.equal(classifyProviderError(timeout)?.code, "AI_TIMEOUT");

  const rate = Object.assign(new Error("rate limit exceeded"), {
    name: "AI_APICallError",
    statusCode: 429,
  });
  assert.equal(classifyProviderError(rate)?.code, "AI_RATE_LIMITED");
});

test("returns null for unclassified errors", () => {
  assert.equal(classifyProviderError(new Error("boom")), null);
});

const apiError = (statusCode: number | undefined, responseBody: string, message = "API call failed") =>
  Object.assign(new Error(message), { name: "AI_APICallError", statusCode, responseBody });

test("tells a wrong key apart from a model that is gone", () => {
  assert.equal(classifyProviderError(apiError(401, '{"error":{"message":"Incorrect API key provided"}}'))?.code, "AI_AUTH");
  assert.equal(
    classifyProviderError(apiError(404, '{"error":{"message":"The model `x` does not exist","code":"model_not_found"}}'))?.code,
    "AI_MODEL",
  );
  assert.equal(classifyProviderError(apiError(400, '{"error":{"message":"model is not supported"}}'))?.code, "AI_MODEL");
});

test("classifies no credit before the generic quota/rate-limit rule", () => {
  assert.equal(classifyProviderError(apiError(402, '{"error":{"message":"Insufficient Balance"}}'))?.code, "AI_NO_CREDIT");
  assert.equal(
    classifyProviderError(apiError(429, '{"error":{"message":"You exceeded your current quota","code":"insufficient_quota"}}'))?.code,
    "AI_NO_CREDIT",
  );
  assert.equal(
    classifyProviderError(apiError(400, '{"error":{"message":"Your credit balance is too low to access the API"}}'))?.code,
    "AI_NO_CREDIT",
  );
});

test("classifies a blocked region before the generic 403 rule", () => {
  assert.equal(
    classifyProviderError(apiError(403, '{"error":{"code":"unsupported_country_region_territory"}}'))?.code,
    "AI_REGION",
  );
  assert.equal(classifyProviderError(apiError(400, '{"error":{"message":"User location is not supported for the API use."}}'))?.code, "AI_REGION");
});

test("classifies an unreachable or wrong base URL", () => {
  assert.equal(classifyProviderError(apiError(404, "<html>Not Found</html>"))?.code, "AI_BASE_URL");
  assert.equal(
    classifyProviderError(apiError(undefined, "", "Cannot connect to API: getaddrinfo ENOTFOUND llm.example.com"))?.code,
    "AI_BASE_URL",
  );
  assert.equal(classifyProviderError(Object.assign(new Error("bad json"), { name: "AI_JSONParseError" }))?.code, "AI_BASE_URL");
});

test("classifies a blocked endpoint, also when wrapped, without leaking the address", () => {
  const blocked = new EndpointBlockedError("blocked_address");
  const wrapped = Object.assign(new Error("Failed after 1 attempt"), { name: "AI_RetryError", lastError: blocked, errors: [blocked] });
  const info = classifyProviderError(wrapped);
  assert.equal(info?.code, "AI_BLOCKED_ENDPOINT");
  assert.doesNotMatch(info?.message ?? "", /\d+\.\d+\.\d+\.\d+/);
  assert.equal(classifyProviderError(new EndpointBlockedError("redirect"))?.code, "AI_BLOCKED_ENDPOINT");
  assert.equal(classifyProviderError(new EndpointBlockedError("dns_failed"))?.code, "AI_BASE_URL");
});

test("every classifier reason has a sentence in both languages", () => {
  for (const d of [en, id]) {
    const reasons = (d.settings as unknown as { reasons: Record<string, string> }).reasons;
    for (const code of [...PROVIDER_ERROR_CODES, "AI_UNKNOWN", "MODEL_REQUIRED", ...BASE_URL_RULE_ERRORS]) {
      assert.ok(reasons?.[code]?.trim(), code);
    }
  }
  assert.notEqual(
    (en.settings as unknown as { reasons: Record<string, string> }).reasons.AI_MODEL,
    (id.settings as unknown as { reasons: Record<string, string> }).reasons.AI_MODEL,
  );
});
