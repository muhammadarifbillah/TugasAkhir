import { NextResponse } from "next/server";
import { Octokit } from "octokit";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { githubPatSchema } from "@/lib/api-schemas";
import { encryptSecret } from "@/lib/crypto";
import { githubConnection } from "@/lib/github-connection";
import { patCheckErrorCode } from "@/lib/github-push-error";
import { prisma } from "@/lib/prisma";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { rateLimited } from "@/lib/rate-limit";

/** Reports whether a GitHub token is stored, without returning the token. */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { githubUsername: true, githubAvatarUrl: true, githubAccessTokenEncrypted: true },
  });

  return NextResponse.json({ ...githubConnection(user), avatarUrl: user?.githubAvatarUrl ?? null });
}

/** Stores a Personal Access Token after GitHub confirms it. */
export async function POST(request: Request) {
  const csrfError = await validateCsrfRequest(request, "/api/user/github");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(`github-connect:${session.user.id}`, 5, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Try again in a minute.", code: "RATE_LIMITED" }, { status: 429 });
  }

  const raw = (await request.json().catch(() => null)) as { pat?: unknown } | null;
  const parsed = githubPatSchema.safeParse(raw);
  if (!parsed.success) {
    return typeof raw?.pat === "string" && raw.pat.trim().length < 20
      ? NextResponse.json({ error: "The token is too short.", code: "TOKEN_TOO_SHORT" }, { status: 400 })
      : NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }

  let login: string;
  let avatarUrl: string;
  try {
    const me = await new Octokit({ auth: parsed.data.pat }).rest.users.getAuthenticated();
    login = me.data.login;
    avatarUrl = me.data.avatar_url;
  } catch (err) {
    const code = patCheckErrorCode(err);
    if (code === "TOKEN_INVALID") return NextResponse.json({ error: "Invalid GitHub token.", code }, { status: 400 });
    if (code === "GITHUB_LIMITED") {
      return NextResponse.json({ error: "GitHub refused the check (rate limit or organisation rule).", code }, { status: 429 });
    }
    return NextResponse.json({ error: "GitHub could not be reached.", code }, { status: 502 });
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      githubAccessTokenEncrypted: encryptSecret(parsed.data.pat),
      githubUsername: login,
      githubAvatarUrl: avatarUrl,
    },
  });

  await writeAudit(session.user.id, "UPDATE_PROJECT", { action: "connect_github" }, requestIp(request));

  return NextResponse.json({ connected: true, username: login, avatarUrl });
}

/** Unlinks the GitHub account: clears the stored OAuth/PAT token & profile. */
export async function DELETE(request: Request) {
  const csrfError = await validateCsrfRequest(request, "/api/user/github");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(`github-unlink:${session.user.id}`, 5, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  }

  // Accounts rows written before tokens stopped being stored may still hold one.
  await prisma.$transaction([
    prisma.user.update({
      where: { id: session.user.id },
      data: {
        githubAccessTokenEncrypted: null,
        githubUsername: null,
        githubAvatarUrl: null,
      },
    }),
    prisma.account.updateMany({
      where: { userId: session.user.id, provider: "github" },
      data: { access_token: null, refresh_token: null, id_token: null },
    }),
  ]);

  await writeAudit(session.user.id, "UPDATE_PROJECT", { action: "disconnect_github" }, requestIp(request));

  return NextResponse.json({ ok: true });
}
