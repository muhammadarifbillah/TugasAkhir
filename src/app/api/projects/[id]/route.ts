import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/http";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import { OUTPUT_LANGUAGES } from "@/app/api/projects/route";
import { parseNeeds } from "@/lib/project-needs";
import { parseDesignPrefs } from "@/lib/design-prefs";
import { parseUxPrefs } from "@/lib/ux-prefs";
import { parseSecurity } from "@/lib/security-controls";
import { parseIdea } from "@/lib/project-idea";
import { PromptRejectedError } from "@/lib/sanitize";
import { validateProjectChoices } from "@/lib/project-brief";
import { loadStageGuardByCode, StageLockedError, stageWriteError, writeErrorUnderLock } from "@/lib/stage-guard";
import { getDictionary, locales } from "@/lib/i18n";
import { refreshedRequirements, sameText } from "@/lib/brief-view";
import { refreshSeedAnalysis, renamedSummary, seedAnalysis } from "@/lib/analysis-seed";
import { categoryForTemplate } from "@/lib/site-categories";
import { readLanguagePlan, userPlan } from "@/lib/language-plan";
import { prefJson } from "@/lib/pref-json";
import { safeParse } from "@/lib/safe-parse";
import { syncProjectRequirements } from "@/lib/requirements";

const bodySchema = z.object({
  badgePublic: z.boolean().optional(),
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
  analysisReviewed: z.literal(true).optional(),
  outputLanguage: z
    .string()
    .refine((v) => OUTPUT_LANGUAGES.includes(v))
    .optional(),
});

interface RouteProps {
  params: Promise<{ id: string }>;
}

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

export async function PATCH(request: Request, { params }: RouteProps) {
  const csrfError = await validateCsrfRequest(request, "/api/projects/[id]");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(`project:${session.user.id}`, 60)) {
    return NextResponse.json({ error: "Too many requests. Slow down." }, { status: 429 });
  }

  const { id } = await params;
  const parsed = await parseJsonBody(request, bodySchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  if (body.analysisReviewed !== undefined && Object.keys(body).some((k) => k !== "analysisReviewed")) {
    return NextResponse.json({ error: "analysisReviewed must be sent alone" }, { status: 400 });
  }

  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || project.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const briefChanged = BRIEF_FIELDS.some((f) => body[f] !== undefined);
  if (briefChanged || body.analysisReviewed !== undefined) {
    const guard = await loadStageGuardByCode(id, "analysis", session.user.id);
    const guardError = stageWriteError(guard);
    if (guardError) return NextResponse.json(guardError.body, { status: guardError.status });
  }

  const data: Record<string, unknown> = {};
  if (body.badgePublic !== undefined) data.badgePublic = body.badgePublic;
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
      if (!choices.ok) return NextResponse.json({ error: choices.error }, { status: 400 });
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
    if (error instanceof PromptRejectedError) {
      return NextResponse.json({ error: "Prompt rejected", code: "PROMPT_REJECTED" }, { status: 400 });
    }
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  if (features !== undefined) {
    data.features = features;
    const existingNeeds = body.needs !== undefined ? prefs.needs : storedNeeds;
    if (existingNeeds && existingNeeds.laterFeatures.some((f) => !features.includes(f))) {
      return NextResponse.json({ error: "Later features must be selected features." }, { status: 400 });
    }
  }
  if (body.needs !== undefined) {
    const effectiveFeatures = features ?? (Array.isArray(project.features) ? (project.features as string[]) : []);
    if (prefs.needs && prefs.needs.laterFeatures.some((f) => !effectiveFeatures.includes(f))) {
      return NextResponse.json({ error: "Later features must be selected features." }, { status: 400 });
    }
    data.needs = prefJson(prefs.needs);
  }
  if (body.designPrefs !== undefined) data.designPrefs = prefJson(prefs.designPrefs);
  if (body.uxPrefs !== undefined) data.uxPrefs = prefJson(prefs.uxPrefs);
  if (body.security !== undefined) data.security = prefJson(prefs.security);
  if (body.idea !== undefined) data.idea = prefJson(prefs.idea);

  if (body.analysisReviewed === true) {
    try {
      const reviewed = await prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<{ id: string; userId: string }[]>`
          SELECT "id", "userId" FROM "projects" WHERE "id" = ${id} FOR UPDATE
        `;
        if (!locked[0] || locked[0].userId !== session.user.id) return { kind: "notFound" as const };
        const stage = await tx.projectStage.findFirst({
          where: { projectId: id, stage: { code: "analysis" } },
          select: { id: true },
        });
        if (!stage) return { kind: "notFound" as const };
        const refused = await writeErrorUnderLock(stage.id, session.user.id, tx);
        if (refused) return { kind: "stage" as const, refused };
        const fresh = await tx.project.findUniqueOrThrow({ where: { id } });
        const spec = (fresh.globalSpec as Record<string, unknown> | null) ?? {};
        const analysis = (spec.analysis as Record<string, unknown> | null) ?? {};
        await tx.project.update({
          where: { id },
          data: { globalSpec: { ...spec, analysis: { ...analysis, reviewed: true } } as Prisma.InputJsonValue },
        });
        return { kind: "ok" as const };
      });
      if (reviewed.kind === "notFound") return NextResponse.json({ error: "Not found" }, { status: 404 });
      if (reviewed.kind === "stage") return NextResponse.json(reviewed.refused.body, { status: reviewed.refused.status });
      await writeAudit(session.user.id, "UPDATE_PROJECT", { projectId: id, updated: ["analysisReviewed"] }, requestIp(request));
      return NextResponse.json({ ok: true });
    } catch (err) {
      if (err instanceof StageLockedError) return NextResponse.json(err.body, { status: err.status });
      console.error("[api/projects/[id]] review update", err);
      return NextResponse.json({ error: "Failed to update project" }, { status: 500 });
    }
  }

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
    const next = refreshedRequirements(stored, project, edited, await Promise.all(locales.map(getDictionary)));
    if (next !== stored) {
      const checked = bodySchema.shape.scopeRequirements.safeParse(next);
      if (!checked.success) {
        return NextResponse.json({ error: checked.error.issues[0].message, code: "INVALID_INPUT" }, { status: 400 });
      }
      data.scopeRequirements = checked.data;
    }
  }

  // Refresh the Stage 1 brief-derived draft items so the page reflects the edited brief.
  let refresh: Awaited<ReturnType<typeof refreshedAnalysis>> = null;
  if (briefChanged && Object.keys(data).length > 0) {
    refresh = await refreshedAnalysis(id, edited);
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
    const globalSpec = await renamedAnalysis(id, session.user.id, project.name, body.name);
    if (globalSpec) data.globalSpec = globalSpec;
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (refresh?.requirementTexts) await syncProjectRequirements(tx, id, refresh.requirementTexts);
    return tx.project.update({ where: { id }, data });
  });

  await writeAudit(session.user.id, "UPDATE_PROJECT", {
    projectId: id,
    updated: Object.keys(data).filter((k) => k !== "globalSpec"),
  }, requestIp(request));

  return NextResponse.json({
    ok: true,
    project: {
      id: updated.id,
      badgePublic: updated.badgePublic,
      name: updated.name,
      outputLanguage: updated.outputLanguage,
      targets: updated.targets,
    },
  });
}

