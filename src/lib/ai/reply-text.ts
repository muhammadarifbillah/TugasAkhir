/** The text of an AI reply around the JSON the app asked for. For the browser as well: the studio uses it. */
import { isEmpty } from "@/lib/chat-display";

/** Keys that nothing but a stage result has; the others, such as "roles", are ordinary words. */
const STAGE_ONLY = [
  "codeArtifacts", "fixedArtifacts", "deletedFiles", "recommendedStack", "securityRequirements", "extraRequirements", "dataClassification", "uiDesign", "uiPlan",
  "threatModel", "databaseSchema", "erdDiagram", "authFlowDiagram", "securityScore", "manualBook", "complianceReport", "releaseChecklist",
];
const STAGE_KEYS = [...STAGE_ONLY, "idea", "roles", "processes", "architecture", "mermaid", "findings", "recommendations"];

/** Where the object or list that starts at `start` ends; -1 when it does not. */
export function objectEnd(text: string, start: number): number {
  const [open, close] = text[start] === "[" ? ["[", "]"] : ["{", "}"];
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === "\\") i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === open) depth++;
    else if (ch === close && --depth === 0) return i;
  }
  return -1;
}

/**
 * Escapes raw control characters (LF/CR/TAB) that models sometimes emit
 * inside JSON string literals, so the response can still be parsed.
 * Returns null when there is no usable `{...}` region or no repair was needed.
 */
export function repairControlCharsInStrings(text: string): string | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let out = "";
  let inString = false;
  let escaped = false;
  for (let i = start; i <= end; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === "\\") {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === "\n") {
        out += "\\n";
      } else if (ch === "\r") {
        out += "\\r";
      } else if (ch === "\t") {
        out += "\\t";
      } else {
        out += ch;
      }
      continue;
    }
    if (ch === '"') inString = true;
    out += ch;
  }
  if (!inString && out !== text.slice(start, end + 1)) return out;
  return null;
}

function isJson(text: string): boolean {
  for (const candidate of [text, repairControlCharsInStrings(text)]) {
    try {
      if (candidate !== null) return JSON.parse(candidate) !== undefined;
    } catch {
      /* continue */
    }
  }
  return false;
}

