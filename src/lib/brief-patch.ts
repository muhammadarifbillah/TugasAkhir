import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { Prisma, type Project } from "@/generated/prisma/client";
import {
  NO_ADDITIONS,
  refreshSeedAnalysis,
  renamedSummary,
  seedAnalysis,
  summaryUnder,
  rolesAsApproved,
  withAdditions,
  withApprovedRoles,
  withOwnAiRoles,
  withScopeValues,
  type BriefAdditions,
  type SeedRefresh,
} from "@/lib/analysis-seed";
import { briefDifferences, sameStageOne } from "@/lib/brief-differences";
import { refreshedRequirements, sameText } from "@/lib/brief-view";
import { parseDesignPrefs } from "@/lib/design-prefs";
import { descriptionDraft, ideaDraft, type DraftChoices } from "@/lib/detail-drafts";
import { isLocale, locales, type Dictionary } from "@/lib/i18n";
import { ownStack, readLanguagePlan, securityRequirementsOf, stackInForce, userPlan } from "@/lib/language-plan";
import { prefJson } from "@/lib/pref-json";
import { validateProjectChoices } from "@/lib/project-brief";
import { parseIdea, type ProjectIdea } from "@/lib/project-idea";
import { parseNeeds } from "@/lib/project-needs";
import { loadRequirementRows, syncProjectRequirements } from "@/lib/requirements";
import type { RequirementRows } from "@/lib/requirement-id";
import { safeParse } from "@/lib/safe-parse";
import { PromptRejectedError } from "@/lib/sanitize";
import { parseSecurity } from "@/lib/security-controls";
import { categoryForTemplate } from "@/lib/site-categories";
import { EARLIER_WORDS, type SeedWords } from "@/lib/seed-words";
import { withStackInForce } from "@/lib/stack-in-force";
import { stageWriteError, writeErrorUnderLock, type StageWriteError } from "@/lib/stage-guard";
import { briefIsUsed, isBriefFirst, strings, type StageOneContent, type WaitingBrief } from "@/lib/stage-one";
import { checkedBrief } from "@/lib/stage-one-check";
import { completionGaps, stageProgress } from "@/lib/stages";
import { parseUxPrefs } from "@/lib/ux-prefs";
import { templateText } from "@/lib/wizard-detail";

export const briefFieldsSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  scopeRequirements: z.string().max(10_000).optional(),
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

/** The choices the automatic requirements are written from. */
const DRAFT_FIELDS = ["targets", "features", "needs", "designPrefs", "uxPrefs", "security"] as const;

/** The automatic description and idea of these choices. */
const detailDrafts = (choices: DraftChoices, dict: Dictionary): ProjectIdea & { description?: string } => ({
  description: descriptionDraft(choices, templateText(dict, choices.template, "Desc"), dict),
  ...ideaDraft(choices, dict),
});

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

/** The project as it is now, held by its row lock; null when it is not this user's. */
export async function lockedProject(tx: Prisma.TransactionClient, id: string, userId: string): Promise<Project | null> {
  const locked = await tx.$queryRaw<{ id: string; userId: string }[]>`
    SELECT "id", "userId" FROM "projects" WHERE "id" = ${id} FOR UPDATE
  `;
  return locked[0]?.userId === userId ? tx.project.findUniqueOrThrow({ where: { id } }) : null;
}

/**
 * The one way to change a stored brief. Everything is read after the project row lock, so an edit
 * builds on what an earlier request saved. Nothing is written unless the outcome is "ok".
 * Stage 1 follows at once only while the brief is used and not approved: before that the user has not
 * asked for it, and after it the change waits for fillFromBrief.
 * With `applyNow`, for accepted suggestions and removed additions on a used brief, it follows in every case, together with a
 * change that was waiting; it is never approved afterwards, and is refused when the brief cannot be read.
 */
