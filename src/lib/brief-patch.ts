import { z } from "zod";
import { Prisma, type Project } from "@/generated/prisma/client";
import { refreshSeedAnalysis, renamedSummary, seedAnalysis } from "@/lib/analysis-seed";
import { refreshedRequirements, sameText } from "@/lib/brief-view";
import { parseDesignPrefs } from "@/lib/design-prefs";
import { isLocale, locales, type Dictionary } from "@/lib/i18n";
import { readLanguagePlan, userPlan } from "@/lib/language-plan";
import { prefJson } from "@/lib/pref-json";
import { validateProjectChoices } from "@/lib/project-brief";
import { parseIdea } from "@/lib/project-idea";
import { parseNeeds } from "@/lib/project-needs";
import { loadRequirementRows, syncProjectRequirements } from "@/lib/requirements";
import type { RequirementItem, RequirementRows } from "@/lib/requirement-id";
import { safeParse } from "@/lib/safe-parse";
import { PromptRejectedError } from "@/lib/sanitize";
import { parseSecurity } from "@/lib/security-controls";
import { categoryForTemplate } from "@/lib/site-categories";
import { stageWriteError, writeErrorUnderLock, type StageWriteError } from "@/lib/stage-guard";
import { parseUxPrefs } from "@/lib/ux-prefs";

export const briefFieldsSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  scopeRequirements: z.string().max(4000).optional(),
  description: z.string().max(2000).optional(),
  uiPreferences: z.string().max(10000).optional(),
  targets: z.array(z.enum(["web", "mobile"])).min(1).max(2).optional(),
  features: z.array(z.string()).optional(),
  needs: z.unknown().optional(),
  designPrefs: z.unknown().optional(),
  uxPrefs: z.unknown().optional(),
  security: z.unknown().optional(),
  idea: z.unknown().optional(),
  outputLanguage: z
    .string()
    .refine((v) => isLocale(v))
    .optional(),
});

export type BriefFields = z.infer<typeof briefFieldsSchema>;

export type BriefPatchOutcome =
  | { kind: "ok"; project: Project; updated: string[] }
  | { kind: "notFound" }
  | { kind: "refused"; status: number; body: { error: string; code?: string } };

/** A name may change at any time; these may not once Stage 1 is finished. */
const BRIEF_FIELDS = [
  "scopeRequirements",
  "description",
  "uiPreferences",
  "targets",
  "features",
  "needs",
  "designPrefs",
  "uxPrefs",
  "security",
  "idea",
  "outputLanguage",
] as const;

/** The choices requirementsDraft is built from. */
const DRAFT_FIELDS = ["targets", "features", "needs", "designPrefs", "uxPrefs", "security"] as const;

/** Why Stage 1 may not be written now, or null. Call it while holding the project row lock. */
export async function analysisWriteError(
  tx: Prisma.TransactionClient,
  projectId: string,
  userId: string,
): Promise<StageWriteError | null> {
  const stage = await tx.projectStage.findFirst({
    where: { projectId, stage: { code: "analysis" } },
    select: { id: true },
  });
  return stage ? writeErrorUnderLock(stage.id, userId, tx) : stageWriteError(null);
}

/**
 * The one way to change a stored brief. Everything is read after the project row lock, so an edit
 * builds on what an earlier request saved. Nothing is written unless the outcome is "ok".
 */
