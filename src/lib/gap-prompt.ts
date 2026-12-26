import en from "@/dictionaries/en.json";
import type { Dictionary } from "@/lib/i18n";
import type { StageResult } from "@/lib/ai/result";
import type { AnalysisCoverage, AnalysisStepId } from "./analysis-coverage";
import { designBrief, parseDesignPrefs } from "./design-prefs";
import { ideaBrief, parseIdea } from "./project-idea";
import { needsBrief, parseNeeds } from "./project-needs";
import { parseSecurity, securityBrief, securityProfile } from "./security-controls";
import { uxBrief, parseUxPrefs } from "./ux-prefs";
import { projectBrief } from "./project-brief";
import { safeParse } from "./safe-parse";

export const PROPOSAL_STEPS = ["scope", "stack", "security", "data"] as const;
export type ProposalStep = (typeof PROPOSAL_STEPS)[number];
export type ProposalKind = "fill" | "add" | "conflict";

export interface ProposalItem {
  id: string;
  step: ProposalStep;
  kind: ProposalKind;
  value: unknown;
  /** Existing user value shown next to a conflict. */
  previous?: unknown;
}

export interface AnalysisProposal {
  id: string;
  createdAt: string;
  items: ProposalItem[];
}

export interface BriefProject {
  name: string;
  description: string | null;
  scopeRequirements: string | null;
  uiPreferences: string | null;
  template: string | null;
  features: unknown;
  theme: unknown;
  targets?: unknown;
  outputLanguage?: string;
  needs?: unknown;
  designPrefs?: unknown;
  uxPrefs?: unknown;
  security?: unknown;
  idea?: unknown;
}

