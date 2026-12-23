import { generateText } from "ai";
import { prisma } from "@/lib/prisma";
import { resolveUserModel, NoModelConfiguredError } from "@/lib/ai/resolve-model";
import { logAiError } from "@/lib/ai/errors";
import { AI_TURN_TIMEOUT_MS } from "@/lib/ai/provider";
import { parseStageResult } from "@/lib/ai/result";
import { recordAiUsage } from "@/lib/ai/usage";
import { sanitizePrompt } from "@/lib/sanitize";
import type { Prisma } from "@/generated/prisma/client";

/**
 * The plan this background call may write: only while the project still has none. A plan that
 * appeared meanwhile (the user's choice or the analysis turn) is kept as it is.
 */
export function stackPlanToWrite(
  current: unknown,
  result: { recommendedStack?: unknown; securityRequirements?: string[] },
): { recommendedStack: unknown; securityRequirements: string[]; decidedByUser: false } | null {
  if (current != null || !result.recommendedStack) return null;
  return { recommendedStack: result.recommendedStack, securityRequirements: result.securityRequirements ?? [], decidedByUser: false };
}

/**
 * One-shot AI call that fills the project's `languagePlan` right after
 * creation (Workstream A). Runs in the background — a missing model config
 * or a transient failure must never block project creation.
 */
export async function recommendStackForProject(projectId: string): Promise<void> {
  try {
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project || project.languagePlan) return;

    const resolved = await resolveUserModel(project.userId);
    const lang = project.outputLanguage || "en";

    const { text, usage } = await generateText({
      model: resolved.model,
      system: sanitizePrompt(
        `You are a senior software architect. Recommend a technology stack for a website project.\n` +
          `Project name: ${project.name}\n` +
          `Description: ${project.description ?? "Not specified"}\n` +
          `Template: ${project.template ?? "custom"}\n` +
          `Scope/requirements: ${project.scopeRequirements ?? "Not specified"}\n` +
          `Reply ONLY with a JSON object:\n` +
          `{\n  "recommendedStack": { "languages": string[], "framework": string, "database": string, "hosting": string },\n  "securityRequirements": string[]\n}\n` +
          `Write human-readable strings in ${lang}.`,
      ),
      messages: [{ role: "user", content: "Recommend the stack now." }],
      maxOutputTokens: 1024,
      maxRetries: 2,
      abortSignal: AbortSignal.timeout(AI_TURN_TIMEOUT_MS),
      temperature: 0.4,
    });

    await recordAiUsage({
      userId: project.userId,
      projectId,
      source: "stack",
      providerCode: resolved.providerCode,
      modelName: resolved.modelName,
      promptTokens: usage.inputTokens,
      completionTokens: usage.outputTokens,
    });

    const result = parseStageResult(text);
    if (!result?.recommendedStack) return;
    // The call took a while: decide on the row as it is now, so a stack chosen or analysed meanwhile stays.
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${projectId} FOR UPDATE`;
      const fresh = await tx.project.findUnique({ where: { id: projectId }, select: { languagePlan: true } });
      const plan = stackPlanToWrite(fresh?.languagePlan ?? null, result);
      if (!fresh || !plan) return;
      await tx.project.update({
        where: { id: projectId },
        data: { languagePlan: plan as unknown as Prisma.InputJsonValue },
      });
    });
  } catch (err) {
    if (err instanceof NoModelConfiguredError) {
      console.log("[ai/recommend-stack] no model configured — skipping background recommendation.");
    } else {
      logAiError("[ai/recommend-stack]", err, "warn");
    }
  }
}