export async function applyBriefPatch(
  tx: Prisma.TransactionClient,
  {
    projectId: id,
    userId,
    fields: body,
    dicts,
    applyNow = false,
    additions = NO_ADDITIONS,
    removed = NO_ADDITIONS,
  }: {
    projectId: string;
    userId: string;
    fields: BriefFields;
    dicts: readonly Dictionary[];
    applyNow?: boolean;
    additions?: BriefAdditions;
    removed?: BriefAdditions;
  },
): Promise<BriefPatchOutcome> {
  const project = await lockedProject(tx, id, userId);
  if (!project) return { kind: "notFound" };

  const briefChanged = applyNow || BRIEF_FIELDS.some((f) => body[f] !== undefined);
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
      edited.scopeRequirements = checked.data ?? null;
    }
  }

  // So do the description and the idea, each field in the language it was written in.
  if (DRAFT_FIELDS.some((f) => body[f] !== undefined)) {
    const drafts = dicts.map((d) => [detailDrafts(project, d), detailDrafts(edited, d)] as const);
    const follow = (field: keyof ProjectIdea | "description", text: string) => {
      const [, after] = drafts.find(([before]) => before[field] && sameText(before[field], text)) ?? [];
      return after ? (after[field] ?? "") : text;
    };
    if (edited.description) {
      const next = follow("description", edited.description).slice(0, 2000);
      if (next !== edited.description) data.description = edited.description = next;
    }
    const idea = safeParse(() => parseIdea(edited.idea ?? null));
    if (idea) {
      const next = Object.fromEntries(Object.entries(idea).map(([field, text]) => [field, follow(field as keyof ProjectIdea, text)]).filter(([, text]) => text)) as ProjectIdea;
      if (!isDeepStrictEqual(next, idea)) {
        edited.idea = parseIdea(next);
        data.idea = prefJson(edited.idea);
      }
    }
  }

  const storedAnalysis = analysisOf(project);
  const analysis = withOwnAiRoles(storedAnalysis, project);
  const renamed = body.name !== undefined && body.name !== project.name ? renamedAnalysis(analysis, project.name, edited, dicts) : null;
  let next: Record<string, unknown> | null = null;
  if (!briefChanged) {
    // A name may change at any time, a finished stage may not.
    if (renamed && !(await analysisWriteError(tx, id, userId))) next = renamed;
  } else if (isBriefFirst(analysis) && !briefIsUsed(analysis)) {
    // The plan holds the user's own stack from the start, for the labels outside Stage 1.
    const own = ownStack(prefs.needs);
    if (body.needs !== undefined && JSON.stringify(own) !== JSON.stringify(ownStack(storedNeeds))) data.languagePlan = planColumn(own);
  } else if (isBriefFirst(analysis)) {
    const known = await loadRequirementRows(tx, id);
    const refresh = refreshedAnalysis(edited, analysis, dicts, known, applyNow ? { additions, removed } : undefined);
    if (applyNow && !refresh) return UNREADABLE;
    if (applyNow || (analysis.reviewed !== true && (analysis.briefPending !== true || analysis.briefUnreadable === true))) {
      // Nobody approved this Stage 1: it follows, or waits only for the brief to be readable again.
      if (refresh) {
        next = { ...refresh.analysis, briefPending: false };
        if (refresh.requirements) await syncProjectRequirements(tx, id, refresh.requirements);
        Object.assign(data, planAfter(project, refresh.stack));
      } else {
        next = { ...waiting(renamed ?? analysis), briefUnreadable: true };
      }
    } else if (analysis.briefPending === true) {
      // What was approved can still have the words of an earlier version.
      const earlier = refresh && refreshedAnalysis(edited, analysis, dicts, known, undefined, EARLIER_WORDS);
      const again = [refresh, earlier].map((r) => r && approvedAgain(analysis, r.analysis, edited.name)).find(Boolean);
      next = again ?? waiting(renamed ?? analysis);
    } else {
      // What the brief said before this edit, under the new name; what is stored may be older than both.
      const old = { ...project, name: edited.name };
      const before = refresh && refreshedAnalysis(old, analysis, dicts, known);
      const unchanged = before && sameStageOne(before.analysis, refresh.analysis);
      // The AI's own roles can be told apart only beside the brief from before this edit, so they are stored now.
      const kept = renamed ?? (analysis === storedAnalysis ? null : analysis);
      if (unchanged) next = kept;
      else {
        const seeded = [before, refreshedAnalysis(old, analysis, dicts, known, undefined, EARLIER_WORDS)];
        next = waiting(withScopeValues(withApprovedRoles(renamed ?? analysis, project), edited.name, seeded));
      }
    }
  }

  // The AI's check was of the brief as it was. Only its own suggestions, once accepted, leave it standing.
  const outdated = applyNow ? removed.requirements.length + removed.data.length > 0 : checkedBrief(project) !== checkedBrief(edited);
  if (outdated && analysis.checkedAt !== undefined) {
    next = { ...(next ?? storedAnalysis) };
    delete next.checkedAt;
  }

  if (next) data.globalSpec = withAnalysis(project, next);
  const updated = await tx.project.update({ where: { id }, data });
  return { kind: "ok", project: updated, updated: Object.keys(data).filter((k) => k !== "globalSpec") };
}

/**
 * Fills Stage 1 from the brief as it is now, or applies a change that waited. Safe to repeat: an approved
 * result stays as it is, and `updated` is empty when nothing was left to write.
 */
