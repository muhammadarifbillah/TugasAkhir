import { prisma } from "@/lib/prisma";
import { runStageTurn } from "@/lib/ai/engine";
import { NoModelConfiguredError } from "@/lib/ai/resolve-model";
import { logAiError } from "@/lib/ai/errors";
import { projectBrief } from "@/lib/project-brief";
import en from "@/dictionaries/en.json";

export function needsInitialAnalysis(globalSpec: unknown, messageCount: number): boolean {
  const spec = (globalSpec as Record<string, unknown> | null) ?? {};
  const analysis = (spec.analysis as Record<string, unknown> | null) ?? {};
  const summary = typeof analysis.summary === "string" ? analysis.summary.trim() : "";
  return summary.length === 0 && messageCount === 0;
}

export function initialAnalysisPrompt(project: {
  name: string;
  description: string | null;
  scopeRequirements: string | null;
  uiPreferences: string | null;
  template?: string | null;
  features?: unknown;
  theme?: unknown;
}): string {
  return [
    `Create the Stage 1 (Analysis & Requirements) result for "${project.name}".`,
    project.description ? `Description: ${project.description}` : "",
    project.scopeRequirements ? `Scope & requirements from the brief:\n${project.scopeRequirements}` : "",
    project.uiPreferences ? `UI preferences:\n${project.uiPreferences}` : "",
    projectBrief({ template: project.template ?? null, features: project.features, theme: project.theme }, en),
    "Fill scope, stack, security, data and at least 3 recommendations, and end with the stage_result JSON block.",
  ].filter(Boolean).join("\n\n");
}

/** One-shot analysis right after creation. Never throws into project creation. */
export async function runInitialAnalysis(projectId: string): Promise<void> {
  try {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { projectStages: { where: { stage: { code: "analysis" } }, include: { stage: true } } },
    });
    if (!project) return;
    const stage = project.projectStages[0];
    if (!stage) return;
    const messageCount = await prisma.message.count({
      where: { chat: { projectStageId: stage.id } },
    });
    if (!needsInitialAnalysis(project.globalSpec, messageCount)) return;

    await runStageTurn({
      userId: project.userId,
      projectId: project.id,
      projectStageId: stage.id,
      userPrompt: initialAnalysisPrompt(project),
    });
  } catch (err) {
    if (err instanceof NoModelConfiguredError) return;
    logAiError("[ai/auto-analysis]", err, "warn");
  }
}
