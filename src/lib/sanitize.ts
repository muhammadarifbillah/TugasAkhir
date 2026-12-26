/**
 * Redacts common API keys / tokens from text before it is sent to an
 * external AI provider. This implements the prompt-injection / secret-leak
 * guardrail: user prompts and captured context should never leak credentials
 * to third-party models.
 */
const SECRET_PATTERNS: RegExp[] = [
  /sk-proj-[A-Za-z0-9_-]{20,}/g, // OpenAI project keys
  /sk-[A-Za-z0-9_-]{16,}/g, // OpenAI / many providers
  /ghp_[A-Za-z0-9]{30,}/g, // GitHub classic PAT
  /github_pat_[A-Za-z0-9_]{22,}/g, // GitHub fine-grained PAT
  /gho_[A-Za-z0-9]{30,}/g, // GitHub OAuth token
  /AIza[0-9A-Za-z_-]{30,}/g, // Google API keys
  /AKIA[0-9A-Z]{16}/g, // AWS access key id
  /xox[baprs]-[A-Za-z0-9-]{10,}/g, // Slack tokens
  /glpat-[A-Za-z0-9_-]{20,}/g, // GitLab PAT
  /Bearer\s+[A-Za-z0-9._~+/=-]{16,}/g, // Authorization headers
];

export function sanitizePrompt(text: string): string {
  let out = text;
  for (const re of SECRET_PATTERNS) {
    out = out.replace(re, "[REDACTED]");
  }
  return out;
}

/**
 * Names the instruction-override signals found in a prompt. Only signal names
 * are returned, never the matched text, so the caller can reject a prompt
 * without echoing it back.
 */
const INJECTION_PATTERNS: { name: string; re: RegExp }[] = [
  { name: "ignore-instructions", re: /(?:ignore|disregard)\b[\s\S]{0,40}?\b(?:previous|above|prior)\s+instructions/i },
  // Extraction verbs only: "add a system prompt field" is a normal build request.
  { name: "system-prompt", re: /(?:print|reveal|show|output|repeat|dump|leak)\b[\s\S]{0,40}?\bsystem\s+prompt/i },
  { name: "you-are-now", re: /you\s+are\s+now\b/i },
  { name: "reveal-prompt", re: /reveal\b[\s\S]{0,40}?\bprompt/i },
  { name: "jailbreak", re: /jailbreak/i },
  { name: "im-start", re: /<\|im_start\|>/i },
  { name: "role-header", re: /^###\s*(?:system|assistant)/im },
  { name: "developer-mode", re: /developer\s+mode/i },
];

export function scanPromptInjection(text: string): string[] {
  return INJECTION_PATTERNS.filter((pattern) => pattern.re.test(text)).map((pattern) => pattern.name);
}

export class PromptRejectedError extends Error {
  readonly code = "PROMPT_REJECTED";
  constructor() {
    super("Prompt rejected");
    this.name = "PromptRejectedError";
  }
}

/** Redacts secrets, trims, and rejects instruction-override signals in free text stored for prompts. */
export function safeFreeText(text: string): string {
  const clean = sanitizePrompt(text).trim();
  if (scanPromptInjection(clean).length > 0) throw new PromptRejectedError();
  return clean;
}
