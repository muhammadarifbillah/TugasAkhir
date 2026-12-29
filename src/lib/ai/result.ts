import { z } from "zod";
import type {
  Prisma,
  RecommendationCategory,
  Severity,
} from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { countHandoverDeliverables } from "@/lib/deliverables";
import { stageProgress, stageUsesDeliverables } from "@/lib/stages";
import { StageLockedError, writeErrorUnderLock } from "@/lib/stage-guard";
import { requirementIdFor, surplusRequirementIds } from "@/lib/requirement-id";
import { planRecommendations, rebuiltLinkStatus, recommendationKey } from "@/lib/ai/recommendation-plan";
import { normalizePlan } from "@/lib/design";
import { processSchema } from "@/lib/bpmn";
import {
  findArtifactProblems,
  MAX_MODEL_OUTPUT_CHARS,
  validateArtifactPath,
} from "@/lib/artifact-paths";
import { objectEnd, repairControlCharsInStrings } from "@/lib/ai/reply-text";
import { isEmpty } from "@/lib/chat-display";
import { readProposal } from "@/lib/analysis-proposal";
import { CHECK_KEYS, basisValues, classifyProposal, mergeSuggestions, storableText, type ProposalItem } from "@/lib/stage-one-check";
import { readLanguagePlan } from "@/lib/language-plan";
import { randomUUID } from "node:crypto";

/**
 * Model-supplied file maps must not contain traversing or absolute paths and
 * must stay within size limits (see lib/artifact-paths).
 */
const artifactRecordSchema = z
  .record(z.string(), z.string())
  .refine((value) => findArtifactProblems(value).length === 0, {
    message: "code artifacts contain unsafe paths or exceed the size limits",
  });

export const recommendationSchema = z.object({
  category: z.string().optional(),
  severity: z.string().optional(),
  title: z.string().optional(),
  content: z.string().optional(),
  suggestedCode: z.string().optional(),
  nistTask: z.string().optional(),
  requirementIds: z.array(z.string()).optional(),
  file: z.string().optional(),
  description: z.string().optional(),
  fix: z.string().optional(),
  threat: z.string().optional(),
  likelihood: z.string().optional(),
  impact: z.string().optional(),
  mitigation: z.string().optional(),
  basis: z.union([z.array(z.string()), z.string().transform((value) => [value])]).optional(),
});

/** One recommended answer the user can pick or customise. */
export const choiceOptionSchema = z.object({
  label: z.string().min(1).max(120),
  value: z.string().min(1).max(500).optional(),
  description: z.string().max(240).optional(),
  recommended: z.boolean().optional(),
});

/** A single clarifying question rendered as choices under the AI reply. */
export const choicesSchema = z.object({
  question: z.string().min(1).max(240),
  options: z.array(choiceOptionSchema).min(2).max(4),
});

export type DesignChoice = z.infer<typeof choicesSchema>;

// A field that does not fit is left out; it must not cost the user the rest of the reply.
const ideaText = z.string().max(500).optional().catch(undefined);
const ideaResultSchema = z
  .object({ problem: ideaText, audience: ideaText, value: ideaText, successMetric: ideaText, mvp: ideaText })
  .partial()
  .optional()
  .catch(undefined);

export const stageResultSchema = z
  .object({
    summary: z.string().optional(),
    /** Idea fields for a brief that leaves them empty (Analysis). */
    idea: ideaResultSchema,
    choices: choicesSchema.optional(),
    recommendedStack: z.any().optional(),
    securityRequirements: z.array(z.string()).optional(),
    extraRequirements: z.array(z.string()).optional(),
    dataClassification: z.array(z.string()).optional(),
    uiDesign: z.array(z.string()).optional(),
    /** Structured design plan (roles → pages) used by the Design Studio. */
    uiPlan: z.any().optional(),
    /** One linear process per end-to-end business flow, rendered as BPMN. */
    processes: z.array(processSchema).optional(),
    /** User roles/actors identified during Analysis. */
    roles: z.array(z.string()).optional(),
    architecture: z.array(z.string()).optional(),
    threatModel: z.array(recommendationSchema).optional(),
    databaseSchema: z.array(z.string()).optional(),
    erdDiagram: z.string().optional(),
    authFlowDiagram: z.string().optional(),
    mermaid: z.array(z.string()).optional(),
    codeArtifacts: artifactRecordSchema.optional(),
    /** Files the model wants removed from the generated tree. */
    deletedFiles: z
      .array(z.string().refine((p) => validateArtifactPath(p) === null, "unsafe path"))
      .optional(),
    fixedArtifacts: artifactRecordSchema.optional(),
    findings: z.array(recommendationSchema).optional(),
    securityScore: z.number().optional(),
    manualBook: z.string().optional(),
    complianceReport: z.string().optional(),
    releaseChecklist: z.array(z.string()).optional(),
    recommendations: z.array(recommendationSchema).optional(),
  })
  .passthrough();

