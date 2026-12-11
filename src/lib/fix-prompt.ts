import { validateArtifactPath } from "@/lib/artifact-paths";

export function buildFixPrompt(input: {
  kind: "finding" | "requirement" | "recommendation";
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

const NODE_LOCKFILE = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|npm-shrinkwrap\.json)$/;

/**
 * The project file a fix should change. Dependency scanners report lockfiles the
 * scanner builds itself; the generated project only ships package.json, which is
 * where a version bump belongs.
 */
export function fixTargetFile(
  filePath: string | null,
  artifacts: Record<string, string>,
): string | null {
  if (!filePath || Object.prototype.hasOwnProperty.call(artifacts, filePath)) return filePath;
  const match = NODE_LOCKFILE.exec(filePath);
  if (!match) return filePath;
  const manifest = `${filePath.slice(0, match.index + match[1].length)}package.json`;
  return Object.prototype.hasOwnProperty.call(artifacts, manifest) ? manifest : filePath;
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
