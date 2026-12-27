import type { Prisma, Project } from "@/generated/prisma/client";
import type { AnalysisStepId } from "./analysis-coverage";
import { readProposal } from "./analysis-proposal";
import { analysisOf, analysisWriteError, lockedProject, withAnalysis } from "./brief-patch";
import { withStackInForce } from "./stack-in-force";
import { checkNeeds, checkPrompt, checkedBrief } from "./stage-one-check";

export type CheckStart = Awaited<ReturnType<typeof startCheck>>;

/**
 * What a check goes by: its prompt, and the open findings and suggestions a check of everything replaces. They are named
 * here, before the AI is asked, so that nothing saved while it reads is lost. No clocks are compared for that.
 */
export async function startCheck(db: Pick<Prisma.TransactionClient, "aiRecommendation">, project: Project, stageId: string, step?: AnalysisStepId) {
  const rows = await db.aiRecommendation.findMany({
    where: { projectStageId: stageId },
    select: { id: true, title: true, isApplied: true, basis: true, originMessageId: true, links: { select: { id: true }, take: 1 } },
    orderBy: { createdAt: "asc" },
  });
  // Chosen and linked ones stay, and so do those of the former catalog, which the AI did not make.
  const open = step ? [] : rows.filter((r) => !r.isApplied && r.links.length === 0 && !r.basis.includes("catalog"));
  const known = rows.filter((r) => !open.includes(r)).map((r) => r.title);
  const analysis = analysisOf(withStackInForce(project));
  return {
    project,
    stageId,
    known,
    prompt: checkPrompt(project, analysis, step, known),
    needs: checkNeeds(project, analysis, step),
    open: open.map(({ id, originMessageId }) => ({ id, originMessageId })),
    suggestions: step ? undefined : (readProposal(analysis.proposal)?.items ?? []),
  };
}

/** After a check of everything: deletes the open findings it did not report again, and records it when it was of the brief as it is now. */
export async function finishCheck(tx: Prisma.TransactionClient, userId: string, check: CheckStart, keep: readonly string[]): Promise<void> {
  const { project, stageId, known, prompt, open } = check;
  const fresh = await lockedProject(tx, project.id, userId);
  if (!fresh || (await analysisWriteError(tx, project.id, userId))) return;
  await tx.aiRecommendation.deleteMany({
    // A finding another reply said again meanwhile has the message of that reply.
    where: { projectStageId: stageId, isApplied: false, links: { none: {} }, id: { notIn: [...keep] }, OR: open },
  });
  const analysis = analysisOf(fresh);
  const same = checkedBrief(fresh) === checkedBrief(project) && checkPrompt({ ...fresh, name: project.name }, analysisOf(withStackInForce(fresh)), undefined, known) === prompt;
  if (!same) return;
  const globalSpec = withAnalysis(fresh, { ...analysis, checkedAt: new Date().toISOString() });
  await tx.project.update({ where: { id: project.id }, data: { globalSpec: globalSpec as Prisma.InputJsonValue } });
}
