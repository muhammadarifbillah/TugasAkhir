import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { PageTransition } from "@/components/page-transition";
import { StudioWorkspace } from "@/components/studio/studio-workspace";
import { prisma } from "@/lib/prisma";
import { getDictionary, getWizardHelp, locales, type Locale } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";
import { ownedProjectName } from "@/lib/project-title";
import { STAGE_DEFINITIONS, completionGaps, progressFromGaps, stageIsComplete } from "@/lib/stages";
import { effectiveDesignPlan } from "@/lib/design";
import { processSchema } from "@/lib/bpmn";
import { extractJson, planResultSchema, type PlanResult } from "@/lib/ai/result";
import { getScoreInfo } from "@/lib/project-stats";
import { countHandoverDeliverables } from "@/lib/deliverables";
import { finishedGaps, reopenPendingFrom } from "@/lib/reopen";
import { monstersOf } from "@/lib/gamification";
import { parseGithubSync, syncForRepo } from "@/lib/github-sync";
import { hasUsableModel } from "@/lib/ai/resolve-model";
import { briefFillsGaps, stageOneContent, stageOneFingerprint, waitingBrief } from "@/lib/brief-patch";
import { briefIsUsed, isBriefFirst, record, strings } from "@/lib/stage-one";
import { basisNames } from "@/lib/wizard-detail";
import { analysisCoverage, analysisReviewRequired } from "@/lib/analysis-coverage";
import { readLanguagePlan } from "@/lib/language-plan";
import { readProposal } from "@/lib/analysis-proposal";
import { storedBrief } from "@/lib/brief-edit";

interface StudioPageProps {
  params: Promise<{ lang: string; projectId: string; stage: string }>;
}

export async function generateMetadata({ params }: StudioPageProps): Promise<Metadata> {
  const { lang, projectId, stage } = await params;
  const dict = await getDictionary(lang as Locale);
  const stageName = Object.hasOwn(dict.stages, stage)
    ? (dict.stages as Record<string, { name: string }>)[stage].name
    : undefined;
  return { title: pageTitle(dict.app.name, await ownedProjectName(projectId), stageName) };
}

