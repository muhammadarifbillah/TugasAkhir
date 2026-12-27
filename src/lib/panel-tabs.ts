export type PanelTab =
  | "score"
  | "findings"
  | "recommendations"
  | "compliance"
  | "traceability";

/**
 * Scan findings and the traceability matrix only exist once there is code to
 * test (stage 4). Stage 5 is handover: documents and recommendations only.
 * With `inFindings` the recommendations are shown beside the brief already, under another name.
 */
export function panelTabsFor(stageCode: string, inFindings = false): PanelTab[] {
  if (inFindings) return ["score", "compliance"];
  if (stageCode === "testing") {
    return ["score", "findings", "recommendations", "compliance", "traceability"];
  }
  return ["score", "recommendations", "compliance"];
}
