import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { assertSafeEndpoint } from "@/lib/ai/endpoint-guard";
import { classifyProviderError } from "@/lib/ai/errors";
import { baseUrlChangeError, baseUrlInputError } from "@/lib/ai/key-base-url";
import { encryptSecret, maskSecret } from "@/lib/crypto";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";

interface RouteProps {
  params: Promise<{ id: string }>;
}

const patchSchema = z.object({
  isActive: z.boolean().optional(),
  label: z.string().max(80).optional(),
  baseUrl: z.string().max(512).optional(),
  apiKey: z.string().max(512).optional(),
});

export async function PATCH(request: Request, { params }: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/keys/[id]");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(`key:${session.user.id}`, 20)) {
    return NextResponse.json({ error: "Too many key changes. Slow down." }, { status: 429 });
  }

  const { id } = await params;
  const raw = await parseJsonBody(request);
  if (!raw.ok) return raw.response;
  const parsed = patchSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const existing = await prisma.userApiKey.findFirst({
    where: { id, userId: session.user.id },
    select: { id: true, providerCode: true, baseUrl: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { apiKey, baseUrl, ...flags } = parsed.data;
  let nextBaseUrl: string | undefined;
  if (baseUrl !== undefined) {
    if (baseUrlInputError(existing.providerCode, baseUrl) === "BASE_URL_NOT_ALLOWED") {
      return NextResponse.json({ error: "This provider has a fixed base URL.", code: "BASE_URL_NOT_ALLOWED" }, { status: 400 });
    }
    try {
      nextBaseUrl = await assertSafeEndpoint(baseUrl);
    } catch (err) {
      const info = classifyProviderError(err);
      return NextResponse.json({ error: info?.message ?? "Invalid base URL", code: info?.code ?? "AI_BASE_URL" }, { status: 400 });
    }
  }
  const ruleError = baseUrlChangeError({
    providerCode: existing.providerCode,
    storedBaseUrl: existing.baseUrl,
    nextBaseUrl,
    apiKey,
  });
  if (ruleError) {
    return NextResponse.json({ error: "Enter the API key again to change the base URL.", code: ruleError }, { status: 400 });
  }

  const key = await prisma.userApiKey.update({
    where: { id },
    data: {
      ...flags,
      ...(nextBaseUrl !== undefined ? { baseUrl: nextBaseUrl } : {}),
      ...(apiKey?.trim() ? { keyEncrypted: encryptSecret(apiKey.trim()), keyMasked: maskSecret(apiKey.trim()) } : {}),
    },
  });

  await writeAudit(session.user.id, "UPDATE_MODEL", {
    apiKeyId: id,
    providerCode: existing.providerCode,
    changes: { ...flags, baseUrlChanged: nextBaseUrl !== undefined && nextBaseUrl !== existing.baseUrl, keyReplaced: Boolean(apiKey?.trim()) },
  }, requestIp(request));

  return NextResponse.json({ ok: true, isActive: key.isActive });
}

export async function DELETE(request: Request, { params }: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/keys/[id]");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(`key:${session.user.id}`, 20)) {
    return NextResponse.json({ error: "Too many key changes. Slow down." }, { status: 429 });
  }

  const { id } = await params;

  const existing = await prisma.userApiKey.findFirst({
    where: { id, userId: session.user.id },
    select: { id: true, providerCode: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const deletedModels = await prisma.$transaction(async (tx) => {
    const models = await tx.userModel.findMany({
      where: { apiKeyId: id, userId: session.user.id },
      select: { id: true, isDefault: true },
    });
    await tx.userModel.deleteMany({ where: { apiKeyId: id, userId: session.user.id } });
    await tx.userApiKey.delete({ where: { id } });

    // Promote another model if the default was removed with the key.
    if (models.some((m) => m.isDefault)) {
      const defaults = await tx.userModel.count({ where: { userId: session.user.id, isDefault: true } });
      if (defaults === 0) {
        const next = await tx.userModel.findFirst({
          where: { userId: session.user.id },
          orderBy: { createdAt: "asc" },
        });
        if (next) {
          await tx.userModel.update({ where: { id: next.id }, data: { isDefault: true } });
        }
      }
    }
    return models.map((m) => m.id);
  });

  await writeAudit(
    session.user.id,
    "REMOVE_API_KEY",
    { apiKeyId: id, providerCode: existing.providerCode, deletedModels },
    requestIp(request),
  );

  return NextResponse.json({ ok: true, deletedModels });
}