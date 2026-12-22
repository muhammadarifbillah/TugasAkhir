/** True when the user changed the description or requirements away from the site type's preset. */
export function isPresetEdited(
  current: { description: string; requirements: string },
  preset: { description: string; requirements: string },
) {
  return current.description !== preset.description || current.requirements !== preset.requirements;
}
