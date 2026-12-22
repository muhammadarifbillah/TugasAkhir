/** What picking a site type does to the typed text: leave it, swap in the preset, or ask first. */
export function templateChangeAction(
  prev: string | null,
  next: string,
  current: { description: string; requirements: string },
  prevPreset: { description: string; requirements: string } | null,
): "keep" | "apply" | "ask" {
  if (next === prev) return "keep";
  return prevPreset && isPresetEdited(current, prevPreset) ? "ask" : "apply";
}

/** The pending replace question, only while the selected card is the agreed type that raised it. */
export function replaceQuestion(ask: string | null, picked: string | null, template: string | null): string | null {
  return ask && picked === template && ask === template ? ask : null;
}

/** True when the user changed the description or requirements away from the site type's preset. */
export function isPresetEdited(
  current: { description: string; requirements: string },
  preset: { description: string; requirements: string },
) {
  return current.description !== preset.description || current.requirements !== preset.requirements;
}
