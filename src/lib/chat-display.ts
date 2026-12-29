// The studio's build prompt, as sent (client) and as stored by the engine ("[BUILD MODE] " prefix).
const BUILD_PROMPT = /^(?:\[BUILD MODE\] )?Execute the approved plan:\s*/;

/** A user message as it was sent, without the mark the engine stores before a build prompt. */
export const sentPrompt = (content: string) => content.replace(/^\[BUILD MODE\] /, "");

/** A user message for the transcript: the internal English build prompt becomes the localized line (`{summary}`). */
export function displayUserText(content: string, buildTemplate: string): string {
  const match = BUILD_PROMPT.exec(content);
  if (!match) return sentPrompt(content);
  const summary = content.slice(match[0].length);
  if (!summary) return buildTemplate.replace(/:?\s*\{summary\}/, "");
  // A function replacement inserts "$&" and the like literally.
  return buildTemplate.replace("{summary}", () => summary);
}

/** How checkPrompt begins. */
export const CHECK_PROMPT = 'Check the Stage 1 (Analysis & Requirements) brief of "';

/** A chat in order, without the checks of Stage 1 stored in it: the app wrote those, and their results are in the findings. */
export function withoutChecks<T extends { role: string; content: string }>(messages: readonly T[]): T[] {
  const isCheck = (message?: T) => message?.role === "user" && message.content.startsWith(CHECK_PROMPT);
  return messages.filter((message, i) => !isCheck(message) && !(message.role === "assistant" && isCheck(messages[i - 1])));
}

/** True when an assistant reply is only a JSON object or array, also in a fence, which the cards below already render. */
export function isBareJson(prose: string): boolean {
  return /^(?:```(?:json)?\s*)?[{[][\s\S]*[}\]](?:\s*```)?$/.test(prose.trim());
}

/** Whether a value says nothing: null, a blank text, or a list or object of only such values. */
export const isEmpty = (value: unknown): boolean =>
  value == null || (typeof value === "string" ? !value.trim() : typeof value === "object" && Object.values(value).every(isEmpty));

/** A stage result that holds nothing but a question, whatever empty fields stand beside it: it built nothing. */
export function onlyAsks(result: object): boolean {
  const given = Object.entries(result).filter(([key, value]) => key !== "summary" && key !== "type" && !isEmpty(value));
  return given.length === 1 && given[0][0] === "choices";
}
