/** What the studio says about the findings of the AI audit, which are about security and about accessibility and UX. */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { parseStageResult } from "@/lib/ai/result";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { getStepResultContent, type StepResultContext } from "./step-results";

const reply = JSON.stringify({
  findings: [
    { severity: "high", title: "SQL injection", file: "src/api.ts", description: "d", fix: "f", requirementIds: [] },
    { category: "ux", severity: "medium", title: "No FAQ", file: "", description: "d", fix: "f", requirementIds: [] },
  ],
});
const both = parseStageResult(reply)!.findings as Record<string, unknown>[];

describe.each([["en", en], ["id", id]] as const)("the audit findings in %s", (_, dictionary) => {
  const dict = dictionary as unknown as Dictionary;
  const w = dict.workspace;
  const show = (stepId: string, testingFindings: Record<string, unknown>[], testingFixedArtifacts: Record<string, string> | null = null) => {
    const { overview, visual } = getStepResultContent(stepId, { dict, stageCode: "testing", label: "L", testingFindings, testingFixedArtifacts, score: 80 } as unknown as StepResultContext);
    return renderToStaticMarkup(overview) + renderToStaticMarkup(visual);
  };
  const html = (text: string) => text.replaceAll("&", "&amp;").replaceAll("'", "&#x27;");
  const note = fmt(w.uxFindingsNote, { count: 1 });

  it("reads a finding about something that is in no file", () => {
    expect(both).toHaveLength(2);
    expect(both[1]).toMatchObject({ category: "ux", file: "" });
    expect(show("owasp", both)).toContain("No FAQ");
  });

  it("counts and marks those about accessibility and UX", () => {
    const text = show("owasp", both);
    expect(text).toContain(fmt(w.findingsCount, { count: 2 }));
    expect(text).toContain(note);
    expect(text.split(html(w.uxFinding))).toHaveLength(2);
    const security = show("owasp", both.slice(0, 1));
    expect(security).not.toContain(html(w.uxFinding));
    expect(security).not.toContain(fmt(w.uxFindingsNote, { count: 0 }));
  });

  it("shows a severe one like any other finding, whatever its mark", () => {
    const severe = [{ ...both[1], severity: "high" }];
    for (const step of ["owasp", "score"]) {
      const text = show(step, severe);
      expect(text).not.toContain(html(w.uxFinding));
      expect(text).not.toContain(note);
    }
  });

  it("says how to clear a finding that holds the stage, at the finding and at the gap, and only then", () => {
    const hints = (stepId: string, findings: Record<string, unknown>[], fixed: Record<string, string> | null = null) => show(stepId, findings, fixed).split(html(w.findingHolds)).length - 1;
    const missing = { severity: "high", title: "No access check", file: "" };
    const named = { severity: "critical", title: "SQL injection", file: "src/api.ts" };
    const fix = { "src/api.ts": "fixed" };
    // Once for each finding that holds the stage.
    expect(hints("owasp", [missing, named, both[1]])).toBe(2);
    expect(hints("owasp", [missing, named], fix)).toBe(1);
    for (const fixed of [null, fix]) expect(hints("remediation", [missing], fixed)).toBeGreaterThan(0);
    // Fixed, of low severity, or stored earlier without a file.
    for (const findings of [[], [named], [both[1]], [{ severity: "high", title: "Old" }]]) {
      for (const step of ["owasp", "remediation"]) expect(hints(step, findings, fix)).toBe(0);
    }
    expect(show("remediation", [], null)).toContain(w.noResult);
  });

  it("says on the score card which findings do not count, and not that the score comes from them", () => {
    expect(show("score", both)).toContain(note);
    expect(show("score", both.slice(0, 1))).not.toContain(fmt(w.uxFindingsNote, { count: 0 }));
    expect(w.scoreBasis).not.toMatch(/^(Based on|Berdasarkan)/);
  });

  it("calls none of them security or OWASP findings as a whole", () => {
    for (const text of [w.owaspTitle, w.findingsCount, w.scoreBasis]) expect(text).not.toMatch(/OWASP|security|keamanan/i);
  });
});
