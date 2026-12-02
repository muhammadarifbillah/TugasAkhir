import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { rateLimited } from "@/lib/rate-limit";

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

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      githubAccessTokenEncrypted: null,
      githubUsername: null,
      githubAvatarUrl: null,
    },
  });

  await writeAudit(session.user.id, "UPDATE_PROJECT", { action: "disconnect_github" }, requestIp(request));

  return NextResponse.json({ ok: true });
}
