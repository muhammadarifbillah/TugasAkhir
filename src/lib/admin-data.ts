import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { PAGE_SIZE, pageWindow } from "@/lib/admin-query";
import type { AdminParams } from "@/lib/admin-query";

const DAY = 86_400_000;

/** Start of the rolling window the admin pages query from. */
export function sinceDays(days: number): Date {
  return new Date(Date.now() - days * DAY);
}

/** UTC day keys for the last `days` days, oldest first (matches the SQL buckets). */
export function recentDayKeys(days: number): string[] {
  return Array.from({ length: days }, (_, i) =>
    new Date(Date.now() - (days - 1 - i) * DAY).toISOString().slice(0, 10),
  );
}

export interface UsagePoint {
  day: string;
  prompt: number;
  completion: number;
}

/**
 * Platform-wide token usage per day. Chat turns keep usage in
 * `Message.promptMeta`; Design Studio and stack picks live in `AiUsage`, so both
 * sources are folded in one series, exactly like the per-user settings card.
 */
export async function usageSeries(since: Date): Promise<UsagePoint[]> {
  const rows = await prisma.$queryRaw<
    { day: Date; prompt: number | null; completion: number | null }[]
  >`
    SELECT day,
           SUM(prompt)::int AS prompt,
           SUM(completion)::int AS completion
    FROM (
      SELECT date_trunc('day', m."createdAt")::date AS day,
             COALESCE(SUM((m."promptMeta"->'usage'->>'prompt')::int), 0) AS prompt,
             COALESCE(SUM((m."promptMeta"->'usage'->>'completion')::int), 0) AS completion
      FROM messages m
      WHERE m.role = 'assistant' AND m."createdAt" >= ${since}
      GROUP BY date_trunc('day', m."createdAt")::date
      UNION ALL
      SELECT date_trunc('day', u."createdAt")::date AS day,
             u."promptTokens", u."completionTokens"
      FROM ai_usage u
      WHERE u."createdAt" >= ${since}
    ) merged
    GROUP BY day
    ORDER BY day ASC
  `;
  return rows.map((row) => ({
    day: new Date(row.day).toISOString().slice(0, 10),
    prompt: Number(row.prompt ?? 0),
    completion: Number(row.completion ?? 0),
  }));
}

/** Total tokens per user (prompt + completion) since `since`. */
export async function usageByUser(since: Date): Promise<Map<string, number>> {
  const rows = await prisma.$queryRaw<{ userId: string; tokens: number | null }[]>`
    SELECT "userId", SUM(tokens)::int AS tokens
    FROM (
      SELECT c."userId" AS "userId",
             COALESCE(SUM((m."promptMeta"->'usage'->>'prompt')::int), 0)
               + COALESCE(SUM((m."promptMeta"->'usage'->>'completion')::int), 0) AS tokens
      FROM messages m
      JOIN chats c ON c.id = m."chatId"
      WHERE m.role = 'assistant' AND m."createdAt" >= ${since}
      GROUP BY c."userId"
      UNION ALL
      SELECT u."userId", u."promptTokens" + u."completionTokens"
      FROM ai_usage u
      WHERE u."createdAt" >= ${since}
    ) merged
    GROUP BY "userId"
  `;
  return new Map(rows.map((row) => [row.userId, Number(row.tokens ?? 0)]));
}

/** Token totals per source. Chat turns are absent here; they carry no source. */
export async function usageBySource(
  userId: string,
  since: Date,
): Promise<{ source: string; tokens: number }[]> {
  const rows = await prisma.$queryRaw<{ source: string; tokens: number | null }[]>`
    SELECT source, SUM(tokens)::int AS tokens
    FROM (
      SELECT u.source AS source, u."promptTokens" + u."completionTokens" AS tokens
      FROM ai_usage u
      WHERE u."userId" = ${userId} AND u."createdAt" >= ${since}
    ) merged
    GROUP BY source
    ORDER BY tokens DESC
  `;
  return rows.map((row) => ({ source: row.source, tokens: Number(row.tokens ?? 0) }));
}