export type StageResult = z.infer<typeof stageResultSchema>;

/**
 * Applies a stage result on top of the current tree. Deletions win over
 * additions, and a deletion of a path that is not there is not a change.
 */
export function mergeArtifacts(
  existing: Record<string, string> | null,
  added: Record<string, string> | null,
  deleted: string[] | undefined,
): { files: Record<string, string>; changed: boolean } {
  const files = { ...(existing ?? {}), ...(added ?? {}) };
  let removed = 0;
  for (const path of deleted ?? []) {
    if (path in files) removed += 1;
    delete files[path];
  }
  return { files, changed: Object.keys(added ?? {}).length > 0 || removed > 0 };
}

export const planActionSchema = z.object({
  step: z.number(),
  description: z.string(),
  files: z.array(z.string()),
  impact: z.string(),
  subStep: z.string().optional(),
});

export const planResultSchema = z.object({
  type: z.literal("plan"),
  actions: z.array(planActionSchema),
  summary: z.string(),
  warnings: z.array(z.string()).optional(),
  estimatedSubSteps: z.array(z.string()),
});

export type PlanAction = z.infer<typeof planActionSchema>;
export type PlanResult = z.infer<typeof planResultSchema>;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** A text with something in it, at most this long. */
const cut = (value: unknown, max: number) => (typeof value === "string" && value.trim() ? value.trim().slice(0, max).toWellFormed() : undefined);
const list = (value: unknown) => (typeof value === "string" ? [value] : value);

/** A question of the AI, cut to what the studio shows; null when there is nothing to choose from. */
function readChoices(raw: unknown): DesignChoice | null {
  if (!isObject(raw) || !Array.isArray(raw.options)) return null;
  const options = raw.options.flatMap((given: unknown) => {
    const option = isObject(given) ? given : { label: given };
    const label = cut(option.label ?? option.value, 120);
    if (!label) return [];
    const answer = cut(option.value ?? option.label, 500);
    const description = cut(option.description, 240);
    return [{
      label,
      ...(answer !== label ? { value: answer } : {}),
      ...(description ? { description } : {}),
      ...(typeof option.recommended === "boolean" ? { recommended: option.recommended } : {}),
    }];
  });
  const kept = options.slice(0, 4);
  const best = options.find((option) => option.recommended);
  if (best && !kept.includes(best)) kept[3] = best;
  return choicesSchema.safeParse({ question: cut(raw.question, 240), options: kept }).data ?? null;
}

/** The files of a plan's action, one path each; a list that holds anything but text stays as it is, for the schema to refuse. */
function planFiles(value: unknown): unknown {
  const files = list(value) ?? [];
  if (!Array.isArray(files) || !files.every((file) => typeof file === "string")) return files;
  return [...new Set(files.flatMap((file) => file.split(/[,\n]/)).map((path) => path.trim()))].filter((path) => validateArtifactPath(path) === null);
}

interface PlanReply {
  plan: PlanResult | null;
  choices: DesignChoice | null;
  /** What a plan without actions says. */
  message: string | null;
}

/** What a plan leaves out is filled in; what it says but cannot be read refuses it, so that the user approves all of it or nothing. */
function readPlanObject(value: unknown): PlanReply {
  // Models write null for what is optional.
  const raw = JSON.parse(JSON.stringify(value, (_, field) => field ?? undefined) ?? "null") as unknown;
  if (!isObject(raw)) return { plan: null, choices: null, message: null };
  const wrapped = [raw.plan, raw.stage_result].find(isObject);
  const reply = wrapped ? { ...raw, ...wrapped } : raw;
  const actions = Array.isArray(reply.actions) ? reply.actions : null;
  const plan = planResultSchema.safeParse({
    ...reply,
    type: "plan",
    ...(reply.warnings === undefined ? {} : { warnings: list(reply.warnings) }),
    estimatedSubSteps: list(reply.estimatedSubSteps) ?? [],
    actions: actions?.map((action: unknown, i) =>
      isObject(action) ? { ...action, step: Number(action.step) || i + 1, files: planFiles(action.files), impact: action.impact ?? "" } : action,
    ),
  }).data;
  const choices = readChoices(reply.choices ?? reply);
  if (!plan || plan.actions.length > 0) return { plan: plan ?? null, choices, message: null };
  const warnings = (plan.warnings ?? []).filter((warning) => warning.trim()).map((warning) => `- ${warning.trim()}`).join("\n");
  return { plan: null, choices, message: !choices && plan.summary.trim() ? [plan.summary.trim(), warnings].filter(Boolean).join("\n\n") : null };
}