export async function fillFromBrief(
  tx: Prisma.TransactionClient,
  { projectId: id, userId, dicts }: { projectId: string; userId: string; dicts: readonly Dictionary[] },
): Promise<BriefPatchOutcome> {
  const project = await lockedProject(tx, id, userId);
  if (!project) return { kind: "notFound" };
  const stageError = await analysisWriteError(tx, id, userId);
  if (stageError) return { kind: "refused", ...stageError };
  const analysis = withOwnAiRoles(analysisOf(project), project);
  if (!isBriefFirst(analysis)) return refused({ error: "This project has no brief-based Stage 1.", code: "NOT_BRIEF_BASED" }, 409);
  if (briefIsUsed(analysis) && analysis.reviewed === true) return { kind: "ok", project, updated: [] };

  const refresh = refreshedAnalysis(project, analysis, dicts, await loadRequirementRows(tx, id));
  if (!refresh) return UNREADABLE;
  const globalSpec = withAnalysis(project, { ...refresh.analysis, briefUsed: true, briefPending: false });
  const plan = planAfter(project, refresh.stack);
  if (Object.keys(plan).length === 0 && isDeepStrictEqual(JSON.parse(JSON.stringify(globalSpec)), project.globalSpec)) {
    return { kind: "ok", project, updated: [] };
  }
  if (refresh.requirements) await syncProjectRequirements(tx, id, refresh.requirements);
  await tx.projectStage.updateMany({
    where: { projectId: id, stage: { code: "analysis" } },
    data: { completionPercentage: stageProgress("analysis", globalSpec) },
  });
  const updated = await tx.project.update({ where: { id }, data: { ...plan, globalSpec: globalSpec as Prisma.InputJsonValue } });
  return { kind: "ok", project: updated, updated: ["globalSpec", ...Object.keys(plan)] };
}

/** Whether fillFromBrief would fill a part of Stage 1 that is empty now, as an earlier version could leave it. */
export function briefFillsGaps(project: Project, dicts: readonly Dictionary[]): boolean {
  const analysis = withOwnAiRoles(analysisOf(project), project);
  if (!briefIsUsed(analysis) || analysis.reviewed === true || analysis.briefPending === true) return false;
  const gaps = (stageOne: Record<string, unknown>) => completionGaps("analysis", withAnalysis(project, stageOne)).length;
  if (gaps(analysis) === 0) return false;
  const refresh = refreshedAnalysis(project, analysis, dicts, { rows: [], mentioned: [] });
  return refresh !== null && gaps(refresh.analysis) < gaps(analysis);
}

/** The change that waits for fillFromBrief, computed as it would apply it; null when none does. */
export function waitingBrief(project: Project, dicts: readonly Dictionary[]): WaitingBrief | null {
  // Against the stack the page shows.
  const analysis = withOwnAiRoles(analysisOf(withStackInForce(project)), project);
  if (!briefIsUsed(analysis) || analysis.briefPending !== true) return null;
  const none = { rows: [], mentioned: [] };
  const refresh = refreshedAnalysis(project, analysis, dicts, none);
  const approved = analysis.briefUnreadable !== true;
  if (!refresh) return { approved, changes: null };
  // The same brief in every language, now and in an earlier version: what is stored can be in the words of any of them.
  const wordings = locales.flatMap((outputLanguage) =>
    [undefined, EARLIER_WORDS].flatMap((words) => refreshedAnalysis({ ...project, outputLanguage }, analysis, dicts, none, undefined, words) ?? []),
  );
  const stored = withScopeValues(analysis, project.name, wordings);
  return { approved, changes: briefDifferences(stored, refresh.analysis, project.outputLanguage, wordings.map((wording) => wording.analysis)) };
}

const refused = (body: { error: string; code?: string }, status = 400): BriefPatchOutcome => ({ kind: "refused", status, body });
const UNREADABLE = refused({ error: "The brief could not be read. Edit it and try again.", code: "BRIEF_UNREADABLE" }, 422);

export const analysisOf = (project: Pick<Project, "globalSpec">): Record<string, unknown> =>
  ((project.globalSpec as Record<string, unknown> | null)?.analysis as Record<string, unknown> | null | undefined) ?? {};

export const withAnalysis = (project: Pick<Project, "globalSpec">, analysis: Record<string, unknown>): Record<string, unknown> => ({
  ...(project.globalSpec as Record<string, unknown> | null),
  analysis,
});

/** Stage 1 as a page shows it. */
export function stageOneContent({ globalSpec, languagePlan }: Pick<Project, "globalSpec" | "languagePlan">): StageOneContent {
  const analysis = analysisOf({ globalSpec });
  return {
    summary: typeof analysis.summary === "string" ? analysis.summary : "",
    roles: strings(analysis.roles),
    recommendedStack: stackInForce({ globalSpec, languagePlan }),
    securityRequirements: securityRequirementsOf(analysis, languagePlan),
    dataClassification: strings(analysis.dataClassification),
  };
}