/** Prompt and completion split for one user, both token sources folded. */
export async function usageByUserSplit(
  userId: string,
  since: Date,
): Promise<{ prompt: number; completion: number }> {
  const rows = await prisma.$queryRaw<{ prompt: number | null; completion: number | null }[]>`
    SELECT COALESCE(SUM(prompt), 0)::int AS prompt,
           COALESCE(SUM(completion), 0)::int AS completion
    FROM (
      SELECT COALESCE(SUM((m."promptMeta"->'usage'->>'prompt')::int), 0) AS prompt,
             COALESCE(SUM((m."promptMeta"->'usage'->>'completion')::int), 0) AS completion
      FROM messages m
      JOIN chats c ON c.id = m."chatId"
      WHERE m.role = 'assistant' AND c."userId" = ${userId} AND m."createdAt" >= ${since}
      UNION ALL
      SELECT u."promptTokens", u."completionTokens"
      FROM ai_usage u
      WHERE u."userId" = ${userId} AND u."createdAt" >= ${since}
    ) merged
  `;
  return { prompt: Number(rows[0]?.prompt ?? 0), completion: Number(rows[0]?.completion ?? 0) };
}

/**
 * Average of the same score the dashboard shows (scanner first, AI fallback),
 * read in SQL so the admin list never loads every project's generated sources.
 */
export async function avgSecurityScore(): Promise<number | null> {
  const rows = await prisma.$queryRaw<{ avg: number | null }[]>`
    SELECT AVG(COALESCE(
      (p."globalSpec"->'testing'->>'scanScore')::float,
      (p."globalSpec"->'testing'->>'securityScore')::float
    )) AS avg
    FROM projects p
    WHERE jsonb_typeof(p."globalSpec"->'testing'->'scanScore') = 'number'
       OR jsonb_typeof(p."globalSpec"->'testing'->'securityScore') = 'number'
  `;
  const avg = rows[0]?.avg;
  return avg == null ? null : Math.round(Number(avg));
}

/** Score expression used by the raw SQL below, guarded against non-numeric JSON. */
const SCORE_SQL = Prisma.raw(`
  CASE
    WHEN jsonb_typeof(p."globalSpec"->'testing'->'scanScore') = 'number'
      THEN (p."globalSpec"->'testing'->>'scanScore')::float
    WHEN jsonb_typeof(p."globalSpec"->'testing'->'securityScore') = 'number'
      THEN (p."globalSpec"->'testing'->>'securityScore')::float
    ELSE NULL
  END
`);

const SCORE_SOURCE_SQL = Prisma.raw(`
  CASE
    WHEN jsonb_typeof(p."globalSpec"->'testing'->'scanScore') = 'number' THEN 'scanner'
    WHEN jsonb_typeof(p."globalSpec"->'testing'->'securityScore') = 'number' THEN 'ai'
    ELSE NULL
  END
`);

const SCANNED_SQL = Prisma.raw(`p."globalSpec"->'testing'->'scan'->>'scannedAt' IS NOT NULL`);

export interface AdminUserRow {
  id: string;
  email: string | null;
  role: string;
  createdAt: Date;
  projects: number;
  lastActive: Date | null;
  tokens: number;
  keysActive: number;
  keysTotal: number;
}

/**
 * One SQL statement for the whole users list: the token total has to sort and
 * paginate in the database, ordering the current page in JS would mix pages.
 */