/** Whether a line can only be part of JSON. */
const isJsonLine = (line: string) =>
  /^\s*(?:[{}[\],]+\s*$|"(?:[^"\\]|\\.)*"\s*(?::|,?\s*$)|(?:-?\d+(?:\.\d+)?|true|false|null)\s*,?\s*$|[{[]\s*["{[\]}]|[}\]]+\s*,\s*[{["]|"[^"\s]*$)/.test(line);

/**
 * Where JSON that starts at `start` ends. When it is broken that is after the last line that can only be JSON: a line before
 * it that looks like text is the broken one. It never goes past the end of its fence or the start of another object.
 */
function jsonEnd(text: string, start: number): number {
  const close = objectEnd(text, start);
  if (close >= 0 && isJson(text.slice(start, close + 1))) return close + 1;
  const border = /\n(?=[ \t]*```|\{)/g;
  border.lastIndex = start;
  const limit = border.exec(text)?.index ?? text.length;
  const lineEnd = (from: number) => {
    const end = text.indexOf("\n", from);
    return end < 0 || end > limit ? limit : end;
  };
  let end = lineEnd(start);
  // On its first line alone a broken object can still show where it closes.
  if (close >= 0 && close < end) end = close + 1;
  for (let from = lineEnd(start) + 1; from < limit; from = lineEnd(from) + 1) {
    if (isJsonLine(text.slice(from, lineEnd(from)))) end = lineEnd(from);
  }
  return end;
}

/** The keys of an object itself, not of what is in it, in order and each with the text of its value; also of an object that was broken off. */
function fieldsOf(json: string): Map<string, string> {
  const fields = new Map<string, string>();
  let depth = 0;
  for (let i = 0; i < json.length; i++) {
    const ch = json[i];
    if (ch === "{" || ch === "[") depth++;
    else if (ch === "}" || ch === "]") depth--;
    if (ch !== '"') continue;
    const start = i + 1;
    for (i = start; i < json.length && json[i] !== '"'; i++) if (json[i] === "\\") i++;
    const value = depth === 1 ? /^\s*:\s*/.exec(json.slice(i + 1, i + 50)) : null;
    if (value) fields.set(json.slice(start, i), json.slice(i + 1 + value[0].length));
  }
  return fields;
}

/** Whether an object is, or tried to be, the plan or stage result that was asked for. Only this calls for a second call. */
function isFormat(json: string): boolean {
  const fields = fieldsOf(json);
  const has = (key: string, value: RegExp) => value.test(fields.get(key) ?? "");
  return (
    (has("type", /^"plan"/) && ["summary", "actions", "warnings", "estimatedSubSteps", "choices", "plan"].some((key) => fields.has(key))) ||
    has("actions", /^\[\s*\{/) ||
    has("choices", /^\{\s*"(?:question|options)"/) ||
    has("stage_result", /^\{/) ||
    (has("plan", /^\{/) && isFormat(fields.get("plan")!)) ||
    STAGE_ONLY.some((key) => fields.has(key))
  );
}

/** Whether an object is one of ours, which the chat hides: the steps and cards of the stage show it. Wider than isFormat, as a result may hold little. */
function isOurs(json: string): boolean {
  const keys = [...fieldsOf(json).keys()];
  return isFormat(json) || keys[0] === "summary" || keys.some((key) => STAGE_KEYS.includes(key));
}

/** Every JSON object that stands by itself in a text, whole or broken off. The limit keeps a text full of open braces from being read over and over. */
function jsonBlocks(text: string): { start: number; end: number; json: string }[] {
  const blocks: { start: number; end: number; json: string }[] = [];
  const opening = /\{\s*"/g;
  let left = 20_000_000;
  for (let match = opening.exec(text); match && left > 0; match = opening.exec(text)) {
    const start = match.index;
    const end = jsonEnd(text, start);
    left -= objectEnd(text, start) < 0 ? text.length - start : end - start;
    blocks.push({ start, end, json: text.slice(start, end) });
    opening.lastIndex = end;
  }
  return blocks;
}

const withoutFence = (after: string) => after.replace(/^\s*```/, "");

/** The JSON a reply starts with, and the text after it; null when it starts with words, also between brackets. */
function leadingJson(text: string): { isValid: boolean; rest: string } | null {
  const start = /^(```(?:json)?\s*)?(?=\{\s*(?:["'}]|\w+\s*:|$)|\[\s*(?:["'{[\]]|$))/i.exec(text);
  if (!start) return null;
  const end = jsonEnd(text, start[0].length);
  return { isValid: isJson(text.slice(start[0].length, end)), rest: (start[1] ? withoutFence(text.slice(end)) : text.slice(end)).trim() };
}

/** Plan mode stores no result, so only its own format is hidden there. The last object of a stored reply went into the project, and is hidden whatever its keys. */
type ReplyKind = "reply" | "plan" | "stored";

/** What a person can read in a reply; empty when it is only JSON of ours. */
export function proseOf(reply: string, kind: ReplyKind = "reply"): string {
  const isHidden = kind === "plan" ? isFormat : isOurs;
  return withoutBlocks(reply, (json, isLast) => (kind === "stored" && isLast) || isHidden(json));
}

/** A text without the JSON objects that are picked, and the fences around them. */
function withoutBlocks(reply: string, picked: (json: string, isLast: boolean) => boolean): string {
  let text = reply;
  const blocks = jsonBlocks(reply);
  for (const [i, { start, end, json }] of [...blocks.entries()].reverse()) {
    if (!picked(json, i === blocks.length - 1)) continue;
    const before = text.slice(0, start);
    const fence = /```(?:json)?\s*$/i.exec(before);
    const after = text.slice(end);
    text = `${(fence ? before.slice(0, fence.index) : before).trimEnd()}\n\n${(fence ? withoutFence(after) : after).trimStart()}`;
  }
  return text.trim();
}

/** Whether an object is a result of which nothing is filled in. */
function isBlankResult(json: string): boolean {
  if (!isJson(json)) return false;
  const value = JSON.parse(repairControlCharsInStrings(json) ?? json) as object;
  return isEmpty(value) && Object.keys(value).every((key) => [...STAGE_KEYS, "summary", "choices", "stage_result"].includes(key));
}

/** An answer without results that hold nothing: the model says with them that it has no suggestions. */
export function withoutBlankResults(reply: string): string {
  const text = withoutBlocks(reply, isBlankResult);
  const before = text.slice(0, /(?:```(?:json)?\s*\{\s*\}\s*```|\{\s*\})$/i.exec(text)?.index);
  // An empty object at the end of a sentence is a part of it.
  return before.slice(before.lastIndexOf("\n") + 1).trim() ? text : before.trimEnd();
}

/** The same for a message of the chat, by what it says of itself. */
export function messageProse({ content, promptMeta }: { content: string; promptMeta?: unknown }): string {
  const { saved, mode } = (promptMeta ?? {}) as { saved?: unknown; mode?: unknown };
  return proseOf(content, saved === true ? "stored" : mode === "plan" ? "plan" : "reply");
}

/** Whether a reply tried to be the JSON it was asked for. Anything else is conversation, also when that starts with an example. */
export function attemptsJson(reply: string): boolean {
  const text = reply.trim();
  if (!text || jsonBlocks(text).some(({ json }) => isFormat(json))) return true;
  const json = leadingJson(text);
  return /^(?:```(?:json)?\s*)?[{[]/i.test(text) && !(json?.isValid && json.rest);
}

/** Whether an answer that may be plain prose tried to hold a result as well. The chat hides that, so it must not go unsaid that it could not be read. */
export function triesResult(reply: string): boolean {
  const text = reply.trim();
  const json = leadingJson(text);
  return jsonBlocks(text).some((block) => isOurs(block.json)) || (json !== null && !(json.isValid && json.rest));
}

/** The first reply and the second one that was asked for because of it: all text of the first one outside its JSON stays. */
export function joinReplies(first: string, second: string, kind: ReplyKind = "reply"): string {
  const text = first.trim();
  const json = leadingJson(text);
  const prose = !json ? proseOf(text, kind) : !json.rest ? "" : proseOf(json.isValid ? text : json.rest, kind);
  return prose ? `${prose}\n\n${second}` : second;
}
