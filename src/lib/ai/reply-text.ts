/** The text of an AI reply around the JSON the app asked for. Free of dependencies: the studio uses it as well. */

/** A key that only a stage result, a plan or a question has. An example in an explanation has none of them. */
const KEY =
  /"(?:stage_result|plan|summary|actions|choices|estimatedSubSteps|codeArtifacts|fixedArtifacts|deletedFiles|recommendations|recommendedStack|securityRequirements|extraRequirements|dataClassification|uiDesign|uiPlan|processes|architecture|threatModel|databaseSchema|erdDiagram|authFlowDiagram|mermaid|findings|securityScore|manualBook|complianceReport|releaseChecklist)"\s*:/;

/** Where the object that starts at `start` ends; -1 when it does not. */
export function objectEnd(text: string, start: number): number {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === "\\") i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return i;
  }
  return -1;
}

/** The first JSON object with a key of the format, to the end of the text when it was cut off. */
function resultJson(text: string): { start: number; end: number } | null {
  const opening = /\{\s*"/g;
  for (let match = opening.exec(text); match; match = opening.exec(text)) {
    const end = objectEnd(text, match.index);
    const after = end < 0 ? text.length : end + 1;
    if (KEY.test(text.slice(match.index, after))) return { start: match.index, end: after };
    if (end < 0) return null;
    opening.lastIndex = after;
  }
  return null;
}

/** What a person can read in a reply; empty when it is only JSON. */
export function proseOf(reply: string): string {
  let text = reply;
  for (let json = resultJson(text); json; json = resultJson(text)) {
    const before = text.slice(0, json.start);
    const fence = /```(?:json)?\s*$/i.exec(before);
    const after = text.slice(json.end);
    text = `${(fence ? before.slice(0, fence.index) : before).trimEnd()}\n\n${(fence ? after.replace(/^\s*```/, "") : after).trimStart()}`;
  }
  return text.trim();
}

/** Whether a reply tried to be the JSON it was asked for. Anything else is conversation. */
export function attemptsJson(reply: string): boolean {
  const text = reply.trim();
  return !text || /^(?:```(?:json)?\s*)?[{[]/i.test(text) || resultJson(text) !== null;
}

/** The first reply and the second one that was asked for because of it: what a person can read in the first one stays. */
export function joinReplies(first: string, second: string): string {
  const isJson = /^(?:```(?:json)?\s*)?[{[]\s*(?:["'{[\]}]|\w+\s*:|$)/i.test(first.trim());
  const prose = isJson ? "" : proseOf(first);
  return prose ? `${prose}\n\n${second}` : second;
}