export async function userRows(
  params: AdminParams,
  pageSize = PAGE_SIZE,
): Promise<{ rows: AdminUserRow[]; total: number }> {
  const { skip, take } = pageWindow(params.page, pageSize);

  const conditions: Prisma.Sql[] = [];
  if (params.q) {
    const like = `%${params.q}%`;
    conditions.push(Prisma.sql`u.email ILIKE ${like}`);
  }
  const role = params.filters.role;
  if (role === "admin" || role === "developer") {
    conditions.push(Prisma.sql`u.role = ${role}`);
  }
  if (params.filters.projects === "none") {
    conditions.push(Prisma.sql`NOT EXISTS (SELECT 1 FROM projects p WHERE p."userId" = u.id)`);
  }
  if (params.filters.projects === "some") {
    conditions.push(Prisma.sql`EXISTS (SELECT 1 FROM projects p WHERE p."userId" = u.id)`);
  }
  const auth = params.filters.auth;
  if (auth === "github") {
    conditions.push(Prisma.sql`u."githubUsername" IS NOT NULL`);
  } else if (auth === "password") {
    conditions.push(Prisma.sql`u."passwordHash" IS NOT NULL`);
  } else if (auth === "none") {
    conditions.push(Prisma.sql`u."githubUsername" IS NULL AND u."passwordHash" IS NULL`);
  }
  if (params.filters.activity === "noAudit") {
    conditions.push(Prisma.sql`NOT EXISTS (SELECT 1 FROM audit_logs a WHERE a."userId" = u.id)`);
  }
  if (params.filters.activity === "noChat") {
    conditions.push(Prisma.sql`NOT EXISTS (SELECT 1 FROM chats c WHERE c."userId" = u.id)`);
  }
  if (params.filters.provider) {
    conditions.push(
      Prisma.sql`EXISTS (SELECT 1 FROM user_api_keys k WHERE k."userId" = u.id AND k."providerCode" = ${params.filters.provider})`,
    );
  }
  const where = conditions.length
    ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`
    : Prisma.empty;

  const orderColumn =
    params.sort === "lastActive"
      ? Prisma.sql`"lastActive"`
      : params.sort === "tokens"
        ? Prisma.sql`tokens`
        : params.sort === "projects"
          ? Prisma.sql`projects`
          : Prisma.sql`u."createdAt"`;
  const direction = params.dir === "asc" ? Prisma.sql`ASC` : Prisma.sql`DESC`;

  const [rows, totals] = await Promise.all([
    prisma.$queryRaw<AdminUserRow[]>`
      WITH tokens AS (
        SELECT "userId", SUM(tokens)::int AS tokens
        FROM (
          SELECT c."userId" AS "userId",
                 COALESCE(SUM((m."promptMeta"->'usage'->>'prompt')::int), 0)
                   + COALESCE(SUM((m."promptMeta"->'usage'->>'completion')::int), 0) AS tokens
          FROM messages m
          JOIN chats c ON c.id = m."chatId"
          WHERE m.role = 'assistant' AND m."createdAt" >= ${sinceDays(params.days)}
          GROUP BY c."userId"
          UNION ALL
          SELECT u."userId", u."promptTokens" + u."completionTokens"
          FROM ai_usage u
          WHERE u."createdAt" >= ${sinceDays(params.days)}
        ) merged
        GROUP BY "userId"
      )
      SELECT u.id,
             u.email,
             u.role,
             u."createdAt",
             (SELECT count(*) FROM projects p WHERE p."userId" = u.id)::int AS projects,
             (SELECT max(a."createdAt") FROM audit_logs a WHERE a."userId" = u.id) AS "lastActive",
             COALESCE(t.tokens, 0) AS tokens,
             COALESCE(k.active, 0)::int AS "keysActive",
             COALESCE(k.total, 0)::int AS "keysTotal"
      FROM users u
      LEFT JOIN tokens t ON t."userId" = u.id
      LEFT JOIN (
        SELECT "userId",
               count(*) FILTER (WHERE "isActive") AS active,
               count(*) AS total
        FROM user_api_keys
        GROUP BY "userId"
      ) k ON k."userId" = u.id
      ${where}
      ORDER BY ${orderColumn} ${direction} NULLS LAST, u.id
      LIMIT ${take} OFFSET ${skip}
    `,
    prisma.$queryRaw<{ total: number }[]>`
      SELECT count(*)::int AS total FROM users u ${where}
    `,
  ]);

  return { rows, total: Number(totals[0]?.total ?? 0) };
}

/** Distinct providers a user actually holds a key for. */
export async function keyProviders(): Promise<string[]> {
  const rows = await prisma.userApiKey.findMany({
    distinct: ["providerCode"],
    select: { providerCode: true },
    orderBy: { providerCode: "asc" },
  });
  return rows.map((row) => row.providerCode);
}

/** Ids and names for the project filters; a few dozen rows at most. */
export async function projectOptions(): Promise<{ id: string; name: string }[]> {
  return prisma.project.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } });
}

export interface AdminUserProject {
  id: string;
  name: string;
  status: string;
  updatedAt: Date;
  stages: number;
  completed: number;
  activeStage: string | null;
  score: number | null;
}

export interface AdminUserDetail {
  user: {
    id: string;
    email: string | null;
    role: string;
    createdAt: Date;
    preferredLanguage: string;
    hasPassword: boolean;
    hasGithub: boolean;
    lastActive: Date | null;
  };
  keys: {
    active: number;
    total: number;
    items: {
      id: string;
      providerCode: string;
      isActive: boolean;
      createdAt: Date;
    }[];
  };
  models: { id: string; providerCode: string; isDefault: boolean }[];
  chats: number;
  messages: number;
  auditTotal: number;
  projects: AdminUserProject[];
  findings: {
    counts: Record<string, number>;
    latest: {
      id: string;
      title: string;
      severity: string;
      tool: string;
      projectId: string;
      projectName: string;
      createdAt: Date;
    }[];
  };
  usage: { prompt: number; completion: number; bySource: { source: string; tokens: number }[] };
  audit: {
    id: string;
    action: string;
    createdAt: Date;
    ipAddress: string | null;
    details: unknown;
  }[];
}

export async function userDetail(id: string, days: number): Promise<AdminUserDetail | null> {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      role: true,
      createdAt: true,
      preferredLanguage: true,
      passwordHash: true,
      githubUsername: true,
      apiKeys: {
        select: {
          id: true,
          providerCode: true,
          isActive: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      },
      models: {
        select: { id: true, providerCode: true, isDefault: true },
        orderBy: [{ isDefault: "desc" }, { providerCode: "asc" }],
      },
      _count: { select: { chats: true, auditLogs: true } },
    },
  });
  if (!user) return null;

  const since = sinceDays(days);
  const [
    projects,
    severity,
    latestFindings,
    usageSplit,
    bySource,
    audit,
    messages,
  ] = await Promise.all([
    prisma.$queryRaw<AdminUserProject[]>`
      SELECT p.id,
             p.name,
             p.status,
             p."updatedAt",
             (SELECT count(*) FROM project_stages ps WHERE ps."projectId" = p.id)::int AS stages,
             (SELECT count(*) FROM project_stages ps
               WHERE ps."projectId" = p.id AND ps.status = 'completed')::int AS completed,
             (SELECT s.name
               FROM project_stages ps
               JOIN stages s ON s.id = ps."stageId"
               WHERE ps."projectId" = p.id AND ps.status <> 'completed'
               ORDER BY s."orderIndex" ASC
               LIMIT 1) AS "activeStage",
             ${SCORE_SQL}::int AS score
      FROM projects p
      WHERE p."userId" = ${id}
      ORDER BY p."updatedAt" DESC
    `,
    prisma.securityFinding.groupBy({
      by: ["severity"],
      where: { project: { userId: id } },
      _count: { _all: true },
    }),
    prisma.securityFinding.findMany({
      where: { project: { userId: id } },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        title: true,
        severity: true,
        tool: true,
        createdAt: true,
        project: { select: { id: true, name: true } },
      },
    }),
    usageByUserSplit(id, since),
    usageBySource(id, since),
    prisma.auditLog.findMany({
      where: { userId: id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, action: true, createdAt: true, ipAddress: true, details: true },
    }),
    prisma.message.count({ where: { chat: { userId: id } } }),
  ]);

  const lastActive = audit[0]?.createdAt ?? null;
  const counts: Record<string, number> = {};
  for (const row of severity) counts[row.severity] = row._count._all;

  return {
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      preferredLanguage: user.preferredLanguage,
      hasPassword: Boolean(user.passwordHash),
      hasGithub: Boolean(user.githubUsername),
      lastActive,
    },
    keys: {
      active: user.apiKeys.filter((key) => key.isActive).length,
      total: user.apiKeys.length,
      items: user.apiKeys,
    },
    models: user.models,
    chats: user._count.chats,
    messages,
    auditTotal: user._count.auditLogs,
    projects,
    findings: {
      counts,
      latest: latestFindings.map((finding) => ({
        id: finding.id,
        title: finding.title,
        severity: finding.severity,
        tool: finding.tool,
        projectId: finding.project.id,
        projectName: finding.project.name,
        createdAt: finding.createdAt,
      })),
    },
    usage: { ...usageSplit, bySource },
    audit,
  };
}

export interface AdminProjectRow {
  id: string;
  name: string;
  status: string;
  updatedAt: Date;
  owner: string | null;
  ownerId: string;
  stages: number;
  completed: number;
  activeStage: string | null;
  score: number | null;
  scoreSource: "scanner" | "ai" | null;
  scanned: boolean;
  idle: boolean;
  findings: number;
  critical: number;
  high: number;
  stack: string;
}

/** Projects with owner, stage progress, score provenance and findings. */
export async function adminProjectRows(
  params: AdminParams,
  pageSize = PAGE_SIZE,
): Promise<{ rows: AdminProjectRow[]; total: number }> {
  const { skip, take } = pageWindow(params.page, pageSize);

  const conditions: Prisma.Sql[] = [];
  if (params.q) {
    const like = `%${params.q}%`;
    conditions.push(Prisma.sql`(p.name ILIKE ${like} OR u.email ILIKE ${like})`);
  }
  const status = params.filters.status;
  if (["draft", "in_progress", "completed", "in_revision"].includes(status)) {
    conditions.push(Prisma.sql`p.status = ${status}`);
  }
  if (params.filters.score === "none") {
    conditions.push(Prisma.sql`${SCORE_SQL} IS NULL`);
  }
  if (params.filters.idle === "7") {
    conditions.push(Prisma.sql`p.status = 'in_progress' AND p."updatedAt" < ${sinceDays(7)}`);
  }
  if (params.filters.scan === "yes") {
    conditions.push(SCANNED_SQL);
  }
  if (params.filters.scan === "no") {
    conditions.push(Prisma.sql`NOT (${SCANNED_SQL})`);
  }
  const where = conditions.length
    ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`
    : Prisma.empty;

  const orderColumn =
    params.sort === "score"
      ? SCORE_SQL
      : params.sort === "name"
        ? Prisma.sql`p.name`
        : Prisma.sql`p."updatedAt"`;
  const direction = params.dir === "asc" ? Prisma.sql`ASC` : Prisma.sql`DESC`;

  const [rows, totals] = await Promise.all([
    prisma.$queryRaw<Omit<AdminProjectRow, "idle">[]>`
      SELECT p.id,
             p.name,
             p.status,
             p."updatedAt",
             u.email AS owner,
             u.id AS "ownerId",
             (SELECT count(*) FROM project_stages ps WHERE ps."projectId" = p.id)::int AS stages,
             (SELECT count(*) FROM project_stages ps
               WHERE ps."projectId" = p.id AND ps.status = 'completed')::int AS completed,
             (SELECT s.name
               FROM project_stages ps
               JOIN stages s ON s.id = ps."stageId"
               WHERE ps."projectId" = p.id AND ps.status <> 'completed'
               ORDER BY s."orderIndex" ASC
               LIMIT 1) AS "activeStage",
             ${SCORE_SQL}::int AS score,
             ${SCORE_SOURCE_SQL} AS "scoreSource",
             (${SCANNED_SQL}) AS scanned,
             (SELECT count(*) FROM security_findings f WHERE f."projectId" = p.id)::int AS findings,
             (SELECT count(*) FROM security_findings f
               WHERE f."projectId" = p.id AND f.severity = 'critical')::int AS critical,
             (SELECT count(*) FROM security_findings f
               WHERE f."projectId" = p.id AND f.severity = 'high')::int AS high,
             COALESCE(p."languagePlan"->'recommendedStack'->>'framework', '') AS stack
      FROM projects p
      JOIN users u ON u.id = p."userId"
      ${where}
      ORDER BY ${orderColumn} ${direction} NULLS LAST, p.id
      LIMIT ${take} OFFSET ${skip}
    `,
    prisma.$queryRaw<{ total: number }[]>`
      SELECT count(*)::int AS total
      FROM projects p
      JOIN users u ON u.id = p."userId"
      ${where}
    `,
  ]);

  const idleCutoff = sinceDays(7);
  return {
    rows: rows.map((row) => ({
      ...row,
      idle: row.status === "in_progress" && row.updatedAt < idleCutoff,
    })),
    total: Number(totals[0]?.total ?? 0),
  };
}

