import { NextResponse } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { rateLimited } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import { loadStageGuardByCode, scanGuard, stageWriteError } from "@/lib/stage-guard";
import { scanProjectArtifacts } from "@/lib/scanner/run";
import { severityCounts } from "@/lib/scanner/score";
import { scanSaveFailure, withScanResult } from "@/lib/scan-result";
import { stageProgress } from "@/lib/stages";
import { countHandoverDeliverables } from "@/lib/deliverables";
import { scanStatusForLinks } from "@/lib/trace-status";

interface RouteProps {
  params: Promise<{ id: string }>;
}

/** Returns the most recent persisted findings and scan summary for a project. */
export async function GET(_request: Request, { params }: RouteProps) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    select: { userId: true, globalSpec: true },
  });
  if (!project || project.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const findings = await prisma.securityFinding.findMany({
    where: { projectId: id },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  const testing = ((project.globalSpec as Record<string, unknown> | null)?.testing as
    | Record<string, unknown>
    | null) ?? {};

  return NextResponse.json({
    findings,
    score: typeof testing.scanScore === "number" ? testing.scanScore : null,
    scan: testing.scan ?? null,
  });
}

/**
 * Runs the real scanner suite (Semgrep + Trivy + dependency audit) against the
 * project's generated source, persists the findings and stores the deterministic
 * security score in `globalSpec.testing.securityScore`.
 */
export async function POST(request: Request, { params }: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]/scan");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Scanning spawns containers, so keep the budget tight per user.
  if (rateLimited(`scan:${session.user.id}`, 5, 60_000)) {
    return NextResponse.json({ error: "Too many scans. Try again in a minute." }, { status: 429 });
  }

  const { id } = await params;
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || project.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const stageError = stageWriteError(scanGuard(await loadStageGuardByCode(id, "testing", session.user.id)));
  if (stageError) return NextResponse.json(stageError.body, { status: stageError.status });

  const globalSpec = (project.globalSpec as Record<string, unknown> | null) ?? {};
  const codeArtifacts = (globalSpec.codeArtifacts as Record<string, string> | null) ?? {};
  if (Object.keys(codeArtifacts).length === 0) {
    return NextResponse.json(
      { error: "No source code to scan yet. Generate code in the Development stage first." },
      { status: 409 },
    );
  }

  const report = await scanProjectArtifacts(codeArtifacts);
  const counts = severityCounts(report.findings);

  if (report.toolsRun.length === 0 || report.score === null) {
    await writeAudit(
      session.user.id,
      "RUN_SCAN",
      {
        projectId: id,
        score: null,
        findingCount: 0,
        toolsRun: report.toolsRun,
        toolsSkipped: report.toolsSkipped.map((t) => t.tool),
      },
      requestIp(request),
    );
    return NextResponse.json(
      {
        error: "Security scanners are unavailable (no scanner executed).",
        code: "SCANNER_UNAVAILABLE",
        score: null,
        counts,
        findings: [],
        toolsRun: report.toolsRun,
        toolsSkipped: report.toolsSkipped,
        durationMs: report.durationMs,
      },
      { status: 503 },
    );
  }

  const score = report.score;
  const scannedAt = new Date().toISOString();
  // The scan took minutes: merge into the spec as it is now, under the row lock, so code, AI results
  // or a reopen marker saved meanwhile survive (and code changed meanwhile shows as stale).
  // 20 s instead of Prisma's 5 s default: many findings and requirement links take longer to write.
  const saveError = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string; userId: string }[]>`
      SELECT "id", "userId" FROM "projects" WHERE "id" = ${id} FOR UPDATE
    `;
    // Deleted (or no longer this user's) while the scan ran.
    if (locked[0]?.userId !== session.user.id) throw new Error("PROJECT_GONE");
    const fresh = await tx.project.findUniqueOrThrow({ where: { id }, select: { globalSpec: true } });
    const nextSpec = withScanResult(fresh.globalSpec, codeArtifacts, {
      score,
      scannedAt,
      toolsRun: report.toolsRun,
      toolsSkipped: report.toolsSkipped,
      counts,
      findingCount: report.findings.length,
      durationMs: report.durationMs,
    });

    await tx.securityFinding.deleteMany({ where: { projectId: id } });
    await tx.securityFinding.createMany({
      data: report.findings.map((f) => ({
        projectId: id,
        tool: f.tool,
        ruleId: f.ruleId,
        severity: f.severity,
        title: f.title,
        description: f.description,
        filePath: f.filePath,
        line: f.line,
        cwe: f.cwe,
        owasp: f.owasp,
        nistTask: f.nistTask,
        isoControls: f.isoControls,
        raw: f.raw as Prisma.InputJsonValue,
      })),
    });
    await tx.project.update({
      where: { id },
      data: { globalSpec: nextSpec as unknown as Prisma.InputJsonValue },
    });

    // The stored progress copy follows the new scan; the stage status does not change.
    const testingStage = await tx.projectStage.findFirst({
      where: { projectId: id, stage: { code: "testing" } },
      select: { id: true, _count: { select: { recommendations: true } } },
    });
    if (testingStage) {
      await tx.projectStage.update({
        where: { id: testingStage.id },
        data: {
          completionPercentage: stageProgress("testing", nextSpec, {
            recommendationCount: testingStage._count.recommendations,
            deliverableCount: await countHandoverDeliverables(id, tx),
          }),
        },
      });
    }

    // Traceability: reflect the scan outcome onto the requirement links so the
    // matrix can mark a requirement verified (no high/critical finding for its
    // NIST task) or flagged (issues found). Same transaction: links and findings move together.
    const requirements = await tx.securityRequirement.findMany({
      where: { projectId: id, nistControlId: { not: null } },
      include: {
        nistControl: true,
        links: {
          select: { status: true, recommendation: { select: { isApplied: true } } },
        },
      },
    });
    const issueTasks = new Set(
      report.findings
        .filter((f) => f.severity === "critical" || f.severity === "high")
        .map((f) => f.nistTask)
        .filter((task): task is string => Boolean(task)),
    );
    for (const requirement of requirements) {
      const task = requirement.nistControl?.taskCode;
      if (!task) continue;
      const status = scanStatusForLinks(
        requirement.links.map((link) => ({
          status: link.status,
          applied: link.recommendation?.isApplied === true,
        })),
        issueTasks.has(task),
      );
      // Nothing applied yet: the scan has no evidence to verify against.
      if (status === "recommended") continue;
      await tx.requirementLink.updateMany({
        where: { requirementId: requirement.id, recommendation: { isApplied: true } },
        data: { status },
      });
    }
  }, { timeout: 20_000 }).then(
    () => null,
    (err: unknown) => {
      const failure = scanSaveFailure(err);
      console.error(`[api/projects/[id]/scan] saving the scan failed: ${failure.log}`);
      return failure;
    },
  );
  if (saveError) return NextResponse.json(saveError.body, { status: saveError.status });

  const savedFindings = await prisma.securityFinding.findMany({
    where: { projectId: id },
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  await writeAudit(session.user.id, "RUN_SCAN", {
    projectId: id,
    score: report.score,
    findingCount: report.findings.length,
    toolsRun: report.toolsRun,
    toolsSkipped: report.toolsSkipped.map((t) => t.tool),
  }, requestIp(request));

  return NextResponse.json({
    score: report.score,
    counts,
    findings: savedFindings,
    toolsRun: report.toolsRun,
    toolsSkipped: report.toolsSkipped,
    durationMs: report.durationMs,
  });
}
