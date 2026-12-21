import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { rateLimited } from "@/lib/rate-limit";
import { buildSbom } from "@/lib/sbom";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(`export:${session.user.id}`, 20, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  }

  const url = new URL(request.url);
  const projectId = url.searchParams.get("projectId");
  if (!projectId) {
    return NextResponse.json({ error: "Missing projectId" }, { status: 400 });
  }

  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project || project.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const artifacts = ((project.globalSpec as Record<string, unknown> | null)?.codeArtifacts ??
    {}) as Record<string, string>;
  const doc = buildSbom({
    name: project.name,
    version: project.currentVersion,
    artifacts,
  });
  const components = Array.isArray(doc.components) ? doc.components.length : 0;

  await writeAudit(session.user.id, "GENERATE_DELIVERABLE", {
    projectId,
    type: "sbom",
    components,
  }, requestIp(request));

  return NextResponse.json(doc, {
    headers: {
      "Content-Disposition": `attachment; filename="sbom-${projectId}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
