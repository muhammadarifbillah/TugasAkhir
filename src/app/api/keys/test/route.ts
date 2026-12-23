import { NextResponse } from "next/server";
import { z } from "zod";
import { generateText } from "ai";
import { auth } from "@/auth";
import { assertSafeEndpoint } from "@/lib/ai/endpoint-guard";
import { buildModel } from "@/lib/ai/provider";
import { findProvider } from "@/lib/ai/provider-catalog";
import { classifyProviderError } from "@/lib/ai/errors";
import { baseUrlInputError } from "@/lib/ai/key-base-url";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { validateCsrfRequest } from "@/lib/validate-csrf";

const bodySchema = z.object({
  providerCode: z.string().min(1),
  apiKey: z.string().max(512).optional(),
  baseUrl: z.string().max(512).optional(),
  modelName: z.string().max(200).optional(),
});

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

  // Only the custom provider takes a URL from the client; for every other one it is refused.
  const ruleError = baseUrlInputError(providerCode, baseUrl);
  if (ruleError) {
    return NextResponse.json({ ok: false, code: ruleError, error: "Base URL is required for the custom provider and not allowed for others." }, { status: 400 });
  }
  let resolvedBaseUrl = provider.baseUrl || undefined;
  if (entry.baseUrlEditable) {
    try {
      resolvedBaseUrl = await assertSafeEndpoint(baseUrl!);
    } catch (err) {
      const info = classifyProviderError(err);
      return NextResponse.json({ ok: false, code: info?.code ?? "AI_BASE_URL", error: info?.message ?? "Invalid base URL" }, { status: 400 });
    }
  }

  // Default to the provider's own default model so every provider is tested
  // against a real, working model. The custom provider has none: the user names it.
  const resolvedModelName = modelName?.trim() || provider.defaultModel || entry.defaultModel;
  if (!resolvedModelName) {
    return NextResponse.json({ ok: false, code: "MODEL_REQUIRED", error: "Enter a model name to test." }, { status: 400 });
  }
  const resolvedKey = apiKey?.trim() || undefined;

  // The key is never persisted by this endpoint: it only pings the provider.
  const started = Date.now();
  try {
    const model = buildModel(providerCode, resolvedModelName, resolvedKey, resolvedBaseUrl);
    await generateText({
      model,
      messages: [{ role: "user", content: "ping" }],
      maxOutputTokens: 1024,
      // No retries, so the 20 s budget is the whole test and "timeout" is a reachable reason.
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(20_000),
    });
    const latency = Date.now() - started;
    await writeAudit(session.user.id, "TEST_CONNECTION", { providerCode, modelName: resolvedModelName, ok: true }, requestIp(request));
    return NextResponse.json({ ok: true, latency, modelName: resolvedModelName });
  } catch (err) {
    // Only the classified sentence goes back: raw errors can carry response bodies or internal addresses.
    const classified = classifyProviderError(err, { customEndpoint: entry.baseUrlEditable });
    await writeAudit(
      session.user.id,
      "TEST_CONNECTION",
      { providerCode, modelName: resolvedModelName, ok: false, code: classified?.code ?? "AI_UNKNOWN" },
      requestIp(request),
    );
    return NextResponse.json(
      {
        ok: false,
        code: classified?.code ?? "AI_UNKNOWN",
        error: classified?.message ?? "Connection failed",
        modelName: resolvedModelName,
      },
      { status: 400 },
    );
  }
}
