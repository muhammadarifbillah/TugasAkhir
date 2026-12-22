import { findProvider } from "./provider-catalog";

export const BASE_URL_RULE_ERRORS = ["BASE_URL_REQUIRED", "BASE_URL_NOT_ALLOWED", "KEY_REQUIRED_FOR_BASE_URL"] as const;
export type BaseUrlRuleError = (typeof BASE_URL_RULE_ERRORS)[number];

const editable = (providerCode: string) => findProvider(providerCode)?.baseUrlEditable === true;

/** Saving a key or testing one: the custom provider needs a base URL, every other provider must not get one. */
export function baseUrlInputError(providerCode: string, baseUrl: string | undefined): BaseUrlRuleError | null {
  const given = Boolean(baseUrl?.trim());
  if (editable(providerCode)) return given ? null : "BASE_URL_REQUIRED";
  return given ? "BASE_URL_NOT_ALLOWED" : null;
}

/** Editing a key: a new host needs the key typed again, so a stored key is never sent to it. */
export function baseUrlChangeError(input: {
  providerCode: string;
  storedBaseUrl: string | null;
  /** Already normalised by the endpoint guard. */
  nextBaseUrl?: string;
  apiKey?: string;
}): BaseUrlRuleError | null {
  if (input.nextBaseUrl === undefined) return null;
  if (!editable(input.providerCode)) return "BASE_URL_NOT_ALLOWED";
  if (input.nextBaseUrl !== input.storedBaseUrl && !input.apiKey?.trim()) return "KEY_REQUIRED_FOR_BASE_URL";
  return null;
}

/** Keyless local servers (Ollama, LM Studio) may be saved without a key; every other provider needs one. */
export function apiKeyInputError(providerCode: string, apiKey: string | undefined): "API_KEY_REQUIRED" | null {
  const keyRequired = findProvider(providerCode)?.keyRequired ?? true;
  return keyRequired && !apiKey?.trim() ? "API_KEY_REQUIRED" : null;
}

/** The base URL a request uses: the key's own for the custom provider, the operator's provider row otherwise. */
export function requestBaseUrl(
  providerCode: string,
  providerRowBaseUrl: string | null | undefined,
  keyBaseUrl: string | null | undefined,
): string | undefined {
  return (editable(providerCode) ? keyBaseUrl : providerRowBaseUrl) || undefined;
}
