/**
 * Raised when a stage turn cannot run because no usable AI model/credential is
 * configured. Lives in its own module so `provider.ts` and `resolve-model.ts`
 * can both use it without importing each other.
 */
export class NoModelConfiguredError extends Error {
  constructor(message = "No AI model is configured. Add an API key and a default model in Settings.") {
    super(message);
    this.name = "NoModelConfiguredError";
  }
}

/** Raised when the model returns a document with no visible content. */
export class EmptyModelOutputError extends Error {
  constructor(message = "EMPTY_MODEL_OUTPUT") {
    super(message);
    this.name = "EmptyModelOutputError";
  }
}

export type EndpointBlockReason =
  | "invalid_url"
  | "not_https"
  | "credentials"
  | "fragment"
  | "dns_failed"
  | "blocked_address"
  | "redirect";

// Fixed sentences only: never echo the host, a resolved address or a response body.
const ENDPOINT_MESSAGES: Record<EndpointBlockReason, string> = {
  invalid_url: "The base URL is not a valid endpoint address.",
  not_https: "The base URL must use https.",
  credentials: "The base URL must not contain a user name or password.",
  fragment: "The base URL must not contain a #fragment.",
  dns_failed: "The base URL host could not be found.",
  blocked_address: "The base URL points to a local or internal network address, which is not allowed.",
  redirect: "The endpoint answered with a redirect, which is not followed.",
};

/** Raised by the endpoint guard when a user-supplied base URL is refused. */
export class EndpointBlockedError extends Error {
  readonly reason: EndpointBlockReason;
  constructor(reason: EndpointBlockReason) {
    super(ENDPOINT_MESSAGES[reason]);
    this.name = "EndpointBlockedError";
    this.reason = reason;
  }
}

/** Every `code` classifyProviderError can return; the BYOK UI has a sentence for each (settings.reasons). */
export const PROVIDER_ERROR_CODES = [
  "NO_MODEL_CONFIGURED",
  "EMPTY_OUTPUT",
  "AI_TIMEOUT",
  "AI_OVERLOADED",
  "AI_RATE_LIMITED",
  "AI_NO_CREDIT",
  "AI_REGION",
  "AI_AUTH",
  "AI_MODEL",
  "AI_BASE_URL",
  "AI_BLOCKED_ENDPOINT",
] as const;

export interface ProviderErrorInfo {
  status: number;
  code: (typeof PROVIDER_ERROR_CODES)[number];
  message: string;
}

/** Walks an AI SDK retry/aggregate/cause chain, outermost first. */
function errorChain(err: unknown): Record<string, unknown>[] {
  const chain: Record<string, unknown>[] = [];
  let cur = err as Record<string, unknown> | undefined;
  for (let depth = 0; depth < 6 && cur && typeof cur === "object"; depth++) {
    chain.push(cur);
    const errors = cur.errors;
    cur = (cur.lastError as Record<string, unknown> | undefined) ??
      (Array.isArray(errors) ? (errors[errors.length - 1] as Record<string, unknown>) : undefined) ??
      (cur.cause as Record<string, unknown> | undefined);
  }
  return chain;
}

/** Unwraps AI SDK retry/aggregate errors down to the underlying API call error. */
function findApiCallError(err: unknown): Record<string, unknown> | null {
  return errorChain(err).find((e) => e.statusCode || e.responseBody || e.name === "AI_APICallError") ?? null;
}

/**
 * Maps an AI provider error to a clear HTTP status + user-facing message.
 * Returns null for unclassified errors so callers can fall back to a generic 500.
 */
export function classifyProviderError(err: unknown): ProviderErrorInfo | null {
  if (err instanceof NoModelConfiguredError) {
    return { status: 400, code: "NO_MODEL_CONFIGURED", message: err.message };
  }
  if (err instanceof EmptyModelOutputError) {
    return { status: 502, code: "EMPTY_OUTPUT", message: "The model returned an empty screen. Please try again." };
  }

  const chain = errorChain(err);
  const blocked = chain.find((e) => e.name === "EndpointBlockedError") as EndpointBlockedError | undefined;
  if (blocked) {
    const unreachable = blocked.reason === "invalid_url" || blocked.reason === "dns_failed";
    return {
      status: 400,
      code: unreachable ? "AI_BASE_URL" : "AI_BLOCKED_ENDPOINT",
      message: ENDPOINT_MESSAGES[blocked.reason] ?? ENDPOINT_MESSAGES.blocked_address,
    };
  }

  const names = chain.map((e) => e.name).join("|");
  if (/TimeoutError|AbortError/.test(names)) {
    return {
      status: 504,
      code: "AI_TIMEOUT",
      message: "The AI provider took too long to respond. Please try again.",
    };
  }

  const apiErr = findApiCallError(err);
  const status = typeof apiErr?.statusCode === "number" ? (apiErr.statusCode as number) : undefined;
  const body = typeof apiErr?.responseBody === "string" ? apiErr.responseBody : "";
  const chainText = chain.map((e) => `${e.message ?? ""} ${e.code ?? ""}`).join(" ");
  const text = `${body} ${chainText}`.toLowerCase();

  if (/unsupported_country|country, region,? or territory|location is not supported|not available in your (country|region)/.test(text)) {
    return {
      status: 403,
      code: "AI_REGION",
      message: "The AI provider does not serve requests from this region. Try another provider.",
    };
  }
  if (status === 402 || /insufficient_quota|insufficient[ _]balance|credit balance is too low|insufficient credits|out of credits|payment required/.test(text)) {
    return {
      status: 402,
      code: "AI_NO_CREDIT",
      message: "The AI provider account has no credit left. Top up the balance or use another key.",
    };
  }
  if (status === 503 || /overloaded|high demand|service unavailable|"status":\s*"unavailable"/.test(text)) {
    return {
      status: 503,
      code: "AI_OVERLOADED",
      message: "The AI provider is temporarily overloaded. Please try again in a moment, or switch model in Settings.",
    };
  }
  if (status === 429 || /rate limit|too many requests|quota|resource_exhausted/.test(text)) {
    return {
      status: 429,
      code: "AI_RATE_LIMITED",
      message: "The AI provider is rate-limiting requests. Please wait a bit and try again.",
    };
  }
  if (status === 401 || status === 403 || /invalid.?api.?key|api key not valid|unauthorized|permission denied/.test(text)) {
    return {
      status: 400,
      code: "AI_AUTH",
      message: "The AI provider rejected the API key. Check it in Settings.",
    };
  }
  if ((status === 400 || status === 404) && /model/.test(text)) {
    return {
      status: 400,
      code: "AI_MODEL",
      message: "The selected model was rejected. Pick another model in Settings.",
    };
  }
  if (
    status === 404 ||
    status === 405 ||
    /AI_JSONParseError/.test(names) ||
    /cannot connect to api|fetch failed|enotfound|econnrefused|eai_again|getaddrinfo|certificate/.test(text)
  ) {
    return {
      status: 502,
      code: "AI_BASE_URL",
      message: "The AI provider could not be reached at its address. Check the base URL and your network.",
    };
  }
  return null;
}
