import { artifactsFingerprint } from "@/lib/project-stats";

/** Answer and log line for a failed save after the scan; the log never carries an error message. */
export function scanSaveFailure(err: unknown): {
  status: 404 | 500;
  body: { error: string; code?: string };
  log: string;
} {
  const e = (err ?? {}) as { name?: unknown; code?: unknown; message?: unknown };
  const name = typeof e.name === "string" ? e.name : "?";
  const code = typeof e.code === "string" ? e.code : "-";
  if (e.message === "PROJECT_GONE" || code === "P2025") {
    return { status: 404, body: { error: "Not found" }, log: `name=${name} code=${code}` };
  }
  return {
    status: 500,
    body: { error: "The scan result could not be saved.", code: "SCAN_SAVE_FAILED" },
    log: `name=${name} code=${code}`,
  };
}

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