export interface AdminProjectDetail {
  project: {
    id: string;
    name: string;
    description: string | null;
    status: string;
    currentVersion: string;
    template: string | null;
    targets: string[];
    stack: string;
    createdAt: Date;
    updatedAt: Date;
    ownerId: string;
    ownerEmail: string | null;
    globalSpec: Prisma.JsonValue | null;
  };
  stages: {
    code: string;
    name: string;
    status: string;
    percentage: number;
    startedAt: Date | null;
    completedAt: Date | null;
  }[];
  findings: {
    counts: Record<string, number>;
    latest: {
      id: string;
      title: string;
      severity: string;
      tool: string;
      filePath: string | null;
      line: number | null;
      cwe: string | null;
      owasp: string | null;
      createdAt: Date;
    }[];
  };
  requirements: Record<string, number>;
  deliverables: {
    id: string;
    type: string;
    title: string;
    version: string;
    githubRepoUrl: string | null;
    filePath: string | null;
    createdAt: Date;
  }[];
  revisions: {
    id: string;
    version: string;
    status: string;
    githubBranch: string | null;
    githubPrUrl: string | null;
    createdAt: Date;
  }[];
  audit: {
    id: string;
    action: string;
    createdAt: Date;
    ipAddress: string | null;
    details: unknown;
  }[];
}