export async function applyBriefPatch(
  tx: Prisma.TransactionClient,
  { projectId: id, userId, fields: body, dicts }: { projectId: string; userId: string; fields: BriefFields; dicts: readonly Dictionary[] },
): Promise<BriefPatchOutcome> {
  const locked = await tx.$queryRaw<{ id: string; userId: string }[]>`
    SELECT "id", "userId" FROM "projects" WHERE "id" = ${id} FOR UPDATE
  `;
  if (!locked[0] || locked[0].userId !== userId) return { kind: "notFound" };
  const project = await tx.project.findUniqueOrThrow({ where: { id } });

  const briefChanged = BRIEF_FIELDS.some((f) => body[f] !== undefined);
  if (briefChanged) {
    const stageError = await analysisWriteError(tx, id, userId);
    if (stageError) return { kind: "refused", ...stageError };
  }

  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.scopeRequirements !== undefined) data.scopeRequirements = body.scopeRequirements;
  if (body.description !== undefined) data.description = body.description;
  if (body.uiPreferences !== undefined) data.uiPreferences = body.uiPreferences;
  if (body.outputLanguage !== undefined) data.outputLanguage = body.outputLanguage;
  if (body.targets !== undefined) data.targets = body.targets;

  const prefs: {
    needs?: ReturnType<typeof parseNeeds>;
    designPrefs?: ReturnType<typeof parseDesignPrefs>;
    uxPrefs?: ReturnType<typeof parseUxPrefs>;
    security?: ReturnType<typeof parseSecurity>;
    idea?: ReturnType<typeof parseIdea>;
  } = {};
  let features: string[] | undefined;
  // Old data that cannot be read must not refuse an edit of something else.
  const storedNeeds = safeParse(() => parseNeeds(project.needs));
  try {
    if (body.features !== undefined) {
      const choices = validateProjectChoices(project.template ?? "custom", body.features, project.theme ?? undefined);
      if (!choices.ok) return refused({ error: choices.error });
      features = choices.features ?? [];
    }
    if (body.needs !== undefined) prefs.needs = parseNeeds(body.needs);
    if (body.designPrefs !== undefined) prefs.designPrefs = parseDesignPrefs(body.designPrefs);
    if (body.uxPrefs !== undefined) prefs.uxPrefs = parseUxPrefs(body.uxPrefs);
    if (body.idea !== undefined) prefs.idea = parseIdea(body.idea);
    if (body.security !== undefined) {
      const effectiveNeeds = body.needs !== undefined ? prefs.needs : storedNeeds;
      const effectiveFeatures = features ?? (Array.isArray(project.features) ? (project.features as string[]) : []);
      prefs.security = parseSecurity(body.security, {
        category: categoryForTemplate(project.template)?.id ?? null,
        features: effectiveFeatures,
        ...(effectiveNeeds ? { roles: effectiveNeeds.roles, integrations: effectiveNeeds.integrations } : {}),
      });
    }
  } catch (error) {
    if (error instanceof PromptRejectedError) return refused({ error: "Prompt rejected", code: "PROMPT_REJECTED" });
    return refused({ error: "Invalid payload" });
  }

  if (features !== undefined) {
    data.features = features;
    const existingNeeds = body.needs !== undefined ? prefs.needs : storedNeeds;
    if (existingNeeds && existingNeeds.laterFeatures.some((f) => !features.includes(f))) {
      return refused({ error: "Later features must be selected features." });
    }
  }
  if (body.needs !== undefined) {
    const effectiveFeatures = features ?? (Array.isArray(project.features) ? (project.features as string[]) : []);
    if (prefs.needs && prefs.needs.laterFeatures.some((f) => !effectiveFeatures.includes(f))) {
      return refused({ error: "Later features must be selected features." });
    }
    data.needs = prefJson(prefs.needs);
  }
  if (body.designPrefs !== undefined) data.designPrefs = prefJson(prefs.designPrefs);
  if (body.uxPrefs !== undefined) data.uxPrefs = prefJson(prefs.uxPrefs);
  if (body.security !== undefined) data.security = prefJson(prefs.security);
  if (body.idea !== undefined) data.idea = prefJson(prefs.idea);

  // The project after this edit, with parsed values, never Prisma.DbNull sentinels.
  const edited = {
    ...project,
    ...data,
    features: features ?? (Array.isArray(project.features) ? (project.features as string[]) : []),
    needs: body.needs !== undefined ? prefs.needs : project.needs,
    designPrefs: body.designPrefs !== undefined ? prefs.designPrefs : project.designPrefs,
    uxPrefs: body.uxPrefs !== undefined ? prefs.uxPrefs : project.uxPrefs,
    security: body.security !== undefined ? prefs.security : project.security,
    idea: body.idea !== undefined ? prefs.idea : project.idea,
  };

  // Requirements still equal to the automatic draft follow the new choices; text the user wrote never changes.
  const stored = project.scopeRequirements ?? "";
  if (DRAFT_FIELDS.some((f) => body[f] !== undefined) && sameText(body.scopeRequirements ?? stored, stored)) {
    const next = refreshedRequirements(stored, project, edited, dicts);
    if (next !== stored) {
      const checked = briefFieldsSchema.shape.scopeRequirements.safeParse(next);
      if (!checked.success) return refused({ error: checked.error.issues[0].message, code: "INVALID_INPUT" });
      data.scopeRequirements = checked.data;
    }
  }

  // Refresh the Stage 1 brief-derived draft items so the page reflects the edited brief.
  let refresh: ReturnType<typeof refreshedAnalysis> = null;
  if (briefChanged) {
    refresh = refreshedAnalysis(edited, dicts, await loadRequirementRows(tx, id));
    if (refresh) {
      data.globalSpec = refresh.globalSpec;
      if (refresh.stack !== undefined) {
        data.languagePlan = refresh.stack === null ? Prisma.DbNull : (userPlan(refresh.stack) as unknown as Prisma.InputJsonValue);
      } else if (project.languagePlan !== null && !readLanguagePlan(project.languagePlan)) {
        // An own stack without anything filled in used to be stored as the user's decision.
        data.languagePlan = Prisma.DbNull;
      }
    }
  } else if (body.name !== undefined && body.name !== project.name) {
    const globalSpec = renamedAnalysis(project, body.name);
    // A name may change at any time, a finished stage may not.
    if (globalSpec && !(await analysisWriteError(tx, id, userId))) data.globalSpec = globalSpec;
  }

  if (refresh?.requirements) await syncProjectRequirements(tx, id, refresh.requirements);
  const updated = await tx.project.update({ where: { id }, data });
  return { kind: "ok", project: updated, updated: Object.keys(data).filter((k) => k !== "globalSpec") };
}

