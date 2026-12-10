import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { buildManualBook, buildComplianceReport, buildTraceabilityMatrix, buildDevelopmentBook } from "@/lib/docs";
import { manualBookPdfBuffer, complianceReportPdfBuffer, developmentBookPdfBuffer } from "@/lib/pdf";
import { rateLimited } from "@/lib/rate-limit";

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (rateLimited(`export:${session.user.id}`, 20, 60_000)) {
      return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
    }

    const url = new URL(request.url);
    const projectId = url.searchParams.get("projectId");
    const type = url.searchParams.get("type");
    const format = url.searchParams.get("format") ?? "md";

    if (
      !projectId ||
      (type !== "manual" && type !== "iso" && type !== "traceability" && type !== "development")
    ) {
      return NextResponse.json(
        { error: "projectId & type (manual|iso|traceability|development) required" },
        { status: 400 },
      );
    }
    if (format !== "pdf" && format !== "md") {
      return NextResponse.json({ error: "format must be pdf or md" }, { status: 400 });
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        projectStages: {
          include: { stage: true, recommendations: { include: { nistControl: true } } },
        },
        requirements: {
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

    // Exporting a half-finished project produces misleading docs.
    const allCompleted = project.projectStages.every((ps) => ps.status === "completed");
    if (!allCompleted) {
      return NextResponse.json(
        { error: "Export is available after all 5 stages are completed." },
        { status: 409 },
      );
    }

    const isManual = type === "manual";
    const isTrace = type === "traceability";
    const isDev = type === "development";
    if (isTrace && format === "pdf") {
      return NextResponse.json(
        { error: "Traceability matrix is available as Markdown only." },
        { status: 400 },
      );
    }
    const filename = isTrace
      ? "TRACEABILITY-MATRIX.md"
      : isManual
        ? format === "pdf"
          ? "MANUAL-BOOK.pdf"
          : "MANUAL-BOOK.md"
        : isDev
          ? format === "pdf"
            ? "DEVELOPMENT-BOOK.pdf"
            : "DEVELOPMENT-BOOK.md"
          : format === "pdf"
            ? "ISO-27001-COMPLIANCE.pdf"
            : "ISO-27001-COMPLIANCE.md";

    if (format === "pdf") {
      const buffer = isManual
        ? await manualBookPdfBuffer(project)
        : isDev
          ? await developmentBookPdfBuffer(project)
          : await complianceReportPdfBuffer(project);
      const pdfType = isManual
        ? "manual_book_pdf"
        : isDev
          ? "development_book_pdf"
          : "iso_compliance_pdf";

      await writeAudit(session.user.id, "GENERATE_DELIVERABLE", {
        projectId,
        type: pdfType,
        version: project.currentVersion,
      }, requestIp(request));

      await ensureDeliverable(projectId, pdfType, project.currentVersion);

      return new NextResponse(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const content = isManual
      ? buildManualBook(project)
      : isTrace
        ? buildTraceabilityMatrix({
            name: project.name,
            currentVersion: project.currentVersion,
            requirements: project.requirements,
          })
        : isDev
          ? buildDevelopmentBook(project)
          : buildComplianceReport(project);
    const mdType = isTrace
      ? "traceability_md"
      : isManual
        ? "manual_book_md"
        : isDev
          ? "development_book_md"
          : "iso_compliance_md";

    await writeAudit(session.user.id, "GENERATE_DELIVERABLE", {
      projectId,
      type: mdType,
      version: project.currentVersion,
  }, requestIp(request));

    if (!isTrace) {
      await ensureDeliverable(
        projectId,
        isManual ? "manual_book_md" : isDev ? "development_book_md" : "iso_compliance_md",
        project.currentVersion,
      );
    }

    return new NextResponse(content, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[api/export/doc]", err);
    return NextResponse.json(
      { error: "Export failed. The project may not be ready yet." },
      { status: 500 },
    );
  }
}

async function ensureDeliverable(
  projectId: string,
  type:
    | "manual_book_pdf"
    | "manual_book_md"
    | "iso_compliance_pdf"
    | "iso_compliance_md"
    | "development_book_pdf"
    | "development_book_md",
  version: string,
) {
  const existing = await prisma.deliverable.findFirst({
    where: { projectId, type },
    select: { id: true },
  });
  if (!existing) {
    await prisma.deliverable.create({
      data: {
        projectId,
        type,
        title: `${type.replaceAll("_", " ")} v${version}`,
        version,
      },
    });
  }
}