export default async function StudioPage(props: StudioPageProps) {
  const { lang, projectId, stage } = await props.params;
  const locale = lang as Locale;
  const dict = await getDictionary(locale);
  const session = await auth();
  if (!session?.user?.id) redirect(`/${lang}/login`);

  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project || project.userId !== session.user.id) notFound();

  const stages = await prisma.projectStage.findMany({
    where: { projectId },
    include: { stage: true, recommendations: { include: { nistControl: true } } },
    orderBy: { stage: { orderIndex: "asc" } },
  });

  const stageDef = STAGE_DEFINITIONS.find((s) => s.code === stage);
  if (!stageDef) notFound();

  // Gate: a stage is reachable only when every predecessor is complete by the
  // same rule the checklist uses — status completed AND no unmet sub-steps.
  // A stage whose stored status says "completed" but whose checklist still has
  // gaps must not unlock the next one.
  const globalSpec = (project.globalSpec as Record<string, unknown> | null) ?? {};
  const deliverableCount = await countHandoverDeliverables(projectId);
  const gapsByCode = new Map(
    stages.map((ps) => [
      ps.stage.code,
      completionGaps(ps.stage.code, globalSpec, {
        recommendationCount: ps.recommendations.length,
        deliverableCount,
      }),
    ]),
  );
  const stageComplete = (ps: (typeof stages)[number]) =>
    stageIsComplete(ps.status, gapsByCode.get(ps.stage.code) ?? []);

  const requested = stages.find((ps) => ps.stage.code === stage);
  if (!requested) notFound();

  // Entering a stage that is not finished yet requires every predecessor to be
  // complete by rule. A stage already stored as completed stays viewable, so
  // finished work (and its deliverables) is never locked away.
  const blocking = stages.find(
    (ps) => ps.stage.orderIndex < stageDef.orderIndex && !stageComplete(ps),
  );
  if (blocking && requested.status !== "completed") {
    redirect(`/${lang}/studio/${projectId}/${blocking.stage.code}`);
  }

  const current = requested;
  const chat = await prisma.chat.findFirst({
    where: { projectStageId: current.id },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });

  // Restore the latest plan so navigating away and back (or a reload) keeps the
  // approved plan intact in the Plan card.
  let initialPlan: PlanResult | null = null;
  if (chat) {
    const recentAssistant = chat.messages
      .filter((m) => m.role === "assistant")
      .slice(-5)
      .reverse();
    for (const m of recentAssistant) {
      const parsed = planResultSchema.safeParse(extractJson(m.content));
      if (parsed.success) {
        initialPlan = parsed.data;
        break;
      }
    }
  }

  const codeArtifacts = (globalSpec.codeArtifacts as Record<string, string> | null) ?? null;
  const design = (globalSpec.design as Record<string, unknown> | null) ?? null;
  const analysis = (globalSpec.analysis as Record<string, unknown> | null) ?? null;
  const testing = (globalSpec.testing as Record<string, unknown> | null) ?? null;
  // The plan comes first for the stack: it holds the user's own choice.
  const languagePlan = readLanguagePlan(project.languagePlan);
  const analysisStackInfo = languagePlan?.recommendedStack ?? null;
  const { dataClassification, roles, ...analysisContent } = stageOneContent(project);
  const analysisStage = stages.find((ps) => ps.stage.code === "analysis");
  const analysisRecs = analysisStage?.recommendations ?? [];
  const catalogCount = analysisRecs.filter((r) => r.basis.includes("catalog")).length;
  const coverage = analysisCoverage(project.globalSpec, analysisRecs.length, {
    catalog: catalogCount,
    ai: analysisRecs.length - catalogCount,
  });
  const analysisProposal = readProposal(analysis?.proposal);
  const additions = record(analysis?.additions);
  const briefWaiting = stage === "analysis" && analysis?.briefPending === true ? waitingBrief(project, await Promise.all(locales.map(getDictionary))) : null;
  const briefCanFill = stage === "analysis" && gapsByCode.get("analysis")?.length ? briefFillsGaps(project, await Promise.all(locales.map(getDictionary))) : false;
  const wizardHelp = await getWizardHelp(lang);
  const hasModel = await hasUsableModel(session.user.id).catch(() => false);
  const decidedByUser = languagePlan?.decidedByUser === true;
  const aiStack = (analysis?.recommendedStack as Record<string, unknown> | null) ?? null;
  // On a brief-based project there is no second stack beside the one in force.
  const stackDiffers =
    !isBriefFirst(analysis) &&
    decidedByUser &&
    aiStack !== null &&
    JSON.stringify(aiStack) !== JSON.stringify(analysisStackInfo);

  const [snapshots, findingRows] = await Promise.all([
    prisma.websiteSnapshot.findMany({
      where: { projectStage: { projectId } },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, version: true, diffSummary: true, createdAt: true, codeArtifacts: true },
    }),
    prisma.securityFinding.findMany({ where: { projectId }, select: { severity: true } }),
  ]);

  const scoreInfo = getScoreInfo(project.globalSpec);
  const monsters = monstersOf(scoreInfo.scannedAt ? findingRows : null);

  const stageGaps = gapsByCode.get(stageDef.code) ?? [];

  // The sandboxed mockup frame inherits this page's CSP, so the inline bridge
  // only runs when it carries the same per-request nonce.
  const nonce = (await headers()).get("x-nonce") ?? "";

  return (
    <PageTransition key={`${projectId}-${stage}`}>
      <StudioWorkspace
        lang={lang}
        dict={dict}
        nonce={nonce}
        initialPlan={initialPlan}
        project={{
          id: project.id,
          name: project.name,
          version: project.currentVersion,
          outputLanguage: project.outputLanguage,
          status: project.status,
          badgePublic: project.badgePublic,
          githubRepo: project.githubRepo,
          githubSync: syncForRepo(parseGithubSync(project.githubSync), project.githubRepo),
          targets: project.targets,
          finalizedAt: project.finalizedAt ? project.finalizedAt.toISOString() : null,
          database: (() => {
            const db = project.database as Record<string, unknown> | null;
            // The connection URL (with credentials) is never sent to the client.
            if (!db || typeof db.urlEncrypted !== "string") return null;
            return {
              service: String(db.service ?? ""),
              hostPort: Number(db.hostPort ?? 0),
              status: String(db.status ?? "ready"),
            };
          })(),
        }}
        stage={{
          code: stageDef.code,
          name: stageDef.name,
          description: stageDef.description,
          orderIndex: stageDef.orderIndex,
          nistGroups: stageDef.nistGroups,
          nistTasks: stageDef.nistTasks,
          isoControls: stageDef.isoControls,
          secureParams: stageDef.secureParams,
          steps: stageDef.steps.map((s) => ({
            id: s.id,
            nistTasks: s.nistTasks,
            isoControls: s.isoControls,
          })),
          projectStageId: current.id,
        }}
        completionGaps={stageGaps}
        reopenedFrom={reopenPendingFrom(globalSpec, stageDef.code)}
        // The reopen route's own rule, so the studio offers exactly what the server accepts.
        finishedGaps={
          project.status === "completed"
            ? finishedGaps(
                stages.map((ps) => ({ code: ps.stage.code, orderIndex: ps.stage.orderIndex, recommendationCount: ps.recommendations.length })),
                globalSpec,
                deliverableCount,
              )
            : null
        }
        nextStageCode={
          stages.find((ps) => ps.stage.orderIndex === stageDef.orderIndex + 1)?.stage.code ?? null
        }
        stages={stages.map((ps) => ({
          code: ps.stage.code,
          name: ps.stage.name,
          orderIndex: ps.stage.orderIndex,
          status: ps.status,
          complete: stageComplete(ps),
          progress: progressFromGaps(ps.stage.code, gapsByCode.get(ps.stage.code) ?? []),
          id: ps.stageId,
        }))}
        messages={
          chat?.messages.map((m) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            promptMeta: m.promptMeta,
            createdAt: m.createdAt.toISOString(),
          })) ?? []
        }
        recommendations={current.recommendations.map((r) => ({
          id: r.id,
          category: r.category,
          severity: r.severity,
          title: r.title,
          content: r.content,
          suggestedCode: r.suggestedCode,
          filePath: r.filePath,
          isApplied: r.isApplied,
          basis: r.basis,
          basisNames: isBriefFirst(analysis) ? basisNames(dict, project.template, r.basis) : undefined,
          nistControl: r.nistControl
            ? {
                taskCode: r.nistControl.taskCode,
                iso27001Mapping: r.nistControl.iso27001Mapping as string[],
              }
            : null,
        }))}
        codeArtifacts={codeArtifacts}
        scoreInfo={scoreInfo}
        initialFindingsCount={findingRows.length}
        monsters={monsters}
        designDiagrams={(design?.mermaid as string[] | undefined) ?? []}
        designProcesses={processSchema.array().safeParse(design?.processes).data ?? []}
        designArchitecture={(design?.architecture as string[] | undefined) ?? []}
        designThreatModel={(design?.threatModel as Record<string, unknown>[] | undefined) ?? []}
        designUiDesign={(design?.uiDesign as string[] | undefined) ?? []}
        designScreens={design?.designScreens ?? []}
        designPlan={effectiveDesignPlan(globalSpec)}
        analysisDataClassification={dataClassification}
        analysisStack={
          analysis || analysisStackInfo
            ? {
                ...analysisContent,
                // A project from before the brief shows what it always did.
                roles: isBriefFirst(analysis) ? roles : undefined,
                decidedByUser,
                aiStack: stackDiffers ? aiStack : null,
              }
            : null
        }
        briefUsed={briefIsUsed(analysis)}
        briefWaiting={briefWaiting}
        briefCanFill={briefCanFill}
        analysisCoverage={coverage}
        analysisProposal={analysisProposal}
        analysisAdditions={{ requirements: strings(additions.requirements), data: strings(additions.data) }}
        analysisCheckedAt={typeof analysis?.checkedAt === "string" ? analysis.checkedAt : null}
        analysisFingerprint={stageOneFingerprint(project)}
        analysisReviewed={!analysisReviewRequired(globalSpec)}
        briefFirst={typeof analysis?.source === "string"}
        hasModel={hasModel}
        wizardHelp={wizardHelp}
        brief={storedBrief(project)}
        designDatabaseSchema={(design?.databaseSchema as string[] | undefined) ?? []}
        designErdDiagram={(design?.erdDiagram as string | undefined) ?? ""}
        designAuthFlowDiagram={(design?.authFlowDiagram as string | undefined) ?? ""}
        testingFindings={(testing?.findings as Record<string, unknown>[] | undefined) ?? []}
        testingFixedArtifacts={(testing?.fixedArtifacts as Record<string, string> | null) ?? null}
        handoverManualBook={(globalSpec.handover as Record<string, unknown> | null)?.manualBook as string ?? ""}
        handoverComplianceReport={(globalSpec.handover as Record<string, unknown> | null)?.complianceReport as string ?? ""}
        handoverReleaseChecklist={Array.isArray((globalSpec.handover as Record<string, unknown> | null)?.releaseChecklist) ? ((globalSpec.handover as Record<string, unknown>).releaseChecklist as string[]) : []}
        snapshots={snapshots.map((s) => ({
          id: s.id,
          version: s.version,
          diffSummary: s.diffSummary,
          createdAt: s.createdAt.toISOString(),
          fileCount: Object.keys((s.codeArtifacts as Record<string, string>) ?? {}).length,
        }))}
      />
    </PageTransition>
  );
}
