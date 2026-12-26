import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { buildTraceabilityRows } from "@/lib/docs";
import { artifactsFingerprint, scanEvidence } from "@/lib/project-stats";

interface RouteProps {
  params: Promise<{ id: string }>;
}

/** Returns the requirement → NIST/ISO → file traceability matrix for the UI. */
export async function GET(_request: Request, { params }: RouteProps) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      requirements: {
        orderBy: { reqId: "asc" },
        include: {
          nistControl: true,
          links: { include: { recommendation: { include: { nistControl: true } } } },
        },
      },
    },
  });
  if (!project || project.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const scan = scanEvidence(project.globalSpec);
  const globalSpec = (project.globalSpec as Record<string, unknown> | null) ?? {};
  const currentFingerprint = artifactsFingerprint(
    globalSpec.codeArtifacts as Record<string, string> | null,
  );
  const scanInfo = scan
    ? { ...scan, stale: scan.fingerprint != null && scan.fingerprint !== currentFingerprint }
    : null;
  const rows = buildTraceabilityRows(project.requirements).map((row, i) => ({
    ...row,
    requirementId: project.requirements[i]?.id ?? null,
    // Verified only when the last scan cleared one of its links and the code
    // has not changed since; a user-applied flag alone is not evidence.
    verified:
      project.requirements[i]?.links.some((link) => link.status === "verified") === true &&
      Boolean(scanInfo && !scanInfo.stale),
  }));
  const summary = {
    total: rows.length,
    implemented: rows.filter((r) => r.status === "Implemented").length,
    partial: rows.filter((r) => r.status === "Partial").length,
    gap: rows.filter((r) => r.status === "Gap").length,
    issue: rows.filter((r) => r.status === "Issue").length,
  };

  return NextResponse.json({ rows, summary, scan: scanInfo });
}