export function briefContext(
  project: BriefProject,
  dictEn: Dictionary = en as unknown as Dictionary,
): string {
  const features = Array.isArray(project.features) ? (project.features as string[]) : [];
  const needs = safeParse(() => parseNeeds(project.needs ?? null));
  const design = safeParse(() => parseDesignPrefs(project.designPrefs ?? null));
  const ux = safeParse(() => parseUxPrefs(project.uxPrefs ?? null));
  const security = safeParse(() => parseSecurity(project.security ?? null));
  const idea = safeParse(() => parseIdea(project.idea ?? null));
  const theme = project.theme as { themeId?: string; paletteId?: string } | null;
  const profile = securityProfile({
    template: project.template,
    features,
    ...(needs ? { roles: needs.roles, integrations: needs.integrations } : {}),
    ...(security ? { security: { level: security.level, auth: security.auth, data: security.data, regulations: security.regulations } } : {}),
  });
  return [
    projectBrief({ template: project.template, features: project.features, theme: project.theme, targets: project.targets }, dictEn),
    needsBrief(needs, dictEn),
    designBrief(design, dictEn, theme),
    uxBrief(ux, dictEn),
    securityBrief(security, profile, dictEn, { template: project.template, features }),
    ideaBrief(idea, dictEn),
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Prompt for the user-triggered "fill the gaps with AI" call. Never overwrites the brief. */
export function gapPrompt(
  project: BriefProject,
  coverage: AnalysisCoverage,
  step?: AnalysisStepId,
  dictEn: Dictionary = en as unknown as Dictionary,
): string {
  const features = Array.isArray(project.features) ? (project.features as string[]) : [];
  const needs = safeParse(() => parseNeeds(project.needs ?? null));
  const security = safeParse(() => parseSecurity(project.security ?? null));
  const profile = securityProfile({
    template: project.template,
    features,
    ...(needs ? { roles: needs.roles, integrations: needs.integrations } : {}),
    ...(security ? { security: { level: security.level, auth: security.auth, data: security.data, regulations: security.regulations } } : {}),
  });
  const brief = briefContext(project, dictEn);
  const targetSteps: AnalysisStepId[] = step ? [step] : coverage.missing.length > 0 ? coverage.missing : [];
  const decisions = [
    project.description ? `Description: ${project.description}` : "",
    project.scopeRequirements ? `Scope requirements: ${project.scopeRequirements}` : "",
    brief,
  ]
    .filter(Boolean)
    .join("\n");

  const priorities = profile.controls
    .filter(
      (c) =>
        security &&
        (c.status === "required" || c.status === "recommended") &&
        !security.controls.includes(c.id),
    )
    .map((c) => `${c.id} (${c.status}${security?.waived.includes(c.id) ? ", risk accepted" : ""})`);

  const lines = [
    `Complete the missing Stage 1 (Analysis & Requirements) parts for "${project.name}".`,
    "",
    "ALREADY DECIDED BY THE USER — do not change, do not repeat:",
    decisions,
    "",
    `COMPLETE ONLY THESE: ${targetSteps.length > 0 ? targetSteps.join(", ") : "recommendations"}.`,
    "Return each new part separately so the user can accept or ignore it.",
  ];
  if (targetSteps.includes("security") || targetSteps.length === 0) {
    lines.push(
      "For security needs, return only ADDITIONAL requirements in \"extraRequirements\" (not the full list again).",
    );
    if (priorities.length > 0) {
      lines.push(
        `Priorities: inactive or risk-accepted controls that should be discussed (explain the risk, map nistTask to the control): ${priorities.join(", ")}. Also cover feature-specific threats not covered by any active control. Do not repeat active controls.`,
      );
    }
  }
  if (targetSteps.includes("recommendations") || targetSteps.length === 0) {
    lines.push(
      "Provide AT LEAST 3 specific recommendations for this user's idea, including AT LEAST 1 innovation idea whose title starts with \"[innovation] \". Do not repeat active security controls; focus on inactive/waived controls above and feature-specific threats.",
    );
  }
  lines.push(
    "End with the structured \"stage_result\" JSON block (summary, recommendedStack, securityRequirements, extraRequirements, dataClassification, roles, recommendations).",
  );
  return lines.join("\n");
}

function norm(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function normStack(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const r = value as Record<string, unknown>;
  const keys = ["language", "languages", "framework", "database", "hosting"];
  return keys
    .map((k) => {
      const v = r[k];
      return Array.isArray(v) ? `${k}:${v.join(",")}` : typeof v === "string" ? `${k}:${v}` : "";
    })
    .filter(Boolean)
    .join("|")
    .toLowerCase();
}

/** Turns a Stage 1 AI result into selectable proposal items without touching the brief. */
export function classifyProposal(
  briefItems: readonly string[],
  analysis: Record<string, unknown>,
  result: StageResult,
): ProposalItem[] {
  const items: ProposalItem[] = [];
  const add = (step: ProposalStep, kind: ProposalKind, value: unknown, previous?: unknown) => {
    items.push({
      id: `p_${step}_${items.length}`,
      step,
      kind,
      value,
      ...(previous !== undefined ? { previous } : {}),
    });
  };
  const hasBrief = (id: string) => briefItems.includes(id);
  const existingSummary = typeof analysis.summary === "string" ? analysis.summary.trim() : "";
  const existingRoles = Array.isArray(analysis.roles) ? (analysis.roles as string[]) : [];
  const existingSecurity = Array.isArray(analysis.securityRequirements)
    ? (analysis.securityRequirements as string[])
    : [];
  const existingData = Array.isArray(analysis.dataClassification)
    ? (analysis.dataClassification as string[])
    : [];

  if (typeof result.summary === "string" && result.summary.trim()) {
    const next = result.summary.trim();
    if (norm(next) !== norm(existingSummary)) {
      if (existingSummary) {
        add("scope", hasBrief("summary") ? "conflict" : "add", next, existingSummary);
      } else {
        add("scope", "fill", next);
      }
    }
  }
  if (Array.isArray(result.roles) && result.roles.length > 0) {
    const known = new Set(existingRoles.map(norm));
    const fresh = result.roles.map((r) => r.trim()).filter((r) => r && !known.has(norm(r)));
    if (fresh.length > 0) {
      add("scope", existingRoles.length === 0 && !hasBrief("roles") ? "fill" : "add", fresh);
    }
  }
  if (result.recommendedStack) {
    const existingStack = analysis.recommendedStack;
    if (normStack(result.recommendedStack) !== normStack(existingStack)) {
      const hasUserStack = hasBrief("stack") || Boolean(existingStack);
      add("stack", hasUserStack ? "conflict" : "fill", result.recommendedStack, existingStack ?? undefined);
    }
  }
  const extra = Array.isArray(result.extraRequirements) ? result.extraRequirements : [];
  const securityCandidates = [...extra, ...(result.securityRequirements ?? [])]
    .map((s) => s.trim())
    .filter(Boolean);
  const knownSecurity = new Set(existingSecurity.map(norm));
  const freshSecurity = [...new Set(securityCandidates.filter((s) => !knownSecurity.has(norm(s))))];
  if (freshSecurity.length > 0) {
    const kind: ProposalKind = hasBrief("security") || existingSecurity.length > 0 ? "add" : "fill";
    add("security", kind, freshSecurity);
  }
  if (Array.isArray(result.dataClassification) && result.dataClassification.length > 0) {
    const knownData = new Set(existingData.map(norm));
    const freshData = result.dataClassification
      .map((s) => s.trim())
      .filter((s) => s && !knownData.has(norm(s)));
    if (freshData.length > 0) {
      add("data", hasBrief("data") || existingData.length > 0 ? "add" : "fill", freshData);
    }
  }
  return items;
}
