// The studio's build prompt, as sent (client) and as stored by the engine ("[BUILD MODE] " prefix).
const BUILD_PROMPT = /^(?:\[BUILD MODE\] )?Execute the approved plan: /;

/** A user message for the transcript: the internal English build prompt becomes the localized line (`{summary}`). */
export function displayUserText(content: string, buildTemplate: string): string {
  const match = BUILD_PROMPT.exec(content);
  if (!match) return content.replace(/^\[BUILD MODE\] /, "");
  const summary = content.slice(match[0].length);
  // A function replacement inserts "$&" and the like literally.
  return buildTemplate.replace("{summary}", () => summary);
}

/** True when an assistant reply is only a JSON object or array, also in a fence, which the cards below already render. */
export function isBareJson(prose: string): boolean {
  return /^(?:```(?:json)?\s*)?[{[][\s\S]*[}\]](?:\s*```)?$/.test(prose.trim());
}

/** A stage result that holds nothing but a question: it built nothing. */
export function onlyAsks(result: object): boolean {
  const given = Object.entries(result).filter(([key, value]) => key !== "summary" && !(Array.isArray(value) && value.length === 0));
  return given.length === 1 && given[0][0] === "choices";
}
