import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma, Project } from "@/generated/prisma/client";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import { acceptProposal, readProposal } from "@/lib/analysis-proposal";
import { storedBrief } from "@/lib/brief-edit";
import { analysisOf, analysisWriteError, applyBriefPatch, lockedProject, withAnalysis } from "@/lib/brief-patch";
import { getDictionary, locales } from "@/lib/i18n";
import { briefIsUsed, isBriefFirst } from "@/lib/stage-one";
import type { AnalysisProposal } from "@/lib/stage-one-check";

interface RouteProps {
  params: Promise<{ id: string }>;
}

const bodySchema = z
  .object({
    proposalId: z.string().min(1),
    accept: z.array(z.string()).max(200).default([]),
    ignore: z.array(z.string()).max(200).default([]),
  })
  .strict();

const refused = (status: number, error: string, code: string) => ({ kind: "refused" as const, status, body: { error, code } });

/** Leaves only these suggestions open; without any the proposal is gone. */
async function keepOpen(tx: Prisma.TransactionClient, project: Project, proposal: AnalysisProposal | null) {
  const analysis = { ...analysisOf(project) };
  if (proposal && proposal.items.length > 0) analysis.proposal = proposal;
  else delete analysis.proposal;
  await tx.project.update({ where: { id: project.id }, data: { globalSpec: withAnalysis(project, analysis) as Prisma.InputJsonValue } });
}

/** Changes the brief by the accepted suggestions and applies it to Stage 1; the ignored ones only close, and the ones not sent stay open. */
export async function POST(request: Request, { params }: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]/analysis/proposal");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized", code: "SESSION_EXPIRED" }, { status: 401 });
  }
  const userId = session.user.id;
  if (rateLimited(`analysis-proposal:${userId}`, 30)) {
    return NextResponse.json({ error: "Too many proposal updates. Slow down.", code: "RATE_LIMITED" }, { status: 429 });
  }

  const { id } = await params;
  const parsed = await parseJsonBody(request, bodySchema);
  if (!parsed.ok) return parsed.response;

  try {
    const dicts = await Promise.all(locales.map(getDictionary));
    const outcome = await prisma.$transaction(async (tx) => {
      const project = await lockedProject(tx, id, userId);
      if (!project) return { kind: "notFound" as const };
      const stageError = await analysisWriteError(tx, id, userId);
      if (stageError) return { kind: "refused" as const, ...stageError };
      const analysis = analysisOf(project);
      if (isBriefFirst(analysis) && !briefIsUsed(analysis)) return refused(409, "Use the brief first.", "BRIEF_NOT_USED");
      if (!isBriefFirst(analysis) || !analysis.proposal) return refused(404, "No pending proposal.", "NO_PROPOSAL");
      const proposal = readProposal(analysis.proposal);
      if (!proposal || proposal.id !== parsed.data.proposalId) return refused(409, "Proposal is out of date.", "PROPOSAL_STALE");

      const { accept, ignore } = parsed.data;
      const { fields, additions, ...result } = acceptProposal(storedBrief(project), proposal, accept, dicts[0]);
      let current = project;
      if (result.accepted.length > 0) {
        const patched = await applyBriefPatch(tx, { projectId: id, userId, fields, dicts, applyNow: true, additions });
        if (patched.kind !== "ok") return patched;
        current = patched.project;
      }
      const items = proposal.items.filter(({ id: item }) => !accept.includes(item) && !ignore.includes(item));
      if (items.length < proposal.items.length) await keepOpen(tx, current, { ...proposal, items });
      return { kind: "ok" as const, result };
    });

    if (outcome.kind === "notFound") return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
    if (outcome.kind === "refused") return NextResponse.json(outcome.body, { status: outcome.status });

    await writeAudit(
      userId,
      "UPDATE_PROJECT",
      { projectId: id, fields: [parsed.data.accept.length > 0 ? "analysisProposal" : "analysisProposalIgnored"], accepted: outcome.result.accepted.length },
      requestIp(request),
    );
    return NextResponse.json({ ok: true, ...outcome.result });
  } catch (err) {
    console.error("[api/projects/[id]/analysis/proposal]", err);
    return NextResponse.json({ error: "Failed to save proposal." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]/analysis/proposal");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized", code: "SESSION_EXPIRED" }, { status: 401 });
  }
  const userId = session.user.id;
  if (rateLimited(`analysis-proposal:${userId}`, 30)) {
    return NextResponse.json({ error: "Too many proposal updates. Slow down.", code: "RATE_LIMITED" }, { status: 429 });
  }

  const { id } = await params;
  try {
    const outcome = await prisma.$transaction(async (tx) => {
      const project = await lockedProject(tx, id, userId);
      if (!project) return { kind: "notFound" as const };
      const stageError = await analysisWriteError(tx, id, userId);
      if (stageError) return { kind: "refused" as const, ...stageError };
      if (analysisOf(project).proposal) await keepOpen(tx, project, null);
      return { kind: "ok" as const };
    });

    if (outcome.kind === "notFound") return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
    if (outcome.kind === "refused") return NextResponse.json(outcome.body, { status: outcome.status });

    await writeAudit(userId, "UPDATE_PROJECT", { projectId: id, fields: ["analysisProposalIgnored"] }, requestIp(request));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/projects/[id]/analysis/proposal] DELETE", err);
    return NextResponse.json({ error: "Failed to ignore proposal." }, { status: 500 });
  }
}