/** Names that content, so that nothing else can be approved from the page. */
export function stageOneFingerprint(project: Pick<Project, "globalSpec" | "languagePlan">): string {
  const content = stageOneContent(project);
  // Postgres does not keep the order of the stack's fields.
  const recommendedStack = content.recommendedStack && Object.entries(content.recommendedStack).sort(([a], [b]) => (a < b ? -1 : 1));
  return createHash("sha256").update(JSON.stringify({ ...content, recommendedStack })).digest("hex");
}

const planColumn = (stack: Record<string, unknown> | null) =>
  stack === null ? Prisma.DbNull : (userPlan(stack) as unknown as Prisma.InputJsonValue);

/** The seeded Stage 1 summary opens with the project's name; a new name changes nothing else. Null when there is nothing to write. */
function renamedAnalysis(
  analysis: Record<string, unknown>,
  from: string,
  to: Parameters<typeof refreshedAnalysis>[0],
  dicts: readonly Dictionary[],
): Record<string, unknown> | null {
  const { briefItems } = analysis;
  if (!Array.isArray(briefItems) || !briefItems.includes("summary") || briefItems.includes("ai:scope")) return null;
  const summary =
    renamedSummary(analysis.summary, from, to.name) ??
    // It may open with an older name: a finished stage does not follow a rename.
    summaryUnder(to.name, analysis.summary, refreshedAnalysis(to, analysis, dicts, { rows: [], mentioned: [] })?.analysis.summary);
  return summary === null ? null : { ...analysis, summary };
}

/** An approved Stage 1 beside a changed brief: only its state changes. */
function waiting(approved: Record<string, unknown>): Record<string, unknown> {
  return { ...approved, reviewed: false, briefPending: true };
}

/** The approval back, under the current name, when the brief says again what was approved; null when it does not. */
function approvedAgain(stored: Record<string, unknown>, refreshed: Record<string, unknown>, name: string): Record<string, unknown> | null {
  // The project may have been renamed while the stage was finished and its summary could not follow.
  const named = { ...stored, summary: summaryUnder(name, stored.summary, refreshed.summary) ?? stored.summary };
  const approved: Record<string, unknown> = { ...named, reviewed: true, briefPending: false };
  delete approved.approvedRoles;
  if (!strings(stored.briefItems).includes("ai:scope")) return sameStageOne(named, refreshed) ? approved : null;
  // The stored list of roles can be older than the brief it was approved with.
  return rolesAsApproved(stored, refreshed) && sameStageOne({ ...named, roles: refreshed.roles }, refreshed) ? approved : null;
}

/** The languagePlan column that goes with a refreshed stack; empty when it stays as it is. */
function planAfter(project: Project, stack: SeedRefresh["stack"]) {
  if (stack === null) return project.languagePlan === null ? {} : { languagePlan: Prisma.DbNull };
  if (stack) return isDeepStrictEqual(userPlan(stack), project.languagePlan) ? {} : { languagePlan: planColumn(stack) };
  // An own stack without anything filled in used to be stored as the user's decision.
  return project.languagePlan !== null && !readLanguagePlan(project.languagePlan) ? { languagePlan: Prisma.DbNull } : {};
}

/** Stage 1 as this brief makes it; null when the brief holds something that cannot be read. */
function refreshedAnalysis(
  project: Parameters<typeof seedAnalysis>[0] & Pick<Project, "outputLanguage">,
  analysis: Record<string, unknown>,
  dicts: readonly Dictionary[],
  known: RequirementRows,
  change?: { additions: BriefAdditions; removed: BriefAdditions },
  words?: SeedWords,
): SeedRefresh | null {
  try {
    // An unknown language falls back to the first one, as getDictionary does.
    const dict = dicts[locales.findIndex((l) => l === project.outputLanguage)] ?? dicts[0];
    const seed = seedAnalysis(project, dict, words);
    const seeds = dicts.map((d) => seedAnalysis(project, d));
    const otherTexts = new Map<string, string[]>();
    for (const { requirementKeys, result } of seeds) {
      requirementKeys.forEach((key, i) => otherTexts.set(key, [...(otherTexts.get(key) ?? []), result.securityRequirements![i]]));
    }
    const current = change ? withAdditions(analysis, change.additions, seeds, change.removed) : analysis;
    const refreshed = refreshSeedAnalysis(current, seed, known, otherTexts);
    delete refreshed?.analysis.briefUnreadable;
    delete refreshed?.analysis.approvedRoles;
    return refreshed;
  } catch (err) {
    console.warn("[brief-patch] brief refresh failed", err);
    return null;
  }
}
