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
  | "redirect"
  | "too_large";

// Fixed sentences only: never echo the host, a resolved address or a response body.
const ENDPOINT_MESSAGES: Record<EndpointBlockReason, string> = {
  invalid_url: "The base URL is not a valid endpoint address.",
  not_https: "The base URL must use https.",
  credentials: "The base URL must not contain a user name or password.",
  fragment: "The base URL must not contain a #fragment.",
  dns_failed: "The base URL host could not be found.",
  blocked_address: "The base URL points to a local or internal network address, which is not allowed.",
  redirect: "The endpoint answered with a redirect, which is not followed.",
  too_large: "The endpoint sent a response that is too large.",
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
  "AI_UPSTREAM",
  "AI_BAD_RESPONSE",
  "AI_RATE_LIMITED",
  "AI_NO_CREDIT",
  "AI_REGION",
  "AI_AUTH",
  "AI_MODEL",
  "AI_BASE_URL",
  "AI_ENDPOINT",
  "AI_INVALID_URL",
  "AI_BLOCKED_ENDPOINT",
  "AI_TOO_LARGE",
] as const;

export interface ClassifyContext {
  /** The base URL came from the user (custom provider), so "check the base URL" is actionable. */
  customEndpoint?: boolean;
}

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
export function classifyProviderError(err: unknown, context: ClassifyContext = {}): ProviderErrorInfo | null {
  if (err instanceof NoModelConfiguredError) {
    return { status: 400, code: "NO_MODEL_CONFIGURED", message: err.message };
  }
  if (err instanceof EmptyModelOutputError) {
    return { status: 502, code: "EMPTY_OUTPUT", message: "The model returned an empty screen. Please try again." };
  }

  const chain = errorChain(err);
  const blocked = chain.find((e) => e.name === "EndpointBlockedError") as EndpointBlockedError | undefined;
  if (blocked) {
    const codes: Partial<Record<EndpointBlockReason, ProviderErrorInfo["code"]>> = {
      invalid_url: "AI_INVALID_URL",
      dns_failed: "AI_BASE_URL",
      too_large: "AI_TOO_LARGE",
    };
    return {
      status: 400,
      code: codes[blocked.reason] ?? "AI_BLOCKED_ENDPOINT",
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
  // A 5xx is the provider's own problem whatever its body says about keys or credit.
  const notServerError = status === undefined || status < 500;
  if (status === 402 || (notServerError && /insufficient_quota|insufficient[ _]balance|credit balance is too low|insufficient credits|out of credits|payment required/.test(text))) {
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
  if (status === 401 || status === 403 || (notServerError && /invalid.?api.?key|api key not valid|unauthorized|permission denied/.test(text))) {
    return {
      status: 400,
      code: "AI_AUTH",
      message: "The AI provider rejected the API key. Check it in Settings.",
    };
  }
  if ((status === 400 || status === 404) && isUnknownModelAnswer(body)) {
    return {
      status: 400,
      code: "AI_MODEL",
      message: "The selected model was rejected. Pick another model in Settings.",
    };
  }
  if (status !== undefined && status >= 500) {
    return {
      status: 502,
      code: "AI_UPSTREAM",
      message: "The AI provider has a problem on its side. Try again, or choose another model.",
    };
  }
  const custom = context.customEndpoint || chain.some((e) => e.customEndpoint === true);
  if (/AI_JSONParseError|AI_TypeValidationError/.test(names)) {
    const raw = body || String(chain.find((e) => typeof e.text === "string")?.text ?? "");
    // The endpoint answered; only an HTML page on a user-typed address still points at the base URL.
    if (!(custom && /^\s*</.test(raw))) {
      return {
        status: 502,
        code: "AI_BAD_RESPONSE",
        message: "The AI provider answered, but not in the expected format. Try again or choose another model.",
      };
    }
  }
  if (
    status === 404 ||
    status === 405 ||
    /AI_JSONParseError/.test(names) ||
    /cannot connect to api|fetch failed|enotfound|econnrefused|eai_again|getaddrinfo|certificate/.test(text)
  ) {
    return custom
      ? {
          status: 502,
          code: "AI_BASE_URL",
          message: "The AI provider could not be reached at its address. Check the base URL and your network.",
        }
      : {
          status: 502,
          code: "AI_ENDPOINT",
          message: "The AI provider's service could not be used right now. Try again later, or pick another model or provider.",
        };
  }
  return null;
}

// "model" as a word (not a /models path segment), optionally "models/<id>", then a not-found phrase in the same sentence.
const MODEL_GONE =
  /(?<![\w/.:-])models?(?:\/[\w.-]+)?\b(?:[^.\n]|\.(?=\w)){0,80}?\b(?:does not exist|not found|is not available|no longer available|has been (?:deprecated|decommissioned|retired|removed)|is (?:deprecated|decommissioned|retired))/i;

/** Only a JSON error that names an unknown or retired model counts; HTML pages and echoed paths do not. */
function isUnknownModelAnswer(body: string): boolean {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return false;
  }
  const values: string[] = [];
  const walk = (v: unknown, depth: number) => {
    if (depth > 4 || v === null) return;
    if (typeof v === "string") values.push(v);
    else if (Array.isArray(v)) v.forEach((x) => walk(x, depth + 1));
    else if (typeof v === "object") for (const k of ["error", "code", "type", "message", "detail"]) walk((v as Record<string, unknown>)[k], depth + 1);
  };
  walk(parsed, 0);
  if (values.includes("model_not_found")) return true;
  if (values.includes("not_found_error") && values.some((s) => /^model: /.test(s))) return true;
  return values.some((s) => MODEL_GONE.test(s) || /\b(?:unknown|invalid|unsupported) model\b/i.test(s));
}

/** Marks an error raised while talking to the user's custom endpoint, so any caller can say "check the base URL". */
export function markCustomEndpoint(err: unknown): void {
  if (err && typeof err === "object" && Object.isExtensible(err)) {
    Object.defineProperty(err, "customEndpoint", { value: true, enumerable: false });
  }
}

/** Stack frames without the "Name: message" header, which can hold provider text with fake "at" lines. */
function stackFrames(err: unknown): string {
  if (!(err instanceof Error) || !err.stack) return "";
  const message = String(err.message ?? "");
  let rest: string;
  if (message) {
    const at = err.stack.indexOf(message);
    if (at < 0) return ""; // header not recognisable: drop the frames rather than risk the message
    rest = err.stack.slice(at + message.length);
  } else {
    rest = err.stack;
  }
  return rest
    .split("\n")
    .slice(1) // the remainder of the header line
    .map((l) => l.trim())
    .filter((l) => l.startsWith("at "))
    .slice(0, 3)
    .join(" | ");
}

const UNSAFE_ERROR_NAME = /^(?:AI_|Prisma)|^(?:EndpointBlockedError|SyntaxError|AbortError|TimeoutError)$/;
const PROVIDER_FIELDS = ["statusCode", "responseBody", "url", "requestBodyValues"];

/**
 * One log line for an AI failure: error names, HTTP status, our classification, a few
 * stack frames, a Prisma error code and, only for FUSE's own errors, the outermost message.
 * Provider errors, parse errors and Prisma errors can carry provider text, internal
 * addresses or the user's prompt, so their messages (and every cause's) are never logged.
 */
export function aiErrorLogLine(err: unknown, context: ClassifyContext = {}): string {
  const chain = errorChain(err);
  const names = chain.map((e) => (typeof e.name === "string" ? e.name : "?")).join(">");
  const statusCode = findApiCallError(err)?.statusCode;
  const code = classifyProviderError(err, context)?.code ?? "UNCLASSIFIED";
  const prismaCode = chain.find((e) => typeof e.name === "string" && e.name.startsWith("Prisma") && typeof e.code === "string")?.code;
  const unsafe = chain.some(
    (e) => (typeof e.name === "string" && UNSAFE_ERROR_NAME.test(e.name)) || PROVIDER_FIELDS.some((k) => k in e),
  );
  const outer = chain[0]?.message;
  const msg = !unsafe && typeof outer === "string" ? outer.replace(/\s+/g, " ").trim().slice(0, 200) : "";
  const frames = stackFrames(err);
  return [
    `name=${names || "?"}`,
    `status=${typeof statusCode === "number" ? statusCode : "-"}`,
    `code=${code}`,
    prismaCode ? `prisma=${String(prismaCode).slice(0, 16)}` : "",
    frames,
    msg ? `msg=${msg}` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function logAiError(tag: string, err: unknown, level: "error" | "warn" = "error"): void {
  console[level](`${tag} ${aiErrorLogLine(err)}`);
}
