export type PanelTab =
  | "score"
  | "findings"
  | "recommendations"
  | "compliance"
  | "traceability";

/**
 * Scan findings and the traceability matrix only exist once there is code to
 * test (stage 4). Stage 5 is handover: documents and recommendations only.
 */
export function panelTabsFor(stageCode: string): PanelTab[] {
  if (stageCode === "testing") {
    return ["score", "findings", "recommendations", "compliance", "traceability"];
  }
  return ["score", "recommendations", "compliance"];
}
