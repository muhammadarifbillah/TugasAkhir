/** Browser tab title: the page's own parts first, the product name last. */
export function pageTitle(appName: string, ...parts: (string | null | undefined)[]): string {
  return [...parts.filter(Boolean), appName].join(" · ");
}

/** A project's name for its owner only; anyone else gets no name in the tab title. */
export function ownedName(project: { name: string; userId: string } | null, userId: string | undefined): string | null {
  return project && userId && project.userId === userId ? project.name : null;
}
