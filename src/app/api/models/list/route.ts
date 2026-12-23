import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { decryptSecret } from "@/lib/crypto";
import { findProvider } from "@/lib/ai/provider-catalog";
import { guardedFetch } from "@/lib/ai/endpoint-guard";
import { classifyProviderError } from "@/lib/ai/errors";
import { fetchOpenAICompatibleModels, isOpenAIChatModelId } from "@/lib/ai/provider-models";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/http";
import { rateLimited } from "@/lib/rate-limit";
import { validateCsrfRequest } from "@/lib/validate-csrf";

const bodySchema = z.object({
  providerCode: z.string().min(1),
  apiKeyId: z.string().optional(),
});

interface ModelEntry {
  id: string;
  name: string;
  maxTokens: number | null;
}

async function fetchGeminiModels(apiKey: string): Promise<ModelEntry[]> {
  // The key travels in a header, never in the query string: URLs are recorded by
  // proxies, CDNs and error messages, which would leak the credential.
  const res = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models",
    {
      headers: { "x-goog-api-key": apiKey },
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!res.ok) throw new Error(`Gemini API ${res.status}`);
  const data = await res.json();
  const models: ModelEntry[] = (data.models ?? [])
    .filter(
      (m: { supportedGenerationMethods?: string[] }) =>
        m.supportedGenerationMethods?.includes("generateContent"),
    )
    .map((m: { name: string; displayName?: string; outputTokenLimit?: number }) => ({
      id: m.name.replace("models/", ""),
      name: m.displayName ?? m.name.replace("models/", ""),
      maxTokens: m.outputTokenLimit ?? null,
    }));
  return models;
}

async function fetchOpenAIModels(apiKey: string, baseUrl: string): Promise<ModelEntry[]> {
  const res = await fetch(`${baseUrl}/models`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`OpenAI API ${res.status}`);
  const data = await res.json();
  const models: ModelEntry[] = (data.data ?? [])
    .filter((m: { id: string }) => isOpenAIChatModelId(m.id))
    .map((m: { id: string }) => ({
      id: m.id,
      name: m.id,
      maxTokens: null,
    }));
  return models;
}

async function fetchOpenRouterModels(apiKey: string, baseUrl: string): Promise<ModelEntry[]> {
  const res = await fetch(`${baseUrl}/models`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`OpenRouter API ${res.status}`);
  const data = await res.json();
  const models: ModelEntry[] = (data.data ?? [])
    .filter((m: { context_length?: number }) => (m.context_length ?? 0) > 0)
    .map((m: { id: string; name?: string }) => ({
      id: m.id,
      name: m.name ?? m.id,
      maxTokens: null,
    }));
  return models;
}

/** Ollama's native tag list sits beside its /v1 endpoint. */
async function fetchOllamaModels(baseUrl: string): Promise<ModelEntry[]> {
  const res = await fetch(`${baseUrl.replace(/\/v1\/?$/, "")}/api/tags`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`Ollama API ${res.status}`);
  const data = await res.json();
  const models: ModelEntry[] = (data.models ?? []).map((m: { name: string }) => ({
    id: m.name,
    name: m.name,
    maxTokens: null,
  }));
  return models;
}

export async function POST(request: Request) {
  const csrfError = await validateCsrfRequest(request, "/api/models/list");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(`models-list:${session.user.id}`, 15)) {
    return NextResponse.json({ error: "Too many requests. Slow down." }, { status: 429 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) return raw.response;
  const parsed = bodySchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const { providerCode, apiKeyId } = parsed.data;
  const entry = findProvider(providerCode);
  if (!entry) {
    return NextResponse.json({ error: "Unknown provider" }, { status: 400 });
  }

  // Providers without a confirmed `GET /models` only offer their suggested list.
  if (entry.modelsEndpoint === "static") {
    return NextResponse.json({ models: entry.staticModels ?? [] });
  }

  const provider = await prisma.modelProvider.findUnique({
    where: { code: providerCode },
  });
  const baseUrl = (provider?.baseUrl ?? entry.baseUrl).replace(/\/+$/, "");

  // Local servers need no key.
  if (!entry.keyRequired) {
    try {
      const models =
        entry.code === "ollama"
          ? await fetchOllamaModels(baseUrl)
          : await fetchOpenAICompatibleModels(undefined, baseUrl);
      return NextResponse.json({ models });
    } catch (err) {
      const message = err instanceof Error ? err.message : `${entry.name} not reachable`;
      return NextResponse.json({ error: message, models: [] }, { status: 400 });
    }
  }

  // For key-requiring providers, decrypt the stored key
  if (!apiKeyId) {
    return NextResponse.json(
      { error: "API key is required. Add a key first." },
      { status: 400 },
    );
  }

  const keyRecord = await prisma.userApiKey.findFirst({
    where: { id: apiKeyId, userId: session.user.id, providerCode },
  });
  if (!keyRecord) {
    return NextResponse.json({ error: "API key not found for this provider" }, { status: 404 });
  }
  if (!keyRecord.isActive) {
    return NextResponse.json({ error: "This API key is deactivated. Activate it in Settings first.", models: [] }, { status: 409 });
  }

  const apiKey = decryptSecret(keyRecord.keyEncrypted);

  // Custom endpoint: only the URL stored with this key, re-checked by the SSRF guard.
  if (entry.baseUrlEditable) {
    if (!keyRecord.baseUrl) {
      return NextResponse.json({ error: "This key has no base URL. Re-add it.", code: "BASE_URL_REQUIRED", models: [] }, { status: 400 });
    }
    try {
      const models = await fetchOpenAICompatibleModels(apiKey, keyRecord.baseUrl, guardedFetch());
      return NextResponse.json({ models });
    } catch (err) {
      // No raw error text: it could carry a response body or a resolved internal address.
      const info = classifyProviderError(err, { customEndpoint: true });
      return NextResponse.json(
        { error: info?.message ?? "Failed to fetch models", code: info?.code ?? "AI_UNKNOWN", models: [] },
        { status: 400 },
      );
    }
  }

  try {
    let models: ModelEntry[];
    switch (providerCode) {
      case "gemini":
        models = await fetchGeminiModels(apiKey);
        break;
      case "openai":
        models = await fetchOpenAIModels(apiKey, baseUrl);
        break;
      case "openrouter":
        models = await fetchOpenRouterModels(apiKey, baseUrl);
        break;
      default:
        models = await fetchOpenAICompatibleModels(apiKey, baseUrl);
    }
    return NextResponse.json({ models });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch models";
    // Fall back to a suggested list so the user can still add a model when the
    // provider is unreachable (offline, blocked host, proxy, etc.).
    if (entry.staticModels?.length) {
      return NextResponse.json({ models: entry.staticModels, fallback: true, error: message });
    }
    return NextResponse.json({ error: message, models: [] }, { status: 400 });
  }
}
