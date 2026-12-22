import { approvedDesignReference } from "@/lib/ai/design-reference";
import { projectContext } from "@/lib/ai/context";
import { getStageDefinition } from "@/lib/stages";
import { sanitizePrompt } from "@/lib/sanitize";
import { reopenNote } from "@/lib/reopen";
import { projectBrief, securityChecksBrief } from "@/lib/project-brief";
import en from "@/dictionaries/en.json";
import type { Prisma } from "@/generated/prisma/client";

export function composeSystemPrompt(opts: {
  stageCode: string;
  projectName: string;
  projectDescription: string | null;
  scopeRequirements: string | null;
  uiPreferences: string | null;
  template: string | null;
  features: unknown;
  theme: unknown;
  outputLanguage: string;
  globalSpec: Prisma.JsonValue | null;
  latestCode: string | null;
}): string {
  const def = getStageDefinition(opts.stageCode);
  const brief = projectBrief(opts, en);
  const context = opts.globalSpec
    ? sanitizePrompt(JSON.stringify(projectContext(opts.globalSpec), null, 2).slice(0, 20000))
    : "None yet.";

  const approvedDesign =
    opts.stageCode === "development" ? approvedDesignReference(opts.globalSpec) : null;
  const visualStage = opts.stageCode === "design" || opts.stageCode === "development";
  const uiPreferences = [
    opts.uiPreferences ?? "Not specified",
    visualStage ? brief : "",
    approvedDesign ?? "",
  ].filter(Boolean).join("\n\n");
  const scopeRequirements = [
    opts.scopeRequirements ?? "Not specified",
    opts.stageCode === "analysis" ? brief : "",
  ].filter(Boolean).join("\n\n");

  const prompt = def.systemPromptTemplate
    .replaceAll("{{PROJECT_NAME}}", sanitizePrompt(opts.projectName))
    .replaceAll("{{PROJECT_DESCRIPTION}}", sanitizePrompt(opts.projectDescription ?? "Not specified"))
    .replaceAll("{{OUTPUT_LANGUAGE}}", sanitizePrompt(opts.outputLanguage || "en"))
    .replaceAll("{{UI_PREFERENCES}}", sanitizePrompt(uiPreferences))
    .replaceAll("{{PROJECT_CONTEXT}}", context)
    .replaceAll(
      "{{LATEST_CODE}}",
      sanitizePrompt(opts.latestCode ?? "No code generated yet."),
    )
    .replaceAll(
      "{{SCOPE_REQUIREMENTS}}",
      sanitizePrompt(scopeRequirements),
    )
    .replaceAll(
      "{{TEMPLATE}}",
      opts.template ? sanitizePrompt(opts.template) : "custom",
    );

  // The Testing template has no brief placeholder, so the picker's promised checks are appended for the audit.
  const checks = opts.stageCode === "testing" ? securityChecksBrief(opts, en) : "";
  const audited = checks
    ? `${prompt}\n\n=== FEATURE SECURITY CHECKS ===\nAudit the code against every check below and report a finding for each one the code does not meet.\n${checks}`
    : prompt;

  // Clarifying questions are opt-in and structured so the UI can render them as
  // choices instead of burying them in prose.
  const full = `${audited}

=== CLARIFICATION ===
Ask a question ONLY when a missing answer would materially change the deliverable.
When you do, put ONE question in the stage_result JSON with this exact shape:
"choices": {
  "question": "short question",
  "options": [
    { "label": "option shown to the user", "value": "answer sent back", "description": "one-line trade-off", "recommended": true },
    { "label": "alternative", "value": "alternative answer" }
  ]
}
Rules: 2-4 options, exactly one with "recommended": true, and the recommended
option must be the one you would choose. Never ask more than one question per
turn. If a reasonable assumption is enough, clearly state it and omit "choices".`;

  const note = reopenNote(opts.globalSpec, opts.stageCode);
  return note ? `${full}\n\n${note}` : full;
}
