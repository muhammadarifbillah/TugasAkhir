import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/admin";
import { auditActionLabel } from "@/lib/admin-labels";
import { requestIp, writeAudit } from "@/lib/audit";
import { toCsv, type CsvCell } from "@/lib/admin-csv";
import { adminProjectRows, auditRows, userRows } from "@/lib/admin-data";
import { parseAdminParams } from "@/lib/admin-query";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";

// shortcut: exports stop at 5000 rows; stream the CSV when a table outgrows it
const EXPORT_LIMIT = 5000;

/**
 * A cross-site form POST would otherwise download personal data and write an
 * audit row under the signed-in admin's name. Only same-host requests export.
 */
function isSameHost(request: Request): boolean {
  const host = request.headers.get("host");
  if (!host) return false;
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  const site = request.headers.get("sec-fetch-site");
  return site === null || site === "same-origin";
}

/**
 * The only way to get a CSV out of the console. It is a POST from the export
 * confirmation page so the reason is always captured before the data leaves and
 * every download lands in the audit trail.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ lang: string }> },
) {
  const { lang } = await context.params;
  const session = await auth();
  if (!session?.user?.id) return new Response("Unauthorized", { status: 401 });

  const actor = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true },
  });
  if (!isAdmin(actor?.role)) return new Response("Forbidden", { status: 403 });
  if (!isSameHost(request)) return new Response("Forbidden", { status: 403 });

  const form = await request.formData();
  const sp: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (key !== "reason" && typeof value === "string") sp[key] = value;
  }
  const reason = String(form.get("reason") ?? "").trim().slice(0, 500);
  const type = sp.type;

  if (reason.length < 8) {
    const back = new URL(`/${lang}/admin/export`, request.url);
    for (const [key, value] of Object.entries(sp)) back.searchParams.set(key, value);
    back.searchParams.set("error", "reason");
    redirect(`${back.pathname}${back.search}`);
  }

  const dict = await getDictionary(lang as Locale);

  let rows: CsvCell[][];
  let truncated = false;
  if (type === "audit") {
    const params = parseAdminParams(sp, {
      sorts: ["created"],
      defaultSort: "created",
      filters: ["action", "project"],
      defaultDays: 30,
      allowAllDays: true,
    });
    const { rows: data, total } = await auditRows(params, EXPORT_LIMIT);
    truncated = total > data.length;
    rows = [
      [dict.admin.colTime, dict.admin.colAction, dict.admin.colEmail, dict.admin.colIp, dict.admin.colDetails],
      ...data.map((row) => [
        row.createdAt.toISOString(),
        auditActionLabel(row.action, dict),
        row.email,
        row.ipAddress,
        row.details == null ? "" : JSON.stringify(row.details),
      ]),
    ];
  } else if (type === "users") {
    const params = parseAdminParams(sp, {
      sorts: ["joined", "lastActive", "tokens", "projects"],
      defaultSort: "joined",
      filters: ["role", "projects", "auth", "activity", "provider"],
      defaultDays: 30,
    });
    const { rows: data, total } = await userRows(params, EXPORT_LIMIT);
    truncated = total > data.length;
    rows = [
      [
        dict.admin.colEmail,
        dict.admin.colRole,
        dict.admin.colProjects,
        dict.admin.colTokens,
        dict.admin.colJoined,
        dict.admin.colKeys,
        dict.admin.colLastActive,
      ],
      ...data.map((row) => [
        row.email,
        row.role,
        row.projects,
        row.tokens,
        row.createdAt.toISOString(),
        `${row.keysActive}/${row.keysTotal}`,
        row.lastActive?.toISOString() ?? "",
      ]),
    ];
  } else if (type === "projects") {
    const params = parseAdminParams(sp, {
      sorts: ["updated", "score", "name"],
      defaultSort: "updated",
      filters: ["status", "score", "idle", "scan"],
      defaultDays: 30,
    });
    const { rows: data, total } = await adminProjectRows(params, EXPORT_LIMIT);
    truncated = total > data.length;
    rows = [
      [
        dict.admin.colName,
        dict.admin.colOwner,
        dict.dashboard.status,
        dict.admin.colStages,
        dict.dashboard.securityScore,
        dict.admin.findingsTitle,
        dict.admin.scanStatus,
        dict.admin.colUpdated,
      ],
      ...data.map((row) => [
        row.name,
        row.owner,
        row.status,
        `${row.completed}/${row.stages}`,
        row.score,
        row.findings,
        row.scanned ? dict.admin.scanned : dict.admin.neverScanned,
        row.updatedAt.toISOString(),
      ]),
    ];
  } else {
    return new Response("type must be audit, users or projects", { status: 400 });
  }

  await writeAudit(
    session.user.id,
    "EXPORT_DATA",
    { type, reason, filters: sp, rows: rows.length - 1, truncated },
    requestIp(request),
  );

  const filename = `fuse-${type}-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Response(`\uFEFF${toCsv(rows)}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
      "x-admin-export-truncated": truncated ? "true" : "false",
    },
  });
}
