// No server-only imports: the BYOK UI and prisma/seed.ts (tsx, outside Next) both load this file.
import { NoModelConfiguredError } from "./errors";
import { omnirouteBaseUrl } from "./omniroute";

export interface CatalogModel {
  id: string;
  name: string;
  maxTokens: number | null;
}

export interface ProviderEntry {
  code: string;
  name: string;
  kind: "openai-compatible" | "anthropic";
  baseUrl: string;
  /** false = local server; buildModel sends a placeholder so the SDK never reads the operator's env key. */
  keyRequired: boolean;
  /** Key prefix as shown in the provider's own docs. */
  keyHint?: string;
  /** Page where the user creates a key. */
  docsUrl?: string;
  /** "openai" = live `GET /models`, "static" = only `staticModels`. */
  modelsEndpoint: "openai" | "static";
  /** Suggested models; also the fallback when the live list cannot be fetched. */
  staticModels?: CatalogModel[];
  defaultModel: string;
}

const one = (id: string): CatalogModel[] => [{ id, name: id, maxTokens: null }];

// Entries after `cerebras` were checked on each provider's own docs on 2026-12-22 (see T9a-report.md).
export const PROVIDER_CATALOG: readonly ProviderEntry[] = [
  {
    code: "openai",
    name: "OpenAI",
    kind: "openai-compatible",
    baseUrl: "https://api.openai.com/v1",
    keyRequired: true,
    docsUrl: "https://platform.openai.com/api-keys",
    modelsEndpoint: "openai",
    staticModels: [
      { id: "gpt-4o", name: "GPT-4o", maxTokens: null },
      { id: "gpt-4o-mini", name: "GPT-4o mini", maxTokens: null },
      { id: "gpt-4.1", name: "GPT-4.1", maxTokens: null },
      { id: "o4-mini", name: "o4-mini", maxTokens: null },
    ],
    defaultModel: "gpt-4o-mini",
  },
  {
    code: "openrouter",
    name: "OpenRouter",
    kind: "openai-compatible",
    baseUrl: "https://openrouter.ai/api/v1",
    keyRequired: true,
    keyHint: "sk-or-...",
    docsUrl: "https://openrouter.ai/settings/keys",
    modelsEndpoint: "openai",
    staticModels: [
      { id: "openai/gpt-4o-mini", name: "OpenAI GPT-4o mini", maxTokens: null },
      { id: "anthropic/claude-3.5-sonnet", name: "Anthropic Claude 3.5 Sonnet", maxTokens: null },
      { id: "google/gemini-flash-1.5", name: "Google Gemini Flash 1.5", maxTokens: null },
    ],
    defaultModel: "openrouter/auto",
  },
  {
    code: "anthropic",
    name: "Anthropic",
    kind: "anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    keyRequired: true,
    keyHint: "sk-ant-...",
    docsUrl: "https://platform.claude.com/keys/api-keys",
    modelsEndpoint: "static",
    staticModels: [
      { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", maxTokens: null },
      { id: "claude-sonnet-4-20250514", name: "Claude Sonnet 4", maxTokens: 8192 },
      { id: "claude-3-5-sonnet-20241022", name: "Claude 3.5 Sonnet", maxTokens: 8192 },
      { id: "claude-3-5-haiku-20241022", name: "Claude 3.5 Haiku", maxTokens: 8192 },
      { id: "claude-3-opus-20240229", name: "Claude 3 Opus", maxTokens: 4096 },
    ],
    defaultModel: "claude-sonnet-5-5",
  },
  {
    code: "deepseek",
    name: "DeepSeek",
    kind: "openai-compatible",
    baseUrl: "https://api.deepseek.com/v1",
    keyRequired: true,
    modelsEndpoint: "openai",
    staticModels: [{ id: "deepseek-flash", name: "DeepSeek Flash", maxTokens: 393216 }],
    defaultModel: "deepseek-flash",
  },
  {
    code: "ollama",
    name: "Ollama (local)",
    kind: "openai-compatible",
    baseUrl: "http://localhost:11434/v1",
    keyRequired: false,
    modelsEndpoint: "openai",
    defaultModel: "llama3.2",
  },
  {
    code: "gemini",
    name: "Google Gemini",
    kind: "openai-compatible",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    keyRequired: true,
    docsUrl: "https://aistudio.google.com/apikey",
    modelsEndpoint: "openai",
    staticModels: [
      { id: "gemini-flash-latest", name: "Gemini Flash (latest)", maxTokens: 8192 },
      { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", maxTokens: 8192 },
      { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro", maxTokens: 8192 },
    ],
    defaultModel: "gemini-flash-latest",
  },
  {
    code: "omniroute",
    name: "OmniRoute",
    kind: "openai-compatible",
    baseUrl: omnirouteBaseUrl(),
    keyRequired: true,
    modelsEndpoint: "openai",
    // Mirror of the router's own catalog; the live list replaces it when reachable.
    staticModels: [
      { id: "auto", name: "Auto (router pick)", maxTokens: null },
      { id: "cc/claude-opus-5-5", name: "Claude Opus 5.5", maxTokens: null },
      { id: "cc/claude-sonnet-5-5", name: "Claude Sonnet 5.5", maxTokens: null },
      { id: "cc/claude-haiku-5-5", name: "Claude Haiku 5.5", maxTokens: null },
      { id: "claude/claude-opus-5-5", name: "Claude Opus 5.5 (Messages)", maxTokens: null },
      { id: "claude/claude-sonnet-5-5", name: "Claude Sonnet 5.5 (Messages)", maxTokens: null },
      { id: "claude/claude-haiku-5-5", name: "Claude Haiku 5.5 (Messages)", maxTokens: null },
      { id: "no-think/cc/claude-haiku-5-5", name: "Claude Haiku 5.5 (no thinking)", maxTokens: null },
      { id: "opencode-go/deepseek-v4.1-flash", name: "DeepSeek V4.1 Flash", maxTokens: null },
      { id: "opencode-go/deepseek-v4-pro", name: "DeepSeek V4 Pro", maxTokens: null },
    ],
    defaultModel: "opencode-go/deepseek-v4.1-flash",
  },
  {
    code: "groq",
    name: "Groq",
    kind: "openai-compatible",
    baseUrl: "https://api.groq.com/openai/v1",
    keyRequired: true,
    docsUrl: "https://console.groq.com/keys",
    modelsEndpoint: "openai",
    staticModels: [
      { id: "llama-3.3-70b-versatile", name: "Llama 3.3 70B Versatile", maxTokens: 32768 },
      { id: "llama-3.1-8b-instant", name: "Llama 3.1 8B Instant", maxTokens: 8192 },
      { id: "mixtral-8x7b-32768", name: "Mixtral 8x7B", maxTokens: 32768 },
    ],
    defaultModel: "llama-3.3-70b-versatile",
  },
  {
    code: "mistral",
    name: "Mistral AI",
    kind: "openai-compatible",
    baseUrl: "https://api.mistral.ai/v1",
    keyRequired: true,
    docsUrl: "https://console.mistral.ai/api-keys",
    modelsEndpoint: "openai",
    staticModels: [
      { id: "mistral-large-latest", name: "Mistral Large (latest)", maxTokens: null },
      { id: "mistral-medium-latest", name: "Mistral Medium (latest)", maxTokens: null },
      { id: "mistral-small-latest", name: "Mistral Small (latest)", maxTokens: null },
      { id: "codestral-latest", name: "Codestral (latest)", maxTokens: null },
    ],
    defaultModel: "mistral-large-latest",
  },
  {
    code: "xai",
    name: "xAI (Grok)",
    kind: "openai-compatible",
    baseUrl: "https://api.x.ai/v1",
    keyRequired: true,
    docsUrl: "https://console.x.ai/team/default/api-keys",
    modelsEndpoint: "openai",
    staticModels: [
      { id: "grok-2-latest", name: "Grok 2 (latest)", maxTokens: null },
      { id: "grok-2-vision-latest", name: "Grok 2 Vision (latest)", maxTokens: null },
      { id: "grok-beta", name: "Grok Beta", maxTokens: null },
    ],
    defaultModel: "grok-2-latest",
  },
  {
    code: "together",
    name: "Together AI",
    kind: "openai-compatible",
    baseUrl: "https://api.together.xyz/v1",
    keyRequired: true,
    docsUrl: "https://api.together.ai/settings/projects/~current/api-keys",
    modelsEndpoint: "openai",
    staticModels: [
      { id: "meta-llama/Llama-3.3-70B-Instruct-Turbo", name: "Llama 3.3 70B Turbo", maxTokens: null },
      { id: "meta-llama/Meta-Llama-3.1-405B-Instruct-Turbo", name: "Llama 3.1 405B Turbo", maxTokens: null },
      { id: "Qwen/Qwen2.5-72B-Instruct-Turbo", name: "Qwen 2.5 72B Turbo", maxTokens: null },
      { id: "deepseek-ai/DeepSeek-V3", name: "DeepSeek V3", maxTokens: null },
    ],
    defaultModel: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
  },
  {
    code: "cerebras",
    name: "Cerebras",
    kind: "openai-compatible",
    baseUrl: "https://api.cerebras.ai/v1",
    keyRequired: true,
    docsUrl: "https://cloud.cerebras.ai",
    modelsEndpoint: "openai",
    staticModels: [
      { id: "llama-3.3-70b", name: "Llama 3.3 70B", maxTokens: 8192 },
      { id: "llama3.1-8b", name: "Llama 3.1 8B", maxTokens: 8192 },
    ],
    defaultModel: "llama-3.3-70b",
  },
  {
    code: "fireworks",
    name: "Fireworks AI",
    kind: "openai-compatible",
    baseUrl: "https://api.fireworks.ai/inference/v1",
    keyRequired: true,
    keyHint: "fw_...",
    docsUrl: "https://app.fireworks.ai/settings/users/api-keys",
    modelsEndpoint: "static",
    staticModels: one("accounts/fireworks/models/llama-v3p1-8b-instruct"),
    defaultModel: "accounts/fireworks/models/llama-v3p1-8b-instruct",
  },
  {
    code: "perplexity",
    name: "Perplexity (Orchestrator)",
    kind: "openai-compatible",
    baseUrl: "https://api.perplexity.ai/orchestrator/v1",
    keyRequired: true,
    keyHint: "pplx-...",
    docsUrl: "https://console.perplexity.ai/project/keys",
    modelsEndpoint: "static",
    staticModels: one("perplexity/glm-5.3"),
    defaultModel: "perplexity/glm-5.3",
  },
  {
    code: "deepinfra",
    name: "DeepInfra",
    kind: "openai-compatible",
    baseUrl: "https://api.deepinfra.com/v1/openai",
    keyRequired: true,
    keyHint: "sk-di-...",
    docsUrl: "https://deepinfra.com/dash/keys",
    modelsEndpoint: "static",
    staticModels: one("deepseek-ai/DeepSeek-V4-Flash-0731"),
    defaultModel: "deepseek-ai/DeepSeek-V4-Flash-0731",
  },
  {
    code: "huggingface",
    name: "Hugging Face (Inference Providers)",
    kind: "openai-compatible",
    baseUrl: "https://router.huggingface.co/v1",
    keyRequired: true,
    keyHint: "hf_...",
    docsUrl: "https://huggingface.co/settings/tokens",
    modelsEndpoint: "openai",
    staticModels: one("deepseek-ai/DeepSeek-V4.1-Flash"),
    defaultModel: "deepseek-ai/DeepSeek-V4.1-Flash",
  },
  {
    code: "moonshot",
    name: "Moonshot AI (Kimi)",
    kind: "openai-compatible",
    baseUrl: "https://api.moonshot.ai/v1",
    keyRequired: true,
    keyHint: "sk-...",
    docsUrl: "https://platform.kimi.ai/console/api-keys",
    modelsEndpoint: "static",
    staticModels: one("kimi-k3.1-pro"),
    defaultModel: "kimi-k3.1-pro",
  },
  {
    code: "nvidia",
    name: "NVIDIA NIM",
    kind: "openai-compatible",
    baseUrl: "https://integrate.api.nvidia.com/v1",
    keyRequired: true,
    // The docs send users to a model page on build.nvidia.com and its "Get API Key" button.
    docsUrl: "https://build.nvidia.com/meta/llama-3_1-8b-instruct",
    modelsEndpoint: "static",
    staticModels: one("deepseek-ai/deepseek-v4-flash"),
    defaultModel: "deepseek-ai/deepseek-v4-flash",
  },
  {
    code: "zai",
    name: "Z.ai (GLM)",
    kind: "openai-compatible",
    baseUrl: "https://api.z.ai/api/paas/v4",
    keyRequired: true,
    docsUrl: "https://z.ai/manage-apikey/apikey-list",
    modelsEndpoint: "static",
    staticModels: one("glm-5.4"),
    defaultModel: "glm-5.4",
  },
  {
    code: "sambanova",
    name: "SambaNova Cloud",
    kind: "openai-compatible",
    baseUrl: "https://api.sambanova.ai/v1",
    keyRequired: true,
    docsUrl: "https://cloud.sambanova.ai/apis",
    modelsEndpoint: "static",
    staticModels: one("MiniMax-M3.1-Flash"),
    defaultModel: "MiniMax-M3.1-Flash",
  },
  {
    code: "nebius",
    name: "Nebius Token Factory",
    kind: "openai-compatible",
    baseUrl: "https://api.tokenfactory.nebius.com/v1",
    keyRequired: true,
    docsUrl: "https://tokenfactory.nebius.com/project/api-keys",
    modelsEndpoint: "static",
    staticModels: one("deepseek-ai/DeepSeek-R1-0528"),
    defaultModel: "deepseek-ai/DeepSeek-R1-0528",
  },
  {
    code: "cohere",
    name: "Cohere (Compatibility API)",
    kind: "openai-compatible",
    baseUrl: "https://api.cohere.ai/compatibility/v1",
    keyRequired: true,
    docsUrl: "https://dashboard.cohere.com/api-keys",
    modelsEndpoint: "static",
    staticModels: one("command-a-plus-05-2026"),
    defaultModel: "command-a-plus-05-2026",
  },
  {
    code: "novita",
    name: "Novita AI",
    kind: "openai-compatible",
    baseUrl: "https://api.novita.ai/openai",
    keyRequired: true,
    keyHint: "sk_...",
    docsUrl: "https://novita.ai/settings/key-management",
    modelsEndpoint: "static",
    staticModels: one("deepseek/deepseek-v4.1-flash"),
    defaultModel: "deepseek/deepseek-v4.1-flash",
  },
  {
    code: "hyperbolic",
    name: "Hyperbolic",
    kind: "openai-compatible",
    baseUrl: "https://api.hyperbolic.ai/inference/v1",
    keyRequired: true,
    keyHint: "sk_live_...",
    docsUrl: "https://app.hyperbolic.ai/settings/api-keys",
    modelsEndpoint: "openai",
    staticModels: one("glm-5.3-flash"),
    defaultModel: "glm-5.3-flash",
  },
  {
    code: "lmstudio",
    name: "LM Studio (local)",
    kind: "openai-compatible",
    baseUrl: "http://localhost:1234/v1",
    keyRequired: false,
    docsUrl: "https://lmstudio.ai/docs/developer/openai-compat",
    modelsEndpoint: "openai",
    defaultModel: "ibm/granite-4-micro",
  },
];

export function findProvider(code: string): ProviderEntry | undefined {
  return PROVIDER_CATALOG.find((p) => p.code === code);
}

/** Unknown codes are a configuration error, never a silent fallback to OpenAI. */
export function getProvider(code: string): ProviderEntry {
  const entry = findProvider(code);
  if (!entry) throw new NoModelConfiguredError(`Unknown AI provider "${code}".`);
  return entry;
}

/** Rows for the `ModelProvider` table (prisma/seed.ts). */
export function providerSeedRows() {
  return PROVIDER_CATALOG.map((p) => ({
    code: p.code,
    name: p.name,
    baseUrl: p.baseUrl,
    requiresKey: p.keyRequired,
    defaultModel: p.defaultModel,
  }));
}
