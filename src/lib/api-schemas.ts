import { z } from "zod";
import { MAX_FEATURES } from "./site-features";

export const chatPromptSchema = z.object({
  projectId: z.string().optional(),
  projectStageId: z.string().min(1, "projectStageId is required"),
  // Length and blank checks only: the prompt value itself is sent as typed.
  prompt: z
    .string()
    .min(1, "Prompt is required")
    .max(8000, "Prompt too long")
    .refine((value) => value.trim().length > 0, "Prompt is required"),
});

export const createKeySchema = z.object({
  providerCode: z.string().min(1, "providerCode and apiKey are required"),
  // May be empty for keyless local providers; the route checks it against the catalog.
  apiKey: z.string({ error: "providerCode and apiKey are required" }).max(512, "API key is too long"),
  label: z.string().optional(),
  baseUrl: z.string().max(512).optional(),
});

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Project name is required (max 120 chars)")
    .max(120, "Project name is required (max 120 chars)"),
  description: z.string().optional(),
  template: z.string().optional(),
  scopeRequirements: z.string().optional(),
  uiPreferences: z.string().optional(),
  outputLanguage: z.string().optional(),
  features: z.array(z.string().max(60)).max(MAX_FEATURES).nullish(),
  theme: z.object({ themeId: z.string().max(60), paletteId: z.string().max(60), layoutId: z.string().max(60).optional() }).nullish(),
});

export const updateRecommendationSchema = z
  .object({
    isApplied: z.boolean().optional(),
    title: z.string().trim().min(1).max(200).optional(),
    content: z.string().trim().min(1).max(20_000).optional(),
    suggestedCode: z.string().max(200_000).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "No fields to update" });

export const githubPatSchema = z.object({
  pat: z.string().trim().min(20).max(200),
});

export async function parseJsonBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<{ ok: true; data: z.output<S> } | { ok: false; response: Response }> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return { ok: false, response: Response.json({ error: "Invalid JSON", code: "INVALID_INPUT" }, { status: 400 }) };
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      response: Response.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input", code: "INVALID_INPUT" },
        { status: 400 },
      ),
    };
  }

  return { ok: true, data: parsed.data };
}
