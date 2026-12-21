import { filterExportFiles, filterSafeArtifacts } from "@/lib/artifact-paths";

export type StageSnapshot = {
  stageCode: string;
  orderIndex: number;
  createdAt: Date;
  codeArtifacts: Record<string, string>;
};

/** One commit per stage (its newest snapshot), ordered by stage; snapshots are AI output so paths are filtered. */
export function stageCommits(snapshots: StageSnapshot[]): { message: string; files: Record<string, string> }[] {
  const latest = new Map<number, StageSnapshot>();
  for (const snap of snapshots) {
    const current = latest.get(snap.orderIndex);
    if (!current || snap.createdAt > current.createdAt) latest.set(snap.orderIndex, snap);
  }

  return [...latest.values()]
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((snap) => ({
      message: `stage/${snap.orderIndex + 1}-${snap.stageCode}: ${snap.stageCode} snapshot`,
      files: filterExportFiles(filterSafeArtifacts(snap.codeArtifacts ?? {}).files).files,
    }))
    .filter((commit) => Object.keys(commit.files).length > 0);
}
