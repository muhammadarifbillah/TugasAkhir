import { z } from "zod";
import { extractJson } from "@/lib/ai/result";
import { PROCESS_RULES, PROCESS_SHAPE, processSchema, type ProcessPlan } from "@/lib/bpmn";

const MAX_PROCESSES = 12;

export interface ProcessesContext {
  name: string;
  description: string | null;
  outputLanguage: string;
  analysisSummary: string | null;
  securityRequirements: string[];
  roles: string[];
  pagesByRole: { role: string; pages: string[] }[];
  /** The database schema of the design. */
  tables?: string[];
}

/** Prompt for business processes only; the BPMN XML is built from the answer, never by the model. */
export function buildProcessesPrompt(ctx: ProcessesContext): string {
  return [
    `You are documenting the business processes of the web project "${ctx.name}".`,
    ctx.description ? `Description: ${ctx.description}` : "",
    ctx.analysisSummary ? `Analysis summary:\n${ctx.analysisSummary}` : "",
    ctx.roles.length > 0 ? `User roles: ${ctx.roles.join(", ")}` : "",
    ctx.pagesByRole.length > 0
      ? `Planned pages per role:\n${ctx.pagesByRole.map((r) => `- ${r.role}: ${r.pages.join(", ")}`).join("\n")}`
      : "",
    ctx.securityRequirements.length > 0
      ? `Security requirements:\n${ctx.securityRequirements.map((s) => `- ${s}`).join("\n")}`
      : "",
    ctx.tables?.length ? `Database schema:\n${ctx.tables.map((s) => `- ${s}`).join("\n")}` : "",
    "",
    "List the end-to-end business processes implied by the context, the most important first, at most 6.",
    `Answer with JSON only: { "processes": [ ${PROCESS_SHAPE} ] }.`,
    PROCESS_RULES,
    `Write names, descriptions and labels in this language: ${ctx.outputLanguage}.`,
    "Never output BPMN XML yourself.",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

/** Keeps only valid processes from the model answer; null when none survive. */
export function parseProcesses(text: string): ProcessPlan[] | null {
  const json = extractJson(text);
  const list = z.object({ processes: z.array(z.unknown()) }).safeParse(json);
  if (!list.success) return null;
  const valid = list.data.processes
    .map((p) => processSchema.safeParse(p))
    .filter((r) => r.success)
    .map((r) => r.data)
    .slice(0, MAX_PROCESSES);
  return valid.length > 0 ? valid : null;
}