export async function projectDetail(id: string): Promise<AdminProjectDetail | null> {
  const project = await prisma.project.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      description: true,
      status: true,
      currentVersion: true,
      template: true,
      targets: true,
      createdAt: true,
      updatedAt: true,
      userId: true,
      globalSpec: true,
      languagePlan: true,
      user: { select: { email: true } },
      projectStages: {
        select: {
          status: true,
          startedAt: true,
          completedAt: true,
          completionPercentage: true,
          stage: { select: { code: true, name: true, orderIndex: true } },
        },
      },
    },
  });
  if (!project) return null;

  const [severity, latestFindings, links, deliverables, revisions, audit] = await Promise.all([
    prisma.securityFinding.groupBy({
      by: ["severity"],
      where: { projectId: id },
      _count: { _all: true },
    }),
    prisma.securityFinding.findMany({
      where: { projectId: id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        title: true,
        severity: true,
        tool: true,
        filePath: true,
        line: true,
        cwe: true,
        owasp: true,
        createdAt: true,
      },
    }),
    prisma.requirementLink.groupBy({
      by: ["status"],
      where: { requirement: { projectId: id } },
      _count: { _all: true },
    }),
    prisma.deliverable.findMany({
      where: { projectId: id },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        type: true,
        title: true,
        version: true,
        githubRepoUrl: true,
        filePath: true,
        createdAt: true,
      },
    }),
    prisma.projectRevision.findMany({
      where: { projectId: id },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        version: true,
        status: true,
        githubBranch: true,
        githubPrUrl: true,
        createdAt: true,
      },
    }),
    prisma.auditLog.findMany({
      where: { details: { path: ["projectId"], equals: id } },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { id: true, action: true, createdAt: true, ipAddress: true, details: true },
    }),
  ]);

  const counts: Record<string, number> = {};
  for (const row of severity) counts[row.severity] = row._count._all;
  const requirements: Record<string, number> = {};
  for (const row of links) requirements[row.status] = row._count._all;

  const plan = project.languagePlan as Record<string, unknown> | null;
  const recommended = (plan?.recommendedStack as Record<string, unknown> | null) ?? null;
  const stack = typeof recommended?.framework === "string" ? recommended.framework : "";

  return {
    project: {
      id: project.id,
      name: project.name,
      description: project.description,
      status: project.status,
      currentVersion: project.currentVersion,
      template: project.template,
      targets: project.targets,
      stack,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      ownerId: project.userId,
      ownerEmail: project.user.email,
      globalSpec: project.globalSpec,
    },
    stages: [...project.projectStages]
      .sort((a, b) => a.stage.orderIndex - b.stage.orderIndex)
      .map((row) => ({
        code: row.stage.code,
        name: row.stage.name,
        status: row.status,
        percentage: row.completionPercentage,
        startedAt: row.startedAt,
        completedAt: row.completedAt,
      })),
    findings: {
      counts,
      latest: latestFindings,
    },
    requirements,
    deliverables,
    revisions,
    audit,
  };
}

