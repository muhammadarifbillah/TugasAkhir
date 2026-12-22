import { NextResponse } from "next/server";
import { z } from "zod";
import { generateText } from "ai";
import { auth } from "@/auth";
import { buildModel } from "@/lib/ai/provider";
import { findProvider } from "@/lib/ai/provider-catalog";
import { classifyProviderError } from "@/lib/ai/errors";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { validateCsrfRequest } from "@/lib/validate-csrf";

const bodySchema = z.object({
  providerCode: z.string().min(1),
  apiKey: z.string().optional(),
  baseUrl: z.string().optional(),
  modelName: z.string().optional(),
});

/** Only https endpoints on known provider hosts (or localhost for local servers) may be probed. */
function safeBaseUrl(
  input: string | undefined,
  providerBaseUrl: string | null,
  local: boolean,
): string | undefined {
  if (!input?.trim()) return undefined;
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return undefined;
  }
  if (local) {
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    if (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname.endsWith(".localhost")) {
      return url.toString();
    }
    return undefined;
  }
  if (url.protocol !== "https:") return undefined;
  const providerHost = providerBaseUrl ? new URL(providerBaseUrl).host : null;
  if (providerHost && (url.host === providerHost || url.host.endsWith(`.${providerHost}`))) {
    return url.toString();
  }
  return undefined;
}

export async function POST(request: Request) {
  const csrfError = await validateCsrfRequest(request, "/api/keys/test");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(`test:${session.user.id}`, 10)) {
    return NextResponse.json({ error: "Too many connection tests. Slow down." }, { status: 429 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) return raw.response;
  const parsed = bodySchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
  const { providerCode, apiKey, baseUrl, modelName } = parsed.data;

  const entry = findProvider(providerCode);
  const provider = await prisma.modelProvider.findUnique({
    where: { code: providerCode },
  });
  if (!provider || !entry) {
    return NextResponse.json({ error: "Unknown provider" }, { status: 400 });
  }

  const restrictedBaseUrl = safeBaseUrl(baseUrl, provider.baseUrl, !entry.keyRequired);
  if (baseUrl?.trim() && !restrictedBaseUrl) {
    return NextResponse.json({ error: "Custom base URL must be https on a known provider host." }, { status: 400 });
  }

  // Default to the provider's own default model so every provider is tested
  // against a real, working model (e.g. gemini-flash-latest, claude-sonnet-5-5).
  const resolvedModelName = modelName?.trim() || provider.defaultModel || entry.defaultModel;
  const resolvedKey = apiKey?.trim() || undefined;
  const resolvedBaseUrl = restrictedBaseUrl || provider.baseUrl || undefined;

  // The key is never persisted by this endpoint — it only pings the provider.
  const started = Date.now();
  try {
    const model = buildModel(providerCode, resolvedModelName, resolvedKey, resolvedBaseUrl);
    await generateText({
      model,
      messages: [{ role: "user", content: "ping" }],
      maxOutputTokens: 1024,
    });
    const latency = Date.now() - started;
    await writeAudit(session.user.id, "TEST_CONNECTION", { providerCode, modelName: resolvedModelName, ok: true }, requestIp(request));
    return NextResponse.json({ ok: true, latency });
  } catch (err) {
    const classified = classifyProviderError(err);
    const message =
      classified?.message ?? (err instanceof Error ? err.message : "Connection failed");
    // Keep the raw message short; it is only shown in the user's own settings UI.
    const safeMessage = message.length > 200 ? `${message.slice(0, 200)}…` : message;
    await writeAudit(session.user.id, "TEST_CONNECTION", { providerCode, modelName: resolvedModelName, ok: false }, requestIp(request));
    return NextResponse.json({ ok: false, error: safeMessage }, { status: 400 });
  }
}
