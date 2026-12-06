import { headers } from "next/headers";
import { auth } from "@/auth";
import type { Prisma } from "@/generated/prisma/client";
import { requestIp, writeAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

// shortcut: one row per admin and record per 10 minutes; aggregate when per-visit
// history is actually needed
const VIEW_DEDUPE_MS = 10 * 60_000;

/**
 * Records that an admin opened a record that holds personal data, so the console
 * can answer "who looked at whom". Called from the detail pages, which is the
 * only place PII leaves the database.
 */
export async function recordAdminView(details: Record<string, unknown>): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const recent = await prisma.auditLog.findFirst({
    where: {
      userId: session.user.id,
      action: "VIEW_ADMIN",
      createdAt: { gte: new Date(Date.now() - VIEW_DEDUPE_MS) },
      details: { equals: details as Prisma.InputJsonValue },
    },
    select: { id: true },
  });
  if (recent) return;

  const ip = requestIp(new Request("http://admin.local/", { headers: await headers() }));
  await writeAudit(session.user.id, "VIEW_ADMIN", details, ip);
}
