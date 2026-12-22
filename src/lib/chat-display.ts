// The studio's build prompt, as sent (client) and as stored by the engine ("[BUILD MODE] " prefix).
const BUILD_PROMPT = /^(?:\[BUILD MODE\] )?Execute the approved plan: /;

/** A user message for the transcript: the internal English build prompt becomes the localized line (`{summary}`). */
export function displayUserText(content: string, buildTemplate: string): string {
  const match = BUILD_PROMPT.exec(content);
  return match ? buildTemplate.replace("{summary}", content.slice(match[0].length)) : content;
}

/** True when an assistant reply is only a JSON object or array, which the cards below already render. */
export function isBareJson(prose: string): boolean {
  return /^[{[][\s\S]*[}\]]$/.test(prose.trim());
}
