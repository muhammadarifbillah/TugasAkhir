/**
 * Stable display id for a security requirement by position, e.g. 0 → "REQ-SEC-001".
 * Kept dependency-free so it can be unit-tested and reused anywhere.
 */
export function requirementIdFor(index: number): string {
  return `REQ-SEC-${String(index + 1).padStart(3, "0")}`;
}

/**
 * Requirement ids beyond the end of a shorter list, e.g. when the model returns
 * 3 requirements after an earlier turn returned 5. Only ids in the stable
 * `REQ-SEC-NNN` shape are considered, so hand-written ids are left alone.
 */
export function surplusRequirementIds(existing: string[], count: number): string[] {
  return existing.filter((reqId) => {
    const match = /^REQ-SEC-(\d+)$/.exec(reqId);
    return match ? Number(match[1]) > count : false;
  });
}
