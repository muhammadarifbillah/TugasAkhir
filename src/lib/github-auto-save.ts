import type { GithubSync } from "./github-sync";

/** The connect checkbox under the notice: an explicit off stays off; nothing stored or a yes is ticked. */
export function connectAutoPreset(sync: GithubSync): boolean {
  return sync.auto !== false;
}

/** Switching the visibility picker to public unticks the pre-ticked auto-save box; private leaves the answer alone. */
export function autoSaveAfterVisibility(autoSave: boolean, visibility: "private" | "public"): boolean {
  return visibility === "public" ? false : autoSave;
}