const refused = (body: { error: string; code?: string }): BriefPatchOutcome => ({ kind: "refused", status: 400, body });

/** The seeded Stage 1 summary opens with the project's name; a new name changes nothing else. Null when there is nothing to write. */
function renamedAnalysis(project: Pick<Project, "name" | "globalSpec">, to: string): Prisma.InputJsonValue | null {
  const spec = (project.globalSpec as Record<string, unknown> | null) ?? {};
  const analysis = (spec.analysis as Record<string, unknown> | null | undefined) ?? {};
  const { briefItems } = analysis;
  if (!Array.isArray(briefItems) || !briefItems.includes("summary") || briefItems.includes("ai:scope")) return null;
  const summary = renamedSummary(analysis.summary, project.name, to);
  return summary === null ? null : ({ ...spec, analysis: { ...analysis, summary } } as Prisma.InputJsonValue);
}

function refreshedAnalysis(
  project: Parameters<typeof seedAnalysis>[0] & Pick<Project, "globalSpec" | "outputLanguage">,
  dicts: readonly Dictionary[],
  known: RequirementRows,
): {
  globalSpec: Prisma.InputJsonValue;
  requirements: RequirementItem[] | null;
  stack: Record<string, unknown> | null | undefined;
} | null {
  const spec = (project.globalSpec as Record<string, unknown> | null) ?? {};
  const analysis = (spec.analysis as Record<string, unknown> | null) ?? null;
  if (!analysis) return null;
  try {
    // An unknown language falls back to the first one, as getDictionary does.
    const dict = dicts[locales.findIndex((l) => l === project.outputLanguage)] ?? dicts[0];
    const seed = seedAnalysis(project, dict);
    const otherTexts = new Map<string, string[]>();
    for (const { requirementKeys, result } of dicts.map((d) => seedAnalysis(project, d))) {
      requirementKeys.forEach((key, i) => otherTexts.set(key, [...(otherTexts.get(key) ?? []), result.securityRequirements![i]]));
    }
    const refreshed = refreshSeedAnalysis(analysis, seed, known, otherTexts);
    if (!refreshed) return null;
    return {
      globalSpec: { ...spec, analysis: refreshed.analysis } as unknown as Prisma.InputJsonValue,
      requirements: refreshed.requirements,
      stack: refreshed.stack,
    };
  } catch (err) {
    console.warn("[brief-patch] brief refresh failed", err);
    return {
      globalSpec: { ...spec, analysis: { ...analysis, reviewed: false } } as Prisma.InputJsonValue,
      requirements: null,
      stack: undefined,
    };
  }
}
