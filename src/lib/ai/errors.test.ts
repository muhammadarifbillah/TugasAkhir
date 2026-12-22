import { test } from "vitest";
import assert from "node:assert/strict";

import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import {
  aiErrorLogLine,
  classifyProviderError,
  EmptyModelOutputError,
  EndpointBlockedError,
  markCustomEndpoint,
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
  assert.equal(classifyProviderError(apiError(400, '{"error":{"message":"Invalid model: foo-1"}}'))?.code, "AI_MODEL");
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

test("classifies an unreachable or wrong base URL (custom endpoint)", () => {
  const custom = { customEndpoint: true };
  assert.equal(classifyProviderError(apiError(404, "<html>Not Found</html>"), custom)?.code, "AI_BASE_URL");
  assert.equal(
    classifyProviderError(apiError(undefined, "", "Cannot connect to API: getaddrinfo ENOTFOUND llm.example.com"), custom)?.code,
    "AI_BASE_URL",
  );
});

test("an upstream 5xx is the provider's own problem (M2)", () => {
  for (const status of [500, 502, 504]) {
    const info = classifyProviderError(apiError(status, '{"error":{"message":"Internal error"}}'));
    assert.equal(info?.code, "AI_UPSTREAM", String(status));
    assert.equal(info?.status, 502);
  }
  // A 5xx body that mentions auth or credit is still the provider's own problem.
  assert.equal(classifyProviderError(apiError(500, '{"error":{"message":"unauthorized upstream worker"}}'))?.code, "AI_UPSTREAM");
  assert.equal(classifyProviderError(apiError(502, '{"error":"insufficient credits on upstream pool"}'))?.code, "AI_UPSTREAM");
  assert.equal(classifyProviderError(apiError(undefined, "", "unauthorized"))?.code, "AI_AUTH");
  // 503 keeps its own "overloaded" reason.
  assert.equal(classifyProviderError(apiError(503, ""))?.code, "AI_OVERLOADED");
});

test("a 200 with a broken body is a format problem, not a base-URL problem (M3)", () => {
  const custom = { customEndpoint: true };
  const invalidJson = (responseBody: string) =>
    Object.assign(new Error("Invalid JSON response"), {
      name: "AI_APICallError",
      statusCode: 200,
      responseBody,
      cause: Object.assign(new Error("JSON parsing failed"), { name: "AI_JSONParseError", text: responseBody }),
    });
  assert.equal(classifyProviderError(invalidJson("{not json"), custom)?.code, "AI_BAD_RESPONSE");
  assert.equal(classifyProviderError(invalidJson("{not json"))?.code, "AI_BAD_RESPONSE");
  const wrongShape = Object.assign(new Error("Invalid JSON response"), {
    name: "AI_APICallError",
    statusCode: 200,
    responseBody: '{"hello":1}',
    cause: Object.assign(new Error("Type validation failed"), { name: "AI_TypeValidationError" }),
  });
  assert.equal(classifyProviderError(wrongShape, custom)?.code, "AI_BAD_RESPONSE");
  assert.equal(classifyProviderError(Object.assign(new Error("bad json"), { name: "AI_JSONParseError" }), custom)?.code, "AI_BAD_RESPONSE");
  // An HTML page on a custom endpoint usually means the base URL points at a website.
  assert.equal(classifyProviderError(invalidJson("<!DOCTYPE html><html></html>"), custom)?.code, "AI_BASE_URL");
  assert.equal(classifyProviderError(invalidJson("<!DOCTYPE html><html></html>"))?.code, "AI_BAD_RESPONSE");
});

test("a built-in provider's 404 or unreachable address gets a neutral reason, not 'check the base URL'", () => {
  assert.equal(classifyProviderError(apiError(404, "<html>Not Found</html>"))?.code, "AI_ENDPOINT");
  assert.equal(
    classifyProviderError(apiError(undefined, "", "Cannot connect to API: getaddrinfo ENOTFOUND api.example.com"))?.code,
    "AI_ENDPOINT",
  );
});

test("an HTML 404 whose navigation says 'Models' is not a model problem", () => {
  const html = '<html><nav><a href="/models">Models</a><a href="/pricing">Pricing</a></nav><h1>404 Not Found</h1></html>';
  assert.equal(classifyProviderError(apiError(404, html), { customEndpoint: true })?.code, "AI_BASE_URL");
  assert.equal(classifyProviderError(apiError(404, html))?.code, "AI_ENDPOINT");
});

test("a JSON 404 that echoes a path containing /models is not a model problem", () => {
  for (const body of [
    '{"detail":"Not Found: /v1/models/chat/completions"}',
    '{"message":"Route POST:/api/models/chat/completions not found","error":"Not Found","statusCode":404}',
  ]) {
    assert.equal(classifyProviderError(apiError(404, body), { customEndpoint: true })?.code, "AI_BASE_URL", body);
  }
});

test("only a real unknown-model answer says the key works but the model is gone", () => {
  for (const body of [
    '{"error":{"message":"The model `gpt-x` does not exist or you do not have access to it.","type":"invalid_request_error","code":"model_not_found"}}',
    '{"type":"error","error":{"type":"not_found_error","message":"model: claude-old"}}',
    '[{"error":{"code":404,"message":"models/gemini-old is not found for API version v1main.","status":"NOT_FOUND"}}]',
    '{"error":{"message":"Unknown model: foo/bar"}}',
  ]) {
    assert.equal(classifyProviderError(apiError(404, body))?.code, "AI_MODEL", body);
  }
});

test("other model-related 400s are not 'model not available'", () => {
  for (const body of [
    '{"error":{"message":"Unsupported parameter: \'max_tokens\' is not supported with this model. Use \'max_completion_tokens\' instead."}}',
    '{"error":{"message":"This model\'s maximum context length is 128000 tokens. However, your messages resulted in 130000 tokens.","code":"context_length_exceeded"}}',
  ]) {
    assert.notEqual(classifyProviderError(apiError(400, body))?.code, "AI_MODEL", body);
  }
});

test("an invalid URL has its own reason", () => {
  assert.equal(classifyProviderError(new EndpointBlockedError("invalid_url"))?.code, "AI_INVALID_URL");
  assert.equal(classifyProviderError(new EndpointBlockedError("too_large"))?.code, "AI_TOO_LARGE");
});

test("the log line carries only name, status and our code: no body, URL or provider message", () => {
  const err = Object.assign(new Error("evil <script> from provider"), {
    name: "AI_APICallError",
    statusCode: 404,
    url: "https://secret-host.internal/v1/chat/completions",
    responseBody: '{"error":"attacker text"}',
    requestBodyValues: { messages: [{ content: "user prompt" }] },
  });
  const line = aiErrorLogLine(err, { customEndpoint: true });
  assert.match(line, /AI_APICallError/);
  assert.match(line, /404/);
  assert.match(line, /AI_BASE_URL/);
  for (const leak of ["evil", "secret-host", "attacker", "user prompt"]) assert.doesNotMatch(line, new RegExp(leak));
});

test("fake stack frames inside a provider message never reach the log, also when wrapped", () => {
  // A provider error: its message is never logged, so only the stack frames could leak it.
  const direct = Object.assign(new Error("boom\n    at SECRET1 (evil.js:1:1)"), { name: "AI_TypeValidationError" });
  assert.doesNotMatch(aiErrorLogLine(direct), /SECRET1/);
  assert.match(aiErrorLogLine(direct), / at /); // real frames stay

  const inner = Object.assign(new Error("Bad Request\n    at SECRET2 (evil.js:1:1)"), { name: "AI_APICallError", statusCode: 400 });
  const outer = Object.assign(new Error("Failed after 3 attempts. Last error: Bad Request\n    at SECRET3 (evil.js:2:2)"), {
    name: "AI_RetryError",
    lastError: inner,
    errors: [inner],
  });
  const line = aiErrorLogLine(outer);
  assert.doesNotMatch(line, /SECRET2|SECRET3/);
  assert.doesNotMatch(aiErrorLogLine(inner), /SECRET2/);
});

test("our own error message is logged, collapsed and cut to 200 characters", () => {
  assert.match(aiErrorLogLine(new Error("Project stage not found")), /msg=Project stage not found/);
  const long = aiErrorLogLine(new Error(`line one\n\n   line two ${"x".repeat(400)}`));
  const msg = /msg=(.*?)(?: at |$)/.exec(long)?.[1] ?? "";
  assert.ok(msg.startsWith("line one line two "), msg);
  assert.ok(msg.length <= 200, String(msg.length));
});

test("messages that can carry prompts, provider text or addresses are not logged", () => {
  const prisma = Object.assign(new Error("Invalid `prisma.message.create()` invocation: secret prompt text"), {
    name: "PrismaClientKnownRequestError",
    code: "P2002",
  });
  const prismaLine = aiErrorLogLine(prisma);
  assert.doesNotMatch(prismaLine, /secret prompt|msg=/);
  assert.match(prismaLine, /P2002/);

  assert.doesNotMatch(aiErrorLogLine(new SyntaxError("Unexpected token in JSON at position 3: my private prompt")), /private prompt|msg=/);

  const fetchFailed = new TypeError("fetch failed", {
    cause: Object.assign(new Error("connect ECONNREFUSED 10.1.2.3:443"), { code: "ECONNREFUSED", address: "10.1.2.3" }),
  });
  assert.doesNotMatch(aiErrorLogLine(fetchFailed), /10\.1\.2\.3/);

  for (const err of [
    Object.assign(new Error("provider said: leak"), { name: "AI_APICallError" }),
    Object.assign(new Error("provider said: leak"), { statusCode: 500 }),
    Object.assign(new Error("provider said: leak"), { url: "https://x" }),
    Object.assign(new Error("provider said: leak"), { responseBody: "b" }),
    Object.assign(new Error("provider said: leak"), { requestBodyValues: {} }),
    new EndpointBlockedError("blocked_address"),
    Object.assign(new Error("provider said: leak"), { name: "TimeoutError" }),
    Object.assign(new Error("provider said: leak"), { name: "AbortError" }),
    new Error("wrapper", { cause: Object.assign(new Error("provider said: leak"), { statusCode: 500 }) }),
  ]) {
    assert.doesNotMatch(aiErrorLogLine(err), /msg=/, err.name);
  }
});

test("an error tagged as coming from the custom endpoint gets 'check the base URL'", () => {
  const err = Object.assign(new Error("Not Found"), { name: "AI_APICallError", statusCode: 404, responseBody: "<html></html>" });
  markCustomEndpoint(err);
  assert.equal(classifyProviderError(err)?.code, "AI_BASE_URL");
  const wrapped = Object.assign(new Error("Failed"), { name: "AI_RetryError", lastError: err, errors: [err] });
  assert.equal(classifyProviderError(wrapped)?.code, "AI_BASE_URL");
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
    for (const code of [...PROVIDER_ERROR_CODES, "AI_UNKNOWN", "MODEL_REQUIRED", "API_KEY_REQUIRED", ...BASE_URL_RULE_ERRORS]) {
      assert.ok(reasons?.[code]?.trim(), code);
    }
  }
  for (const [code, text] of Object.entries((id.settings as unknown as { reasons: Record<string, string> }).reasons)) {
    assert.doesNotMatch(text, /\bprovider\b/i, `id ${code} says "provider" instead of "penyedia"`);
  }
  for (const d of [en, id]) {
    for (const [code, text] of Object.entries((d.settings as unknown as { reasons: Record<string, string> }).reasons)) {
      assert.doesNotMatch(text, /https|#fragment|redirect|pengalihan|endpoint/i, `${code} uses technical jargon`);
    }
  }
  assert.notEqual(
    (en.settings as unknown as { reasons: Record<string, string> }).reasons.AI_MODEL,
    (id.settings as unknown as { reasons: Record<string, string> }).reasons.AI_MODEL,
  );
});
