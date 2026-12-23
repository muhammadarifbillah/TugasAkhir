import { NextResponse, after } from "next/server";
import { auth } from "@/auth";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimited } from "@/lib/rate-limit";
import { validateCsrfRequest } from "@/lib/validate-csrf";
import { prisma } from "@/lib/prisma";
import { STAGE_DEFINITIONS } from "@/lib/stages";
import { locales } from "@/lib/i18n";
import { recommendStackForProject } from "@/lib/ai/recommend-stack";
import { runInitialAnalysis } from "@/lib/ai/auto-analysis";
import { createProjectSchema } from "@/lib/api-schemas";
import { parseJsonBody } from "@/lib/http";
import { validateProjectChoices } from "@/lib/project-brief";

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

  // Workstream A: kick off the background stack recommendation so the studio
  // has a languagePlan ready even before the first chat turn. `after()` keeps
  // the work alive past the response (unlike a detached promise).
  after(async () => {
    await recommendStackForProject(project.id);
    await runInitialAnalysis(project.id);
  });

  return NextResponse.json({ project }, { status: 201 });
}
