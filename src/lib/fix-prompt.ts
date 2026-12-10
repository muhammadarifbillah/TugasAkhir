import { validateArtifactPath } from "@/lib/artifact-paths";

export function buildFixPrompt(input: {
  kind: "finding" | "requirement";
  title: string;
  detail: string;
  filePath?: string | null;
  line?: number | null;
  artifacts: Record<string, string>;
}): string {
  const files = Object.keys(input.artifacts).map((f) => `- ${f}`).join("\n");
  return [
    `Fix this ${input.kind} in the generated project.`,
    `Title: ${input.title}`,
    `Details: ${input.detail}`,
    input.filePath ? `Location: ${input.filePath}${input.line ? `:${input.line}` : ""}` : "",
    "Return ONLY JSON: {\"file\": string, \"content\": string, \"explanation\": string}.",
    "Change exactly ONE file. \"content\" must be the complete new file, not a diff.",
    "The file must be one of the existing project files:",
    files,
  ]
    .filter(Boolean)
    .join("\n");
}

export function parseFixPatch(
  text: string,
  artifacts: Record<string, string>,
): { file: string; content: string; explanation: string } | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  const file = typeof v.file === "string" ? v.file.trim() : "";
  const content = typeof v.content === "string" ? v.content : "";
  if (!file || !content) return null;
  if (validateArtifactPath(file) !== null) return null;
  if (!Object.prototype.hasOwnProperty.call(artifacts, file)) return null;
  return { file, content, explanation: typeof v.explanation === "string" ? v.explanation : "" };
}
