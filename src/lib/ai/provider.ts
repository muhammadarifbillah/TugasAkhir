import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import type { LanguageModel } from "ai";
import { markCustomEndpoint, NoModelConfiguredError } from "@/lib/ai/errors";
import { guardedFetch } from "@/lib/ai/endpoint-guard";
import { getProvider } from "@/lib/ai/provider-catalog";

/** Upper bound for one stage turn (incl. long build turns); a stuck endpoint must not hold the request forever. */
export const AI_TURN_TIMEOUT_MS = 300_000;

/** Accepts both "http://host:11434" (native API base) and ".../v1" and returns the /v1 base. */
function localV1BaseUrl(baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, "");
  return base.endsWith("/v1") ? base : `${base}/v1`;
}

/**
 * Builds an AI SDK LanguageModel from the user's BYOK configuration, using the
 * provider catalog for the client kind, base URL and key rule.
 *
 * A missing key is a hard error for every provider with `keyRequired`. Passing
 * `undefined` through to the SDK would make it fall back to
 * `process.env.OPENAI_API_KEY` (and `ANTHROPIC_API_KEY`), which for the
 * OpenAI-compatible branches would send the OPERATOR's key to a third party.
 * Unknown provider codes throw instead of falling back to OpenAI.
 */
export function buildModel(
  providerCode: string,
  modelName: string,
  apiKey?: string,
  baseUrl?: string,
): LanguageModel {
  const entry = getProvider(providerCode);
  if (entry.keyRequired && !apiKey) {
    throw new NoModelConfiguredError();
  }

  let model: unknown;
  if (entry.kind === "anthropic") {
    model = createAnthropic({ apiKey })(modelName);
  } else if (!entry.keyRequired) {
    // Local servers (Ollama, LM Studio) ignore the key. The placeholder stops the
    // SDK from falling back to the operator's OPENAI_API_KEY. ollama-ai-provider@1
    // returned a spec-v1 model that ai@7 rejects, so Ollama uses its /v1 endpoint.
    model = createOpenAI({
      apiKey: apiKey || entry.code,
      baseURL: localV1BaseUrl(baseUrl ?? entry.baseUrl),
      name: entry.code,
    }).chat(modelName);
  } else {
    // An empty baseURL makes the SDK default to api.openai.com, which would send the
    // custom provider's key to OpenAI. The custom URL comes only from the user's key.
    const url = entry.baseUrlEditable ? baseUrl : baseUrl || entry.baseUrl;
    if (!url) {
      throw new NoModelConfiguredError(
        `${entry.name} needs a base URL. Re-add the key with its base URL in Settings.`,
      );
    }
    const chat = createOpenAI({
      apiKey,
      baseURL: url,
      name: entry.code,
      // A user-supplied URL is re-checked (SSRF guard) before every request.
      fetch: entry.baseUrlEditable ? guardedFetch() : undefined,
    }).chat(modelName);
    if (entry.baseUrlEditable) {
      // Tag failures so every route's classifyProviderError can say "check the base URL".
      const doGenerate = chat.doGenerate.bind(chat);
      chat.doGenerate = async (options) => {
        try {
          return await doGenerate(options);
        } catch (err) {
          markCustomEndpoint(err);
          throw err;
        }
      };
    }
    model = chat;
  }
  return model as LanguageModel;
}
