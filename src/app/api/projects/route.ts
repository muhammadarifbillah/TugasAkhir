import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import { STAGE_DEFINITIONS } from "@/lib/stages";
import { getDictionary, locales } from "@/lib/i18n";
import { persistStageResult } from "@/lib/ai/result";
import { seedAnalysis } from "@/lib/analysis-seed";
import type { Prisma } from "@/generated/prisma/client";
import { createProjectSchema } from "@/lib/api-schemas";
import { parseJsonBody } from "@/lib/http";
import { DEFAULT_TARGETS } from "@/lib/platform";
import { validateProjectChoices } from "@/lib/project-brief";
import { categoryForTemplate } from "@/lib/site-categories";
import { parseNeeds } from "@/lib/project-needs";
import { parseDesignPrefs } from "@/lib/design-prefs";
import { parseUxPrefs } from "@/lib/ux-prefs";
import { parseSecurity } from "@/lib/security-controls";
import { parseIdea } from "@/lib/project-idea";
import { PromptRejectedError } from "@/lib/sanitize";

const ALLOWED_TEMPLATES = new Set(["custom", "e-commerce", "saas", "rest-api", "lms", "marketplace", "clinic", "company", "news", "portfolio", "blog", "restaurant", "hotel", "event", "nonprofit", "community", "jobs", "school", "docs"]);

/** Languages a generated website / its documentation may be written in. */
export const OUTPUT_LANGUAGES = [...locales] as readonly string[];

export async function POST(request: Request) {
  // CSRF validation
  const csrfError = await validateCsrfRequest(request, "/api/projects");
  if (csrfError) return csrfError;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (rateLimited(`project:${session.user.id}`, 10)) {
    return NextResponse.json({ error: "Too many project creations. Slow down." }, { status: 429 });
  }

  const parsed = await parseJsonBody(request, createProjectSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  const name = body.name;
  if (body.template && !ALLOWED_TEMPLATES.has(body.template)) {
    return NextResponse.json({ error: "Invalid template." }, { status: 400 });
  }

  const choices = validateProjectChoices(body.template ?? "custom", body.features, body.theme);
  if (!choices.ok) return NextResponse.json({ error: choices.error }, { status: 400 });

  const category = categoryForTemplate(body.template ?? "custom")?.id ?? null;
  const selectedFeatures = choices.features ?? [];
  let needs, designPrefs, uxPrefs, security, idea;
  try {
    needs = parseNeeds(body.needs);
    designPrefs = parseDesignPrefs(body.designPrefs);
    uxPrefs = parseUxPrefs(body.uxPrefs);
    idea = parseIdea(body.idea);
    security = parseSecurity(body.security, {
      category,
      features: selectedFeatures,
      ...(needs ? { roles: needs.roles, integrations: needs.integrations } : {}),
    });
  } catch (error) {
    if (error instanceof PromptRejectedError) {
      return NextResponse.json({ error: "Prompt rejected", code: "PROMPT_REJECTED" }, { status: 400 });
    }
    return NextResponse.json({ error: "Invalid project preferences." }, { status: 400 });
  }
  if (needs && needs.laterFeatures.some((f) => !selectedFeatures.includes(f))) {
    return NextResponse.json({ error: "Later features must be selected features." }, { status: 400 });
  }
  const targets = body.targets ?? [...DEFAULT_TARGETS];
  const customStack = needs?.stack.mode === "custom" ? needs.stack : null;
  const customStackPlan = customStack
    ? {
        recommendedStack: {
          ...(customStack.language ? { language: customStack.language } : {}),
          ...(customStack.framework ? { framework: customStack.framework } : {}),
          ...(customStack.database ? { database: customStack.database } : {}),
          ...(customStack.hosting ? { hosting: customStack.hosting } : {}),
        },
        securityRequirements: [],
        decidedByUser: true,
      }
    : null;

  const stages = await prisma.stage.findMany({
    where: { code: { in: STAGE_DEFINITIONS.map((s) => s.code) } },
    select: { id: true, code: true, orderIndex: true },
  });
  if (stages.length !== STAGE_DEFINITIONS.length) {
    return NextResponse.json(
      { error: "Stage master data not seeded. Run `npm run db:seed`." },
      { status: 500 },
    );
  }

  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        userId: session.user.id,
        name,
        description: body.description?.slice(0, 2000) ?? null,
        template: body.template ?? "custom",
        scopeRequirements: body.scopeRequirements?.slice(0, 10000) ?? null,
        uiPreferences: body.uiPreferences?.slice(0, 10000) ?? null,
        features: choices.features ?? undefined,
        theme: choices.theme ?? undefined,
        targets,
        needs: (needs ?? undefined) as Prisma.InputJsonValue | undefined,
        designPrefs: (designPrefs ?? undefined) as Prisma.InputJsonValue | undefined,
        uxPrefs: (uxPrefs ?? undefined) as Prisma.InputJsonValue | undefined,
        security: (security ?? undefined) as Prisma.InputJsonValue | undefined,
        idea: (idea ?? undefined) as Prisma.InputJsonValue | undefined,
        ...(customStackPlan ? { languagePlan: customStackPlan } : {}),
        outputLanguage:
          body.outputLanguage && OUTPUT_LANGUAGES.includes(body.outputLanguage)
            ? body.outputLanguage
            : "en",
        status: "in_progress",
        currentStageIndex: 0,
        globalSpec: {},
        projectStages: {
          create: stages.map((s) => ({
            stageId: s.id,
            status: "not_started",
          })),
        },
      },
      include: { projectStages: true },
    });
    return created;
  });

  await writeAudit(session.user.id, "CREATE_PROJECT", { projectId: project.id }, requestIp(request));

  // No background AI: Stage 1 is seeded from the brief without a model.
  try {
    const outputLanguage = project.outputLanguage;
    const dict = await getDictionary(outputLanguage);
    const seed = seedAnalysis(project, dict);
    const analysisStageId = stages.find((s) => s.code === "analysis")!.id;
    const projectStage = project.projectStages.find((ps) => ps.stageId === analysisStageId);
    if (projectStage) {
      await persistStageResult({
        projectStageId: projectStage.id,
        userId: session.user.id,
        result: seed.result,
      });
      const fresh = await prisma.project.findUnique({ where: { id: project.id }, select: { globalSpec: true } });
      const spec = (fresh?.globalSpec as Record<string, unknown> | null) ?? {};
      const analysis = (spec.analysis as Record<string, unknown> | null) ?? {};
      await prisma.project.update({
        where: { id: project.id },
        data: {
          globalSpec: {
            ...spec,
            analysis: { ...analysis, source: "brief", reviewed: false, briefItems: seed.briefItems },
          } as Prisma.InputJsonValue,
        },
      });
    }
  } catch (error) {
    console.warn("[projects] Stage 1 seed failed; project still created.", error);
  }

  return NextResponse.json({ project }, { status: 201 });
}
