import { artifactsFingerprint } from "@/lib/project-stats";

export interface ScanOutcome {
  score: number;
  scannedAt: string;
  toolsRun: unknown;
  toolsSkipped: unknown;
  counts: Record<string, number>;
  findingCount: number;
  durationMs: number;
}

/**
 * The project spec after a scan, built on the spec read under the row lock when the scan ends:
 * only testing.scan and testing.scanScore change. The fingerprint is that of the code that was
 * really scanned, so code saved while the scan ran shows as stale.
 */
export function withScanResult(
  freshSpec: unknown,
  scannedArtifacts: Record<string, string>,
  outcome: ScanOutcome,
): Record<string, unknown> {
  const spec = (freshSpec as Record<string, unknown> | null) ?? {};
  const testing = (spec.testing as Record<string, unknown> | null) ?? {};
  return {
    ...spec,
    testing: {
      ...testing,
      scanScore: outcome.score,
      scan: {
        scannedAt: outcome.scannedAt,
        toolsRun: outcome.toolsRun,
        toolsSkipped: outcome.toolsSkipped,
        counts: outcome.counts,
        findingCount: outcome.findingCount,
        durationMs: outcome.durationMs,
        codeFingerprint: artifactsFingerprint(scannedArtifacts),
      },
    },
  };
}
