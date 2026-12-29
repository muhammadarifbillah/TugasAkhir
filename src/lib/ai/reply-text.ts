/** The text of an AI reply around the JSON the app asked for. Free of dependencies: the studio uses it as well. */

/** What only a plan, a question or a stage result has. A word they share with other JSON, such as "plan" or "summary", is not enough. */
const FORMAT = new RegExp(
  [
    String.raw`"type"\s*:\s*"plan"`,
    String.raw`"actions"\s*:\s*\[`,
    String.raw`"choices"\s*:\s*\{\s*"(?:question|options)"`,
    String.raw`"(?:stage_result|estimatedSubSteps|codeArtifacts|fixedArtifacts|deletedFiles|recommendedStack|securityRequirements|extraRequirements|dataClassification|uiDesign|uiPlan|threatModel|databaseSchema|erdDiagram|authFlowDiagram|securityScore|manualBook|complianceReport|releaseChecklist)"\s*:`,
    String.raw`"recommendations"\s*:\s*\[\s*\{`,
  ].join("|"),
);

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

/** Where JSON that starts at `start` stops being JSON: when it was broken off, before the last paragraphs that hold none. */
function jsonEnd(text: string, start: number): number {
  const end = objectEnd(text, start);
  if (end >= 0) return end + 1;
  const words = /\n[ \t]*\n[^{}[\]"]+$/.exec(text.slice(start));
  return words ? start + words.index : text.length;
}

/** The first JSON object that has the format, to the end of the text when it was cut off. */
function resultJson(text: string): { start: number; end: number } | null {
  const opening = /\{\s*"/g;
  for (let match = opening.exec(text); match; match = opening.exec(text)) {
    const end = jsonEnd(text, match.index);
    if (FORMAT.test(text.slice(match.index, end))) return { start: match.index, end };
    opening.lastIndex = end;
  }
  return null;
}

const withoutFence = (after: string) => after.replace(/^\s*```/, "");

/** The JSON a reply starts with, and the text after it; null when it starts with words, also between brackets. */
function leadingJson(text: string): { isValid: boolean; rest: string } | null {
  const start = /^(```(?:json)?\s*)?(?=\{\s*(?:["'}]|\w+\s*:|$)|\[\s*(?:["'{[\]]|$))/i.exec(text);
  if (!start) return null;
  const end = jsonEnd(text, start[0].length);
  let isValid = true;
  try {
    JSON.parse(text.slice(start[0].length, end));
  } catch {
    isValid = false;
  }
  return { isValid, rest: (start[1] ? withoutFence(text.slice(end)) : text.slice(end)).trim() };
}

/** What a person can read in a reply; empty when it is only JSON of the format. */
export function proseOf(reply: string): string {
  let text = reply;
  for (let json = resultJson(text); json; json = resultJson(text)) {
    const before = text.slice(0, json.start);
    const fence = /```(?:json)?\s*$/i.exec(before);
    const after = text.slice(json.end);
    text = `${(fence ? before.slice(0, fence.index) : before).trimEnd()}\n\n${(fence ? withoutFence(after) : after).trimStart()}`;
  }
  return text.trim();
}

/** Whether a reply tried to be the JSON it was asked for. Anything else is conversation, also when that starts with an example. */
export function attemptsJson(reply: string): boolean {
  const text = reply.trim();
  if (!text || resultJson(text)) return true;
  const json = leadingJson(text);
  return /^(?:```(?:json)?\s*)?[{[]/i.test(text) && !(json?.isValid && json.rest);
}

/** The first reply and the second one that was asked for because of it: all text of the first one outside its JSON stays. */
export function joinReplies(first: string, second: string): string {
  const text = first.trim();
  const json = leadingJson(text);
  const prose = !json ? proseOf(text) : !json.rest ? "" : proseOf(json.isValid ? text : json.rest);
  return prose ? `${prose}\n\n${second}` : second;
}
