/**
 * Decides the scan outcome for one requirement. A link only counts as applied
 * when its recommendation was actually applied (or the file was written, which
 * marks it "implemented"); otherwise the scan has nothing to verify.
 */
export function scanStatusForLinks(
  links: { status: string; applied: boolean }[],
  hasIssue: boolean,
): string {
  if (links.length === 0) return "recommended";
  const applied = links.filter((l) => l.applied || l.status === "implemented");
  if (applied.length === 0) return "recommended";
  return hasIssue ? "issue" : "verified";
}
