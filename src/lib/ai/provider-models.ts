export interface ProviderModelEntry {
  id: string;
  name: string;
  maxTokens: number | null;
}

const OPENAI_CHAT_PREFIXES = ["gpt-4", "gpt-5", "gpt-6", "gpt-3.5", "o1", "o3", "o4", "o5"];
const NON_CHAT_PART = /(^|[-.])(tts|transcribe|realtime|audio|image|search|cyber)([-.]|$)/;

/** OpenAI's `/models` also lists speech, image and search models under the chat prefixes. */
export function isOpenAIChatModelId(id: string): boolean {
  return OPENAI_CHAT_PREFIXES.some((p) => id.startsWith(p)) && !NON_CHAT_PART.test(id);
}

/**
 * OpenAI-compatible `/models` for routers (DeepSeek, OmniRoute) that only expose
 * their own ids. OpenAI's `gpt-4/o1/o3/o4` prefix filter would empty the list.
 * Local servers (LM Studio) are called without a key. A user-supplied URL passes
 * the endpoint guard's `fetch`.
 */
export async function fetchOpenAICompatibleModels(
  apiKey: string | undefined,
  baseUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ProviderModelEntry[]> {
  const res = await fetchImpl(`${baseUrl.replace(/\/$/, "")}/models`, {
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Provider API ${res.status}`);
  const data = (await res.json()) as { data?: { id: string }[] };
  return (data.data ?? []).map((m) => ({ id: m.id, name: m.id, maxTokens: null }));
}