/** Reads a plan-mode reply, in which the JSON may stand between prose and other JSON: a plan, a question, a message, or none. */
export function parsePlanReply(text: string): PlanReply {
  const none: PlanReply = { plan: null, choices: null, message: null };
  if (text.length > MAX_MODEL_OUTPUT_CHARS) return none;
  const whole = extractJson(text);
  const replies = (whole === null ? jsonObjects(text) : [whole]).map(readPlanObject);
  return replies.find((reply) => reply.plan) ?? replies.find((reply) => reply.choices) ?? replies.find((reply) => reply.message) ?? none;
}

export const parsePlanResult = (text: string) => parsePlanReply(text).plan;

const CATEGORIES = new Set(["stack", "architecture", "secure_coding", "vulnerability", "compliance"]);
const SEVERITIES = new Set(["low", "medium", "high", "critical"]);

/** Robust JSON extraction from model output. */
export function extractJson(text: string): unknown | null {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    /* continue */
  }
  // Fenced output (```json ... ```) — models may embed ``` inside string
  // values, so anchor on the LAST fence instead of the first.
  if (trimmed.startsWith("```")) {
    const fenceEnd = trimmed.lastIndexOf("```");
    if (fenceEnd > 3) {
      const inner = trimmed.slice(trimmed.indexOf("\n") + 1, fenceEnd).trim();
      try {
        return JSON.parse(inner);
      } catch {
        /* continue */
      }
    }
  }
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) {
    const region = trimmed.slice(start, end + 1);
    try {
      return JSON.parse(region);
    } catch {
      const repaired = repairControlCharsInStrings(region);
      if (repaired) {
        try {
          return JSON.parse(repaired);
        } catch {
          return null;
        }
      }
      return null;
    }
  }
  return null;
}

/** Every JSON object that stands by itself in a text. The limit keeps a text full of open braces from being read over and over. */
function jsonObjects(text: string): unknown[] {
  const found: unknown[] = [];
  let left = 20_000_000;
  for (let i = text.indexOf("{"); i >= 0 && left > 0; ) {
    const end = objectEnd(text, i);
    left -= (end < 0 ? text.length : end) - i;
    const value = end < 0 ? null : extractJson(text.slice(i, end + 1));
    if (value !== null) found.push(value);
    i = text.indexOf("{", value === null ? i + 1 : end + 1);
  }
  return found;
}

export function normalizeCategory(value: string): RecommendationCategory {
  return (CATEGORIES.has(value) ? value : "compliance") as RecommendationCategory;
}

export function normalizeSeverity(value: string | undefined): Severity {
  return (value && SEVERITIES.has(value) ? value : "medium") as Severity;
}

/**
 * Models sometimes return a file list (`[{ path, content }]`) where the schema
 * expects a path→content map. Accept both; safety checks still run afterwards.
 */
export function normalizeArtifactRecord(value: unknown): unknown {
  const files = Array.isArray(value) ? listedFiles(value) : value;
  return isObject(files) ? Object.fromEntries(Object.entries(files).map(([path, content]) => [path, fileText(path, content)])) : files;
}

/**
 * The text of a file whose content did not come as text. Only a .json file can be made from an object or a list; for any
 * other path that would be broken code, so it stays as it is and the schema refuses it, like null or a number.
 */
