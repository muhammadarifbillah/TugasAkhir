import { briefIsUsed, isBriefFirst } from "./stage-one";

export type AnalysisStepId = "scope" | "stack" | "security" | "data" | "recommendations";
export type CoverageStatus = "brief" | "partial" | "needsAi" | "catalog" | "ai";
export interface AnalysisCoverage {
  scope: CoverageStatus;
  stack: CoverageStatus;
  security: CoverageStatus;
  data: CoverageStatus;
  recommendations: CoverageStatus;
  missing: AnalysisStepId[];
}

type AnalysisRecord = Record<string, unknown> | null | undefined;

function hasBriefItem(items: readonly string[], id: string): boolean {
  return items.includes(id);
}
function hasAiItem(items: readonly string[], id: string): boolean {
  return items.includes(`ai:${id}`);
}

/** Per sub-step coverage of the Stage 1 draft, derived from analysis contents and briefItems. */
export function analysisCoverage(
  globalSpec: unknown,
  recCount: number,
  meta?: { catalog?: number; ai?: number },
): AnalysisCoverage {
  const spec = (globalSpec as Record<string, unknown> | null) ?? {};
  const analysis = ((spec.analysis as AnalysisRecord) ?? {}) as Record<string, unknown>;
  const briefItems = Array.isArray(analysis.briefItems) ? (analysis.briefItems as string[]) : [];
  const legacy = briefItems.length === 0 && !isBriefFirst(analysis);

  const summary = typeof analysis.summary === "string" && analysis.summary.trim().length > 0;
  // A used brief without roles is the user's choice, not a gap.
  const roles = (Array.isArray(analysis.roles) && analysis.roles.length > 0) || (summary && briefIsUsed(analysis));
  const scope: CoverageStatus = summary && roles
    ? legacy || hasAiItem(briefItems, "scope")
      ? "ai"
      : "brief"
    : summary || roles
      ? hasBriefItem(briefItems, "summary") || hasBriefItem(briefItems, "roles") || legacy
        ? "partial"
        : "partial"
      : "needsAi";

  const stackPresent = Boolean(analysis.recommendedStack) || Boolean(spec.languagePlan);
  const stack: CoverageStatus = stackPresent
    ? legacy || hasAiItem(briefItems, "stack")
      ? "ai"
      : "brief"
    : "needsAi";

  const reqs = Array.isArray(analysis.securityRequirements) ? analysis.securityRequirements : [];
  const security: CoverageStatus = reqs.length > 0
    ? legacy || hasAiItem(briefItems, "security")
      ? "ai"
      : "brief"
    : "needsAi";

  const data = Array.isArray(analysis.dataClassification) ? analysis.dataClassification : [];
  const dataStatus: CoverageStatus = data.length > 0
    ? legacy || hasAiItem(briefItems, "data")
      ? "ai"
      : "brief"
    : "needsAi";

  const catalog = meta?.catalog ?? 0;
  const ai = meta?.ai ?? 0;
  const recommendations: CoverageStatus =
    ai > 0 || recCount >= 3
      ? catalog >= 3 && ai === 0
        ? "catalog"
        : "ai"
      : recCount > 0 || catalog > 0
        ? "partial"
        : "needsAi";

  const steps: [AnalysisStepId, CoverageStatus][] = [
    ["scope", scope],
    ["stack", stack],
    ["security", security],
    ["data", dataStatus],
    ["recommendations", recommendations],
  ];
  return {
    scope,
    stack,
    security,
    data: dataStatus,
    recommendations,
    missing: steps.filter(([, s]) => s !== "brief" && s !== "ai" && s !== "catalog").map(([id]) => id),
  };
}

/** Old projects without `reviewed` count as reviewed; only an explicit false of a brief-based Stage 1, the one that can be approved, blocks completion. */
export function analysisReviewRequired(globalSpec: unknown): boolean {
  const spec = (globalSpec as Record<string, unknown> | null) ?? {};
  const analysis = (spec.analysis as Record<string, unknown> | null) ?? {};
  return isBriefFirst(analysis) && analysis.reviewed === false;
}

const STEP_LABEL_KEYS: Record<AnalysisStepId, string> = {
  scope: "scope",
  stack: "stack",
  security: "security",
  data: "data",
  recommendations: "recommendations",
};
export { STEP_LABEL_KEYS };
