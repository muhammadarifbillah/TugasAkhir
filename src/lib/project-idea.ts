import { z } from "zod";
import type { Dictionary } from "@/lib/i18n";
import { safeFreeText } from "./sanitize";

export const IDEA_FIELDS = ["problem", "audience", "value", "successMetric", "mvp"] as const;
export type IdeaField = (typeof IDEA_FIELDS)[number];
export type ProjectIdea = Partial<Record<IdeaField, string>>;

const ideaSchema = z
  .object({
    problem: z.string().max(500).optional(),
    audience: z.string().max(500).optional(),
    value: z.string().max(500).optional(),
    successMetric: z.string().max(500).optional(),
    mvp: z.string().max(500).optional(),
  })
  .strict();

export function parseIdea(raw: unknown): ProjectIdea | null {
  if (raw === null || raw === undefined) return null;
  const parsed = ideaSchema.parse(raw);
  const out: ProjectIdea = {};
  for (const field of IDEA_FIELDS) {
    const value = parsed[field];
    if (value === undefined) continue;
    const clean = safeFreeText(value);
    if (clean) out[field] = clean;
  }
  return Object.keys(out).length > 0 ? out : null;
}

export function ideaBrief(idea: ProjectIdea | null | undefined, dictEn: Dictionary): string {
  if (!idea) return "";
  const labels = (dictEn.wizard as unknown as { idea: Record<string, { label?: string }> }).idea;
  const lines = IDEA_FIELDS.filter((f) => idea[f]).map((f) => `- ${labels[f]?.label ?? f}: ${idea[f]}`);
  return lines.length ? `Idea canvas:\n${lines.join("\n")}` : "";
}

export function ideaComplete(idea: ProjectIdea | null | undefined): boolean {
  return Boolean(idea?.problem && idea?.audience);
}
