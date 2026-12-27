import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { completeErrorText } from "./complete-error";

describe("a stage that cannot be completed", () => {
  it.each([["English", en], ["Indonesian", id]])("says why in %s, never in the server's own words", (_, d) => {
    const dict = d as unknown as Dictionary;
    const text = (data: object | null) => completeErrorText(data, dict, (step) => `<${step}>`);
    const w = d.workspace;
    expect(text({ error: "Unauthorized", code: "SESSION_EXPIRED" })).toBe(d.studio.sessionExpired);
    expect(text({ error: "Too many stage updates. Slow down.", code: "RATE_LIMITED" })).toBe(d.studio.rateLimited);
    expect(text({ error: "Not found", code: "NOT_FOUND" })).toBe(w.completeNotFound);
    expect(text({ error: "Stage is already completed.", code: "ALREADY_COMPLETED" })).toBe(w.nextActionDone);
    expect(text({ error: "Stage requirements are not met.", code: "GAPS", gaps: ["stack", "data"] })).toBe(fmt(w.completeFailedGaps, { gaps: "<stack>, <data>" }));
    // stageFetch has put the sentence for the user in its place.
    expect(text({ error: "STAGE_BLOCKED", stage: "testing", message: "lokal" })).toBe("lokal");
    for (const other of [{ error: "Failed to complete the stage." }, { error: "Invalid or missing CSRF token" }, {}, null]) expect(text(other)).toBe(d.studio.requestFailed);
  });

  it("gets a code from the server for every refusal, and the page shows no other text", () => {
    const route = readFileSync("src/app/api/stages/complete/route.ts", "utf8");
    for (const [, body] of route.matchAll(/NextResponse\.json\((\{ error[^}]*\}), \{ status: (?!500)/g)) expect(body).toContain("code: ");
    expect(readFileSync("src/components/studio/studio-workspace.tsx", "utf8")).toContain('setAreaError("stage", completeErrorText(data, dict, (g) => stepMeta(g).label));');
  });
});

it("a completed stage is read again after going on, so that the back button does not show it as open", () => {
  const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
  const complete = ws.slice(ws.indexOf("async function completeStage()"), ws.indexOf("async function reopenStage()"));
  expect(complete).toMatch(/router\.push\([^;]*;\s*(?:\/\/[^\n]*\s*)?router\.refresh\(\);/);
});