export interface AdminSecurityRow {
  id: string;
  title: string;
  severity: string;
  tool: string;
  filePath: string | null;
  line: number | null;
  cwe: string | null;
  owasp: string | null;
  createdAt: Date;
  projectId: string;
  projectName: string;
}

/** `days` is optional: without it the full history is returned, so scans older than the default range still show up. */
export async function securityRows(params: AdminParams, days?: number): Promise<{
  rows: AdminSecurityRow[];
  total: number;
  counts: Record<string, number>;
}> {
  const { skip, take } = pageWindow(params.page);

  // Tiles count every filter except severity, so they always agree with the table.
  const base: Prisma.SecurityFindingWhereInput = {};
  if (days) base.createdAt = { gte: sinceDays(days) };
  if (params.filters.tool) base.tool = params.filters.tool;
  if (params.filters.project) base.projectId = params.filters.project;
  if (params.q) {
    base.OR = [
      { title: { contains: params.q, mode: "insensitive" } },
      { project: { name: { contains: params.q, mode: "insensitive" } } },
    ];
  }

  const where: Prisma.SecurityFindingWhereInput = { ...base };
  const severity = params.filters.severity;
  if (["low", "medium", "high", "critical"].includes(severity)) {
    where.severity = severity as "low" | "medium" | "high" | "critical";
  }

  const [rows, total, bySeverity] = await Promise.all([
    prisma.securityFinding.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      select: {
        id: true,
        title: true,
        severity: true,
        tool: true,
        filePath: true,
        line: true,
        cwe: true,
        owasp: true,
        createdAt: true,
        project: { select: { id: true, name: true } },
      },
    }),
    prisma.securityFinding.count({ where }),
    prisma.securityFinding.groupBy({ where: base, by: ["severity"], _count: { _all: true } }),
  ]);

  const counts: Record<string, number> = {};
  for (const row of bySeverity) counts[row.severity] = row._count._all;

  return {
    rows: rows.map((row) => ({
      id: row.id,
      title: row.title,
      severity: row.severity,
      tool: row.tool,
      filePath: row.filePath,
      line: row.line,
      cwe: row.cwe,
      owasp: row.owasp,
      createdAt: row.createdAt,
      projectId: row.project.id,
      projectName: row.project.name,
    })),
    total,
    counts,
  };
}