/** The seeded Stage 1 summary opens with the project's name; a new name changes nothing else. Null when there is nothing to write. */
async function renamedAnalysis(projectId: string, userId: string, from: string, to: string): Promise<Prisma.InputJsonValue | null> {
  // A name may change at any time, a finished stage may not.
  if (stageWriteError(await loadStageGuardByCode(projectId, "analysis", userId))) return null;
  const fresh = await prisma.project.findUnique({ where: { id: projectId } });
  const spec = (fresh?.globalSpec as Record<string, unknown> | null | undefined) ?? {};
  const analysis = (spec.analysis as Record<string, unknown> | null | undefined) ?? {};
  const { briefItems } = analysis;
  if (!Array.isArray(briefItems) || !briefItems.includes("summary") || briefItems.includes("ai:scope")) return null;
  const summary = renamedSummary(analysis.summary, from, to);
  return summary === null ? null : ({ ...spec, analysis: { ...analysis, summary } } as Prisma.InputJsonValue);
}

async function refreshedAnalysis(
  projectId: string,
  project: Parameters<typeof seedAnalysis>[0],
): Promise<{
  globalSpec: Prisma.InputJsonValue;
  requirementTexts: string[] | null;
  stack: Record<string, unknown> | null | undefined;
} | null> {
  const fresh = await prisma.project.findUnique({ where: { id: projectId } });
  if (!fresh) return null;
  const spec = (fresh.globalSpec as Record<string, unknown> | null) ?? {};
  const analysis = (spec.analysis as Record<string, unknown> | null) ?? null;
  if (!analysis) return null;
  try {
    const dict = await getDictionary(project.outputLanguage ?? fresh.outputLanguage ?? "en");
    const seed = seedAnalysis(project, dict);
    const refreshed = refreshSeedAnalysis(analysis, seed);
    if (!refreshed) return null;
    return {
      globalSpec: { ...spec, analysis: refreshed.analysis } as Prisma.InputJsonValue,
      requirementTexts: refreshed.requirementTexts,
      stack: refreshed.stack,
    };
  } catch (err) {
    console.warn("[api/projects/[id]] brief refresh failed", err);
    return {
      globalSpec: { ...spec, analysis: { ...analysis, reviewed: false } } as Prisma.InputJsonValue,
      requirementTexts: null,
      stack: undefined,
    };
  }
}
