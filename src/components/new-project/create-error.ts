import type { Dictionary } from "@/lib/i18n";

/** POST /api/projects answers in English without codes; the wizard shows a localized sentence by status. */
export function createProjectErrorText(status: number, dict: Dictionary): string {
  if (status === 429) return dict.studio.rateLimited;
  if (status === 400) return dict.dashboard.createProjectInvalid;
  if (status === 401) return dict.studio.sessionExpired;
  return dict.dashboard.failedCreateProject;
}