export async function securityTools(): Promise<string[]> {
  const rows = await prisma.securityFinding.findMany({
    distinct: ["tool"],
    select: { tool: true },
    orderBy: { tool: "asc" },
  });
  return rows.map((row) => row.tool);
}

export interface AdminAuditRow {
  id: string;
  action: string;
  createdAt: Date;
  ipAddress: string | null;
  details: unknown;
  userId: string | null;
  email: string | null;
}

export async function auditRows(
  params: AdminParams,
  pageSize = PAGE_SIZE,
): Promise<{ rows: AdminAuditRow[]; total: number }> {
  const { skip, take } = pageWindow(params.page, pageSize);

  const where: Prisma.AuditLogWhereInput = {};
  if (params.days > 0) where.createdAt = { gte: sinceDays(params.days) };
  if (params.filters.action && params.filters.action !== "all") {
    where.action = params.filters.action as Prisma.AuditLogWhereInput["action"];
  }
  if (params.filters.project) {
    where.details = { path: ["projectId"], equals: params.filters.project };
  }
  if (params.q) {
    where.user = { email: { contains: params.q, mode: "insensitive" } };
  }

  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      select: {
        id: true,
        action: true,
        createdAt: true,
        ipAddress: true,
        details: true,
        user: { select: { id: true, email: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    rows: rows.map((row) => ({
      id: row.id,
      action: row.action,
      createdAt: row.createdAt,
      ipAddress: row.ipAddress,
      details: row.details,
      userId: row.user?.id ?? null,
      email: row.user?.email ?? null,
    })),
    total,
  };
}

export interface TopUser {
  id: string;
  email: string | null;
  tokens: number;
}

/** Accounts that spent the most tokens in the window, chat and AI sources folded. */
export async function topUsersByTokens(since: Date, limit = 5): Promise<TopUser[]> {
  const rows = await prisma.$queryRaw<{ id: string; email: string | null; tokens: number }[]>`
    SELECT u.id, u.email, SUM(t.tokens)::int AS tokens
    FROM (
      SELECT c."userId" AS "userId",
             COALESCE(SUM((m."promptMeta"->'usage'->>'prompt')::int), 0)
               + COALESCE(SUM((m."promptMeta"->'usage'->>'completion')::int), 0) AS tokens
      FROM messages m
      JOIN chats c ON c.id = m."chatId"
      WHERE m.role = 'assistant' AND m."createdAt" >= ${since}
      GROUP BY c."userId"
      UNION ALL
      SELECT a."userId", a."promptTokens" + a."completionTokens"
      FROM ai_usage a
      WHERE a."createdAt" >= ${since}
    ) t
    JOIN users u ON u.id = t."userId"
    GROUP BY u.id, u.email
    HAVING SUM(t.tokens) > 0
    ORDER BY tokens DESC
    LIMIT ${limit}
  `;
  return rows.map((row) => ({ id: row.id, email: row.email, tokens: Number(row.tokens ?? 0) }));
}

/** How many projects sit on each active stage, plus finished and stage-less projects. */
export interface StageFunnelRow {
  code: string | null;
  done: boolean;
  total: number;
}

export async function stageFunnel(): Promise<StageFunnelRow[]> {
  const rows = await prisma.$queryRaw<
    { code: string | null; has_stage: boolean; ord: number | null; total: number }[]
  >`
    WITH first_open AS (
      SELECT DISTINCT ON (ps."projectId") ps."projectId", s.code, s."orderIndex"
      FROM project_stages ps
      JOIN stages s ON s.id = ps."stageId"
      WHERE ps.status <> 'completed'
      ORDER BY ps."projectId", s."orderIndex" ASC
    ), active AS (
      SELECT p.id,
             f.code,
             f."orderIndex",
             EXISTS (SELECT 1 FROM project_stages ps WHERE ps."projectId" = p.id) AS has_stage
      FROM projects p
      LEFT JOIN first_open f ON f."projectId" = p.id
    )
    SELECT code,
           has_stage,
           MIN("orderIndex") AS ord,
           count(*)::int AS total
    FROM active
    GROUP BY code, has_stage
    ORDER BY ord NULLS LAST, has_stage DESC
  `;
  return rows.map((row) => ({
    code: row.code,
    done: row.code === null && row.has_stage,
    total: Number(row.total ?? 0),
  }));
}

export interface AttentionCounts {
  criticalFindings: number;
  projectsWithoutScore: number;
  idleProjects: number;
  usersWithoutProjects: number;
}

/** The four numbers the overview turns into links to pre-filtered lists. */
export async function attentionCounts(): Promise<AttentionCounts> {
  const [critical, noScore, idle, noProjects] = await Promise.all([
    prisma.securityFinding.count({ where: { severity: "critical" } }),
    prisma.$queryRaw<{ total: number }[]>`
      SELECT count(*)::int AS total FROM projects p WHERE ${SCORE_SQL} IS NULL
    `,
    prisma.project.count({
      where: { status: "in_progress", updatedAt: { lt: sinceDays(7) } },
    }),
    prisma.user.count({ where: { projects: { none: {} } } }),
  ]);

  return {
    criticalFindings: critical,
    projectsWithoutScore: Number(noScore[0]?.total ?? 0),
    idleProjects: idle,
    usersWithoutProjects: noProjects,
  };
}