function fileText(path: string, content: unknown): unknown {
  if (typeof content !== "object" || content === null) return content;
  if (!/\.json$/i.test(path)) {
    const own = isObject(content) ? contentOf(content) : undefined;
    return typeof own === "string" ? own : content;
  }
  if (isObject(content) && isWrapper(content)) {
    const own = contentOf(content) ?? null;
    // Text that is no JSON, not even with comments, is a field of the file.
    if (typeof own !== "string") return typeof own === "object" && own ? JSON.stringify(own, null, 2) : own;
    if (/^\s*(?:$|[{[]|\/[/*])/.test(own)) return own;
  }
  return JSON.stringify(content, null, 2);
}

/** Whether an object is { content } around a file, as in the list form, and not a file that has such a field. */
const isWrapper = (value: Record<string, unknown>) => {
  const keys = Object.keys(value);
  return keys.some((key) => CONTENT_KEYS.includes(key)) && keys.every((key) => [...CONTENT_KEYS, "path", "file", "language"].includes(key));
};
const CONTENT_KEYS = ["content", "code", "source"];
const contentOf = (row: Record<string, unknown>) => row.content ?? row.code ?? row.source;

function listedFiles(value: unknown[]): unknown {
  // The schema refuses a list: leaving out what is no file would hide that it is missing.
  if (!value.every(isObject)) return value;
  const files: Record<string, unknown> = {};
  for (const item of value) {
    const path = [item.path, item.file, item.name].find(
      (v): v is string => typeof v === "string" && v.trim().length > 0,
    );
    if (path) files[path] = contentOf(item) ?? null;
    else Object.assign(files, item);
  }
  return files;
}

/** One finding of a reply, with `null` and a file that is no text as absent; nothing when it cannot be read. */
function readFinding(raw: unknown): z.infer<typeof recommendationSchema>[] {
  const absent = (key: string, value: unknown) => value === null || (key === "file" && typeof value !== "string");
  const given = raw && typeof raw === "object" ? Object.fromEntries(Object.entries(raw).filter(([key, value]) => !absent(key, value))) : raw;
  const read = recommendationSchema.safeParse(given);
  return read.success ? [read.data] : [];
}

/** With `check`, a reply to a check of Stage 1: `null` for a key it asks for is an empty answer. */
export function parseStageResult(text: string, check = false): StageResult | null {
  // Refuse to parse implausibly large payloads before allocating anything else.
  if (text.length > MAX_MODEL_OUTPUT_CHARS) {
    console.warn(
      `[ai/result] Discarding oversized model output: ${text.length} chars > ${MAX_MODEL_OUTPUT_CHARS}`,
    );
    return null;
  }
  let parsed = extractJson(text);
  if (!parsed) return null;
  if (typeof parsed === "object" && !Array.isArray(parsed)) {
    let obj = parsed as Record<string, unknown>;
    // The prompts call the reply "stage_result", so models sometimes wrap it in that key.
    const wrapped = Object.keys(obj).length === 1 ? obj.stage_result : null;
    if (wrapped && typeof wrapped === "object" && !Array.isArray(wrapped)) parsed = obj = wrapped as Record<string, unknown>;
    if (check) {
      for (const key of CHECK_KEYS) if (obj[key] === null) obj[key] = [];
      if (Array.isArray(obj.idea) && obj.idea.length === 0) obj.idea = {};
    }
    const choices = readChoices(obj.choices);
    if (choices) {
      obj.choices = choices;
      // Beside a question models fill in the rest with null.
      for (const key of Object.keys(obj)) if (obj[key] === null) delete obj[key];
    } else delete obj.choices;
    for (const key of ["recommendations", "findings", "threatModel"]) {
      const rows = obj[key];
      if (!Array.isArray(rows)) continue;
      const read = rows.flatMap(readFinding);
      if (read.length === rows.length) {
        obj[key] = read;
        continue;
      }
      console.warn(`[ai/result] ${rows.length - read.length} of ${rows.length} item(s) of ${key} cannot be read`);
      if (read.length > 0) {
        obj[key] = read;
        if (key === "recommendations") obj.droppedRecommendations = true;
      } else if (check) {
        // None of them readable is not the same as none; outside a check the whole reply is refused below.
        delete obj[key];
      }
    }
    for (const key of ["codeArtifacts", "fixedArtifacts"]) {
      if (key in obj) obj[key] = normalizeArtifactRecord(obj[key]);
    }
  }
  const validated = stageResultSchema.safeParse(parsed);
  if (!validated.success) {
    // Surface WHY a structured response was rejected; otherwise a rejected
    // artifact path looks identical to a malformed response.
    const first = validated.error.issues[0];
    console.warn(
      `[ai/result] Stage result rejected at ${first?.path.join(".") || "<root>"}: ${first?.message}`,
    );
    return null;
  }
  return validated.data;
}

const RESULT_KEYS = Object.keys(stageResultSchema.shape).filter((key) => key !== "summary" && key !== "choices");

/**
 * A reply to a stage or build turn. A plan or JSON without anything of a stage result is none: read as one it would be
 * empty, and count as done. In a stage turn a summary or an empty list is an answer; a build that made nothing is not
 * finished, except that in Stage 1 without a brief the summary is what it makes (`summaryBuild`, see summaryIsResult).
 */
export function parseTurnResult(text: string, turn: "stage" | "build" | "summaryBuild" = "stage"): StageResult | null {
  let result = parseStageResult(text);
  if (isObject(result?.stage_result)) {
    const { stage_result: inner, ...beside } = result;
    result = parseStageResult(JSON.stringify({ ...beside, ...(inner as object) }));
  }
  if (!result) return null;
  const { summary, choices } = result;
  if (RESULT_KEYS.some((key) => !isEmpty(result[key]))) return result;
  const plans = [result, isObject(result.plan) ? result.plan : {}];
  if (plans.some(({ actions }) => Array.isArray(actions) && actions.length > 0)) return null;
  if (choices) return { ...(isEmpty(summary) ? {} : { summary }), choices };
  if (plans.some(({ type, actions }) => type === "plan" || Array.isArray(actions))) return null;
  return (turn !== "build" && !isEmpty(summary)) || (turn === "stage" && RESULT_KEYS.some((key) => result[key] !== undefined)) ? result : null;
}

/**
 * The suggestions in a chat answer of a Stage 1 with a brief, which may stand between prose and other JSON; null when it holds
 * none. More than one object with suggestions counts as unreadable: taking the first would lose the others without a word.
 */
export function parseChatResult(text: string): StageResult | null {
  if (text.length > MAX_MODEL_OUTPUT_CHARS) return null;
  const whole = extractJson(text);
  const found = (whole === null ? jsonObjects(text) : [whole]).map((value) => parseTurnResult(withoutNulls(value))).filter((result) => result !== null);
  return found.length === 1 ? found[0] : null;
}

/** An object as JSON without the keys the model had nothing for, also inside "stage_result". */
function withoutNulls(value: unknown): string {
  const given = (object: Record<string, unknown>) => Object.fromEntries(Object.entries(object).filter(([, field]) => field !== null));
  if (!isObject(value)) return JSON.stringify(value);
  return JSON.stringify(given(isObject(value.stage_result) ? { ...value, stage_result: given(value.stage_result) } : value));
}

/** A reply to a check of Stage 1; null as well when it answers nothing a check asks, which is not the same as finding nothing. */
export function parseCheckResult(text: string): StageResult | null {
  const result = parseStageResult(text, true);
  return result && CHECK_KEYS.some((key) => result[key] !== undefined) ? result : null;
}

/** Whether a reply answers all of a check: it has the keys the check needs, and no finding in it was unreadable. */
export function answersCheck(result: StageResult, needs: readonly (typeof CHECK_KEYS)[number][]): boolean {
  return needs.every((key) => result[key] !== undefined) && !(needs.includes("recommendations") && result.droppedRecommendations);
}

async function lookupNistIds(
  taskCodes: string[],
  client: DbClient = prisma,
): Promise<Map<string, number>> {
  const unique = [...new Set(taskCodes.filter(Boolean))];
  if (unique.length === 0) return new Map();
  const rows = await client.nistSsdfControl.findMany({
    where: { taskCode: { in: unique } },
    select: { id: true, taskCode: true },
  });
  return new Map(rows.map((r) => [r.taskCode, r.id]));
}

export interface PersistedRecommendation {
  id: string;
  category: RecommendationCategory;
  severity: Severity;
  title: string;
  content: string;
  suggestedCode: string | null;
  filePath: string | null;
  isApplied: boolean;
  nistTask: string | null;
  isoMappings: string[];
  requirementIds: string[];
}

/** Either the base client or an interactive-transaction client. */
type DbClient = Omit<
  PrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends"
>;

export interface PersistedResult {
  securityScore: number | null;
  recommendationsSaved: number;
  snapshotSaved: boolean;
  recommendations: PersistedRecommendation[];
  /** Ids of the suggestions and recommendations that were not there before. */
  added: string[];
}

/**
 * All that a Stage 1 with a brief takes from the AI: no files, and nothing that belongs to another stage. A recommendation names
 * no requirement either, because that is a link in the exported traceability.
 */
const suggestionsOf = ({ idea, roles, recommendedStack, extraRequirements, securityRequirements, dataClassification, recommendations }: StageResult): StageResult => ({
  idea, roles, recommendedStack, extraRequirements, securityRequirements, dataClassification,
  recommendations: recommendations?.map(({ category, severity, title, threat, content, description, mitigation, fix, nistTask, basis }) => ({
    category, severity, title, threat, content, description, mitigation, fix, nistTask, basis,
  })),
});

/**
 * Persists a parsed stage result: code artifacts (merged, without applying
 * `fixedArtifacts`), snapshot, language plan, cross-stage knowledge, and
 * recommendations.
 *
 * The whole write runs in one transaction and takes a row lock on the project
 * first: `globalSpec` is read-modify-written, so two concurrent turns would
 * otherwise silently drop each other's artifacts or stage knowledge.
 */
/**
 * Analysis fields from one stage result. Only fields the model actually sent
 * are returned: the caller spreads them over the stored stage, so an answer
 * without a stack (a follow-up chat reply) keeps the stack already recorded.
 */
export function analysisKnowledge(
  result: Pick<StageResult, "recommendedStack" | "securityRequirements" | "dataClassification">,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (result.recommendedStack) out.recommendedStack = result.recommendedStack;
  if (result.securityRequirements?.length) {
    out.securityRequirements = result.securityRequirements;
    out.requirementItems = result.securityRequirements.map((text, i) => ({
      id: requirementIdFor(i),
      text,
    }));
  }
  if (result.dataClassification?.length) out.dataClassification = result.dataClassification;
  return out;
}

/** One character Postgres refuses would cost the user the whole reply. */
function storableRecommendation(rec: z.infer<typeof recommendationSchema>): z.infer<typeof recommendationSchema> {
  return Object.fromEntries(
    Object.entries(rec).map(([field, value]) => [field, Array.isArray(value) ? value.map(storableText) : value && storableText(value)]),
  );
}

/** A finding of a new audit as findingHoldsStage reads it: a known severity in plain form, and a file name, if empty, on a severe one. */
function storedFinding(finding: z.infer<typeof recommendationSchema>): z.infer<typeof recommendationSchema> {
  const severity = finding.severity?.trim().toLowerCase();
  if (!severity || !SEVERITIES.has(severity)) return finding;
  const severe = severity === "high" || severity === "critical";
  return { ...finding, severity, ...(severe ? { file: finding.file ?? "" } : {}) };
}

export async function persistStageResult(input: {
  projectStageId: string;
  userId: string;
  result: StageResult;
  /** The reply judged all of Stage 1 again: its suggestions replace these open ones instead of joining them. See mergeSuggestions. */
  replaceProposal?: readonly Pick<ProposalItem, "id" | "repeats">[];
}, db: PrismaClient = prisma): Promise<PersistedResult> {
  const projectStage = await db.projectStage.findUnique({
    where: { id: input.projectStageId },
    include: { stage: true },
  });
  if (!projectStage) {
    throw new Error("Project stage not found or forbidden.");
  }
  const stageCode = projectStage.stage.code;

  const nistTasks = (input.result.recommendations ?? []).map((rec) => storableRecommendation(rec).nistTask ?? "");
  const nistMap = await lookupNistIds(nistTasks.filter(Boolean), db);

  return db.$transaction(async (tx) => {
    // Lock the project row so a concurrent persist cannot interleave its
    // read-modify-write of globalSpec with ours.
    const locked = await tx.$queryRaw<{ id: string; userId: string }[]>`
      SELECT "id", "userId" FROM "projects" WHERE "id" = ${projectStage.projectId} FOR UPDATE
    `;
    const owner = locked[0];
    if (!owner || owner.userId !== input.userId) {
      throw new Error("Project stage not found or forbidden.");
    }

    // Read fresh, inside the transaction and after the lock.
    const project = await tx.project.findUniqueOrThrow({
      where: { id: projectStage.projectId },
    });
    const refused = await writeErrorUnderLock(projectStage.id, input.userId, tx);
    if (refused) throw new StageLockedError(refused);

    const globalSpec = (project.globalSpec as Record<string, unknown> | null) ?? {};
    const existingAnalysis = (globalSpec.analysis as Record<string, unknown> | null) ?? {};
    // Wizard projects (seeded from a brief) never let AI overwrite the brief: AI results become proposals.
    const proposalMode = stageCode === "analysis" && typeof existingAnalysis.source === "string";
    const result = proposalMode ? suggestionsOf(input.result) : input.result;
    const recs = (result.recommendations ?? []).map(storableRecommendation);
    const added: string[] = [];
    // Keep stage progress separate from the AI security score.
    const securityScore =
      result.securityScore === undefined
        ? undefined
        : Math.max(0, Math.min(100, Math.round(result.securityScore)));
    const existingPlan = readLanguagePlan(project.languagePlan);
    const existingArtifacts =
      (globalSpec.codeArtifacts as Record<string, string> | null) ?? null;

    // Deletions win over additions; only real removals count as a change.
    const { files: mergedArtifacts, changed: artifactsChanged } = mergeArtifacts(
      existingArtifacts,
      result.codeArtifacts ?? null,
      result.deletedFiles,
    );

    let snapshotSaved = false;
    if (artifactsChanged) {
      await tx.websiteSnapshot.create({
        data: {
          projectStageId: projectStage.id,
          version: project.currentVersion,
          codeArtifacts: mergedArtifacts,
          diffSummary: result.summary ?? `Stage ${stageCode} update`,
        },
      });
      snapshotSaved = true;
    }

    // Build the next globalSpec once, so there is exactly one write.
    let nextSpec: Record<string, unknown> = { ...globalSpec };
    if (artifactsChanged) {
      nextSpec.codeArtifacts = mergedArtifacts;
    }

    const stageKnowledge: Record<string, unknown> = {};
    if (result.summary && !proposalMode) stageKnowledge.summary = result.summary;
    if (stageCode === "analysis" && !proposalMode) {
      Object.assign(stageKnowledge, analysisKnowledge(result));
    }
    if (stageCode === "design" && result.uiDesign) {
      stageKnowledge.uiDesign = result.uiDesign;
    }
    if (stageCode === "design" && result.uiPlan) {
      stageKnowledge.uiPlan = normalizePlan(result.uiPlan);
    }
    if (stageCode === "design" && result.processes) {
      stageKnowledge.processes = result.processes;
    }
    if (stageCode === "analysis" && result.roles && !proposalMode) {
      stageKnowledge.roles = result.roles;
    }
    if (proposalMode) {
      const open = readProposal(existingAnalysis.proposal);
      const fresh = classifyProposal(project, existingAnalysis, result);
      const items = mergeSuggestions(open?.items ?? [], fresh, input.replaceProposal);
      added.push(...items.filter((item) => !open?.items.some(({ id }) => id === item.id)).map((item) => item.id));
      if (input.replaceProposal || fresh.length > 0) {
        const analysis: Record<string, unknown> = { ...existingAnalysis };
        if (items.length > 0) analysis.proposal = { ...(open?.items.some((item) => item.id === items[0].id) ? open : { id: randomUUID(), createdAt: new Date().toISOString() }), items };
        else delete analysis.proposal;
        nextSpec = { ...nextSpec, analysis };
      }
    }

    if (result.architecture) stageKnowledge.architecture = result.architecture;
    if (result.threatModel) stageKnowledge.threatModel = result.threatModel;
    if (result.databaseSchema) stageKnowledge.databaseSchema = result.databaseSchema;
    if (result.erdDiagram) stageKnowledge.erdDiagram = result.erdDiagram;
    if (result.authFlowDiagram) stageKnowledge.authFlowDiagram = result.authFlowDiagram;
    if (result.mermaid) stageKnowledge.mermaid = result.mermaid;
    if (result.findings) stageKnowledge.findings = result.findings.map(storedFinding);
    if (result.fixedArtifacts) stageKnowledge.fixedArtifacts = result.fixedArtifacts;
    if (securityScore !== undefined) stageKnowledge.securityScore = securityScore;
    if (result.manualBook) stageKnowledge.manualBook = result.manualBook;
    if (result.complianceReport) stageKnowledge.complianceReport = result.complianceReport;
    if (result.releaseChecklist) stageKnowledge.releaseChecklist = result.releaseChecklist;

    if (Object.keys(stageKnowledge).length > 0) {
      nextSpec = {
        ...nextSpec,
        [stageCode]: {
          ...((nextSpec[stageCode] as Record<string, unknown>) ?? {}),
          ...stageKnowledge,
        },
      };
    }

    await tx.project.update({
      where: { id: project.id },
      data: {
        globalSpec: nextSpec as unknown as Prisma.InputJsonValue,
        // The plan is only replaced when the model actually proposed a stack, and never over a user's choice.
        ...(stageCode === "analysis" && result.recommendedStack && !proposalMode && existingPlan?.decidedByUser !== true
          ? {
              languagePlan: {
                recommendedStack: result.recommendedStack,
                securityRequirements: result.securityRequirements ?? [],
                decidedByUser: false,
              } as unknown as Prisma.InputJsonValue,
            }
          : {}),
      },
    });

    const assistantMessage = await tx.message.findFirst({
      where: { chat: { projectStageId: projectStage.id }, role: "assistant" },
      orderBy: { createdAt: "desc" },
    });

    // Traceability: resolve (and, for the analysis stage, create) the project's
    // security requirements so recommendations can be linked to what they satisfy.
    const requirementIdByReqId = new Map<string, string>();
    const existingReqs = await tx.securityRequirement.findMany({
      where: { projectId: project.id },
      select: { id: true, reqId: true },
    });
    for (const r of existingReqs) requirementIdByReqId.set(r.reqId, r.id);

    // Only a result that actually lists requirements may resync them; a reply
    // without the list would otherwise delete every unlinked requirement.
    if (stageCode === "analysis" && !proposalMode && stageKnowledge.securityRequirements) {
      const texts = stageKnowledge.securityRequirements as string[];
      for (let i = 0; i < texts.length; i++) {
        const reqId = requirementIdFor(i);
        const row = await tx.securityRequirement.upsert({
          where: { projectId_reqId: { projectId: project.id, reqId } },
          update: { text: texts[i] },
          create: { projectId: project.id, reqId, text: texts[i] },
        });
        requirementIdByReqId.set(reqId, row.id);
      }
      // A shorter list means the earlier extra requirements are gone. Delete the
      // leftovers, but never one that already has traceability links.
      const surplus = surplusRequirementIds(
        [...requirementIdByReqId.keys()],
        texts.length,
      );
      if (surplus.length > 0) {
        await tx.securityRequirement.deleteMany({
          where: {
            projectId: project.id,
            reqId: { in: surplus },
            links: { none: {} },
          },
        });
      }
    }

    let recommendationsSaved = 0;
    const touchedIds: string[] = [];
    if (recs.length > 0) {
      // "catalog" marks recommendations from before the AI check; they are still stored and shown.
      const allowedBasis = new Set<string>(["catalog", ...basisValues(project)]);
      const filterBasis = (basis: string[] | undefined): string[] =>
        [...new Set((basis ?? []).filter((b) => typeof b === "string" && allowedBasis.has(b)))].slice(0, 20);
      // One row per title in the stage: a stage that runs again (or the top-up)
      // updates its open recommendations instead of adding copies; applied ones stay as they are.
      const existingRecs = await tx.aiRecommendation.findMany({
        where: { projectStageId: projectStage.id },
        select: { id: true, title: true, filePath: true, content: true, isApplied: true },
        orderBy: { createdAt: "asc" },
      });
      const plan = planRecommendations(
        existingRecs,
        recs.map((r) => ({
          ...r,
          title: r.title ?? r.threat ?? "",
          filePath: r.file ?? null,
          content: r.content ?? r.description ?? r.mitigation ?? r.fix ?? "",
        })),
      );

      // Written one-by-one so each row's id is available to build requirement links.
      const createdRecs: {
        id: string;
        requirementIds: string[];
        isApplied: boolean;
        filePath: string | null;
        nistControlId: number | null;
      }[] = [];
      const select = { id: true, requirementIds: true, isApplied: true, filePath: true, nistControlId: true } as const;
      const implementedBefore = new Map<string, Set<string>>();
      for (const step of plan) {
        if (step.action === "keep") {
          touchedIds.push(step.id);
          continue;
        }
        const r = step.rec;
        const data = {
          originMessageId: assistantMessage?.id ?? null,
          category: normalizeCategory(r.category ?? "compliance"),
          severity: normalizeSeverity(r.severity),
          nistControlId: r.nistTask ? nistMap.get(r.nistTask) ?? null : null,
          title: r.title || "Recommendation",
          content: r.content,
          suggestedCode: r.suggestedCode ?? null,
          filePath: r.filePath,
          requirementIds: r.requirementIds ?? [],
          basis: filterBasis((r as { basis?: string[] }).basis),
        };
        let row;
        if (proposalMode && step.action === "update") {
          // What it names no more is not taken back: its links and files stay as they are.
          const { category, severity, nistControlId, title, content, basis, originMessageId } = data;
          await tx.aiRecommendation.update({ where: { id: step.id }, data: { category, severity, nistControlId, title, content, basis, originMessageId } });
          touchedIds.push(step.id);
          continue;
        }
        if (step.action === "update") {
          // The open row takes the new content; its old links are rebuilt from the new requirement ids,
          // and a link that was already implemented keeps that status.
          const implemented = await tx.requirementLink.findMany({
            where: { recommendationId: step.id, status: "implemented" },
            select: { requirementId: true },
          });
          implementedBefore.set(step.id, new Set(implemented.map((l) => l.requirementId)));
          await tx.requirementLink.deleteMany({ where: { recommendationId: step.id } });
          row = await tx.aiRecommendation.update({ where: { id: step.id }, data, select });
        } else {
          row = await tx.aiRecommendation.create({ data: { ...data, projectStageId: projectStage.id }, select });
          added.push(row.id);
        }
        touchedIds.push(row.id);
        createdRecs.push(row);
      }
      recommendationsSaved = plan.length;

      const links = createdRecs.flatMap((rec) =>
        rec.requirementIds
          .map((reqId) => requirementIdByReqId.get(reqId))
          .filter((requirementId): requirementId is string => Boolean(requirementId))
          .map((requirementId) => ({
            requirementId,
            recommendationId: rec.id,
            filePath: rec.filePath,
            stageCode,
            status: rebuiltLinkStatus(rec.isApplied, implementedBefore.get(rec.id), requirementId),
          })),
      );
      if (links.length > 0) {
        await tx.requirementLink.createMany({ data: links });
      }

      // Propagate the recommendation's NIST task onto the requirement so the
      // scanner can later verify the requirement against findings for that task.
      const propagated = new Map<string, number>();
      for (const rec of createdRecs) {
        if (!rec.nistControlId) continue;
        for (const reqId of rec.requirementIds) {
          const requirementId = requirementIdByReqId.get(reqId);
          if (requirementId) propagated.set(requirementId, rec.nistControlId);
        }
      }
      for (const [requirementId, nistControlId] of propagated) {
        await tx.securityRequirement.updateMany({
          where: { id: requirementId, nistControlId: null },
          data: { nistControlId },
        });
      }
    }

    // Same transaction and the spec just written, so the stored copy cannot drift or race.
    // Distinct keys: copies stored before deduplication must not satisfy the ">= 3" rule here.
    const recommendationCount = new Set(
      (
        await tx.aiRecommendation.findMany({
          where: { projectStageId: projectStage.id },
          select: { title: true, filePath: true, content: true },
        })
      ).map((r) => recommendationKey(r)),
    ).size;
    const deliverableCount = stageUsesDeliverables(stageCode) ? await countHandoverDeliverables(project.id, tx) : 0;
    await tx.projectStage.update({
      where: { id: projectStage.id },
      data: { completionPercentage: stageProgress(stageCode, nextSpec, { recommendationCount, deliverableCount }) },
    });

    const created = await tx.aiRecommendation.findMany({
      where: { id: { in: touchedIds } },
      include: { nistControl: true },
      orderBy: { createdAt: "desc" },
    });

    const recommendations: PersistedRecommendation[] = created.map((r) => ({
      id: r.id,
      category: r.category,
      severity: r.severity,
      title: r.title,
      content: r.content,
      suggestedCode: r.suggestedCode,
      filePath: r.filePath,
      isApplied: r.isApplied,
      nistTask: r.nistControl?.taskCode ?? null,
      isoMappings: (r.nistControl?.iso27001Mapping as string[] | null) ?? [],
      requirementIds: r.requirementIds,
    }));

    return {
      securityScore: securityScore ?? null,
      recommendationsSaved,
      snapshotSaved,
      recommendations,
      added,
    };
  });
}
