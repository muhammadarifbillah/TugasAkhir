import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import { loadStageGuardByCode, StageLockedError, stageWriteError, writeErrorUnderLock } from "@/lib/stage-guard";
import { applyProposal } from "@/lib/analysis-proposal";
import { readLanguagePlan } from "@/lib/language-plan";
import type { AnalysisProposal } from "@/lib/gap-prompt";
import { requirementIdFor } from "@/lib/requirement-id";

interface RouteProps {
  params: Promise<{ id: string }>;
}

const bodySchema = z
  .object({
    proposalId: z.string().min(1),
    accept: z.array(z.string()).max(200).default([]),
  })
  .strict();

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

  const guard = await loadStageGuardByCode(id, "analysis", userId);
  const guardError = stageWriteError(guard);
  if (guardError) return NextResponse.json(guardError.body, { status: guardError.status });
  const stageId = guard!.projectStageId;

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string; userId: string }[]>`
        SELECT "id", "userId" FROM "projects" WHERE "id" = ${id} FOR UPDATE
      `;
      if (!locked[0] || locked[0].userId !== userId) return { kind: "notFound" as const };
      try {
        const refused = await writeErrorUnderLock(stageId, userId, tx);
        if (refused) return { kind: "stage" as const, refused };
      } catch (err) {
        if (err instanceof StageLockedError) return { kind: "stage" as const, refused: { status: err.status, body: err.body } };
        throw err;
      }

      const fresh = await tx.project.findUniqueOrThrow({ where: { id } });
      const spec = (fresh.globalSpec as Record<string, unknown> | null) ?? {};
      const analysis = (spec.analysis as Record<string, unknown> | null) ?? {};
      const proposal = (analysis.proposal as AnalysisProposal | null | undefined) ?? null;
      if (!proposal || !proposal.id) return { kind: "empty" as const };
      if (proposal.id !== parsed.data.proposalId) return { kind: "stale" as const };

      const beforeReqs = Array.isArray(analysis.securityRequirements)
        ? (analysis.securityRequirements as unknown[]).filter((v): v is string => typeof v === "string")
        : [];
      const applied = applyProposal(analysis, proposal, parsed.data.accept);
      const nextAnalysis: Record<string, unknown> = { ...applied.analysis };
      const afterReqs = Array.isArray(nextAnalysis.securityRequirements)
        ? (nextAnalysis.securityRequirements as string[])
        : beforeReqs;

      let requirementItems = Array.isArray(analysis.requirementItems)
        ? (analysis.requirementItems as { id: string; text: string }[]).filter(
            (it) => it && typeof it.id === "string" && typeof it.text === "string",
          )
        : beforeReqs.map((text, i) => ({ id: requirementIdFor(i), text }));
      if (applied.addedRequirements.length > 0) {
        const augmented = afterReqs.map((text, i) => ({ id: requirementIdFor(i), text }));
        requirementItems = augmented;
        nextAnalysis.requirementItems = augmented;
      } else if (requirementItems.length > 0) {
        nextAnalysis.requirementItems = requirementItems;
      }

      for (let i = beforeReqs.length; i < afterReqs.length; i++) {
        const reqId = requirementIdFor(i);
        await tx.securityRequirement.upsert({
          where: { projectId_reqId: { projectId: id, reqId } },
          update: { text: afterReqs[i] },
          create: { projectId: id, reqId, text: afterReqs[i] },
        });
      }

      const prevPlan = readLanguagePlan(fresh.languagePlan);
      let nextPlan: object | null = prevPlan;
      if (applied.stackAccepted) {
        nextPlan = {
          ...(prevPlan ?? {}),
          recommendedStack: nextAnalysis.recommendedStack,
          securityRequirements: afterReqs,
          decidedByUser: true,
        };
      } else if (prevPlan && applied.addedRequirements.length > 0) {
        nextPlan = { ...prevPlan, securityRequirements: afterReqs };
      }

      await tx.project.update({
        where: { id },
        data: {
          globalSpec: { ...spec, analysis: nextAnalysis } as Prisma.InputJsonValue,
          ...(nextPlan && nextPlan !== prevPlan ? { languagePlan: nextPlan as Prisma.InputJsonValue } : {}),
        },
      });
      return {
        kind: "ok" as const,
        accepted: applied.accepted.length,
        addedRequirements: applied.addedRequirements.length,
        stackAccepted: applied.stackAccepted,
      };
    });

    if (outcome.kind === "notFound") return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
    if (outcome.kind === "stage") return NextResponse.json(outcome.refused.body, { status: outcome.refused.status });
    if (outcome.kind === "empty") return NextResponse.json({ error: "No pending proposal.", code: "NO_PROPOSAL" }, { status: 404 });
    if (outcome.kind === "stale") return NextResponse.json({ error: "Proposal is out of date.", code: "PROPOSAL_STALE" }, { status: 409 });

    await writeAudit(
      userId,
      "UPDATE_PROJECT",
      { projectId: id, fields: ["analysisProposal"], accepted: outcome.accepted },
      requestIp(request),
    );
    return NextResponse.json({ ok: true, accepted: outcome.accepted });
  } catch (err) {
    if (err instanceof StageLockedError) return NextResponse.json(err.body, { status: err.status });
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
  const guard = await loadStageGuardByCode(id, "analysis", userId);
  const guardError = stageWriteError(guard);
  if (guardError) return NextResponse.json(guardError.body, { status: guardError.status });
  const stageId = guard!.projectStageId;

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string; userId: string }[]>`
        SELECT "id", "userId" FROM "projects" WHERE "id" = ${id} FOR UPDATE
      `;
      if (!locked[0] || locked[0].userId !== userId) return { kind: "notFound" as const };
      const refused = await writeErrorUnderLock(stageId, userId, tx);
      if (refused) return { kind: "stage" as const, refused };
      const fresh = await tx.project.findUniqueOrThrow({ where: { id } });
      const spec = (fresh.globalSpec as Record<string, unknown> | null) ?? {};
      const analysis = (spec.analysis as Record<string, unknown> | null) ?? {};
      if (!analysis.proposal) return { kind: "ok" as const, ignored: false };
      const nextAnalysis = { ...analysis };
      delete nextAnalysis.proposal;
      await tx.project.update({
        where: { id },
        data: { globalSpec: { ...spec, analysis: nextAnalysis } as Prisma.InputJsonValue },
      });
      return { kind: "ok" as const, ignored: true };
    });

    if (outcome.kind === "notFound") return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
    if (outcome.kind === "stage") return NextResponse.json(outcome.refused.body, { status: outcome.refused.status });

    await writeAudit(userId, "UPDATE_PROJECT", { projectId: id, fields: ["analysisProposalIgnored"] }, requestIp(request));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof StageLockedError) return NextResponse.json(err.body, { status: err.status });
    console.error("[api/projects/[id]/analysis/proposal] DELETE", err);
    return NextResponse.json({ error: "Failed to ignore proposal." }, { status: 500 });
  }
}
