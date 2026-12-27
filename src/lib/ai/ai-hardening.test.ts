import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { aiErrorText, aiReasons, apiErrorText } from "@/lib/stage-locked";
import { AI_TURN_TIMEOUT_MS } from "./provider";

const read = (p: string) => readFileSync(p, "utf8");
const calls = (source: string) => source.split(/await generateText\(\{/).slice(1).map((s) => s.slice(0, s.indexOf("});")));

describe("AI calls cannot hang forever", () => {
  it("stage turns share one 300 s timeout", () => {
    expect(AI_TURN_TIMEOUT_MS).toBe(300_000);
  });

  it("every generateText call of the engine has the shared timeout", () => {
    const found = calls(read("src/lib/ai/engine.ts"));
    expect(found.length).toBeGreaterThan(0);
    for (const call of found) expect(call).toMatch(/abortSignal: (AbortSignal\.timeout\(AI_TURN_TIMEOUT_MS\)|turnSignal\((input|opts)\.signal\))/);
  });

  it("a cancellable turn keeps the shared timeout", () => {
    expect(read("src/lib/ai/engine.ts")).toContain(
      "const timeout = AbortSignal.timeout(AI_TURN_TIMEOUT_MS);\n  return signal ? AbortSignal.any([signal, timeout]) : timeout;",
    );
  });

  it("the connection test times out after 20 s without retries, so the timeout reason is reachable", () => {
    const [call] = calls(read("src/app/api/keys/test/route.ts"));
    expect(call).toContain("abortSignal: AbortSignal.timeout(20_000)");
    expect(call).toContain("maxRetries: 0");
  });

  it("a failed turn shows the localized Settings reason, never the server's English sentence (M1)", () => {
    for (const code of ["AI_TIMEOUT", "AI_AUTH", "AI_RATE_LIMITED", "AI_UPSTREAM", "AI_BAD_RESPONSE", "AI_BASE_URL"] as const) {
      const data = { error: code, message: "English server sentence" };
      expect(aiErrorText(data, id.settings.reasons, "x")).toBe(id.settings.reasons[code]);
      expect(aiErrorText(data, en.settings.reasons, "x")).toBe(en.settings.reasons[code]);
    }
    expect(aiErrorText({ error: "AI request failed. Please try again." }, id.settings.reasons, "gagal")).toBe("gagal");
    expect(aiErrorText({ error: "OTHER", message: "m" }, id.settings.reasons, "x")).toBe("x");
    expect(aiErrorText({ error: "toString" }, id.settings.reasons, "x")).toBe("x");
    expect(aiErrorText({}, id.settings.reasons, "fallback")).toBe("fallback");
    // stageFetch already swapped the 409 message for a localized one.
    expect(aiErrorText({ error: "STAGE_BLOCKED", message: "lokal" }, id.settings.reasons, "x")).toBe("lokal");
    expect(read("src/components/studio/studio-workspace.tsx")).toContain(
      "fail(aiErrorText(data, aiReasons(dict), dict.studio.requestFailed))",
    );
  });

  it("local refusals have codes with localized texts (round 1, M1)", () => {
    for (const d of [id, en]) {
      const reasons = aiReasons(d as unknown as Dictionary);
      expect(aiErrorText({ error: "Rate limit exceeded. Slow down.", code: "RATE_LIMITED" }, reasons, "x")).toBe(d.studio.rateLimited);
      expect(aiErrorText({ error: "That prompt looks like…", code: "PROMPT_REJECTED" }, reasons, "x")).toBe(d.studio.promptRejected);
      expect(aiErrorText({ error: "Prompt too long", code: "INVALID_INPUT" }, reasons, "x")).toBe(d.studio.invalidInput);
      expect(aiErrorText({ error: "Unauthorized", code: "SESSION_EXPIRED" }, reasons, "x")).toBe(d.studio.sessionExpired);
      expect(aiErrorText({ error: "AI_AUTH" }, reasons, "x")).toBe(d.settings.reasons.AI_AUTH);
    }
    const routes = [
      "src/app/api/chat/route.ts",
      "src/app/api/chat/plan/route.ts",
      "src/app/api/chat/build/route.ts",
      "src/app/api/projects/[id]/processes/route.ts",
      "src/app/api/projects/[id]/fix/route.ts",
      "src/app/api/projects/[id]/design/plan/route.ts",
      "src/app/api/projects/[id]/design/generate/route.ts",
      "src/app/api/projects/[id]/route.ts",
      "src/app/api/recommendations/[id]/route.ts",
      "src/app/api/stages/complete/route.ts",
    ];
    for (const route of routes) {
      const src = read(route);
      expect(src, route).not.toMatch(/\{ error: "Unauthorized" \}, \{ status: 401 \}/);
      expect(src, route).toContain('code: "SESSION_EXPIRED"');
      expect(src, route).toContain('code: "RATE_LIMITED"');
    }
    for (const route of routes.slice(0, 3)) expect(read(route), route).toContain('code: "PROMPT_REJECTED"');
    expect(read("src/app/api/chat/build/route.ts")).not.toMatch(/\{ error: "[^"]+" \}, \{ status: 400 \}/);
    expect(read("src/lib/http.ts")).toContain('code: "INVALID_INPUT"');
    const studio = read("src/components/studio/studio-workspace.tsx");
    expect(studio).not.toContain("aiErrorText(data, dict.settings.reasons");
    expect(studio).toContain("aiReasons: aiReasons(dict)");
    expect(read("src/components/studio/fix-patch-dialog.tsx")).toContain("aiReasons(dict)");
  });

  it("processes, fix and Design Studio show the localized reasons too", () => {
    const auth = { error: "AI_AUTH", message: "The AI provider rejected the API key. Check it in Settings." };
    expect(apiErrorText(auth, "locked", "fallback", undefined, id.settings.reasons)).toBe(id.settings.reasons.AI_AUTH);
    expect(apiErrorText({ error: "STAGE_LOCKED" }, "locked", "fallback", undefined, id.settings.reasons)).toBe("locked");
    expect(apiErrorText({ message: "m" }, "locked", "fallback", undefined, id.settings.reasons)).toBe("fallback");

    const studio = read("src/components/studio/studio-workspace.tsx");
    expect(studio).not.toContain("dict.settings.reasons.AI_TIMEOUT");
    expect(studio).toContain("aiErrorText(data, aiReasons(dict), dict.studio.requestFailed)"); // processes
    expect(studio).toContain("aiErrorText(data, aiReasons(dict), dict.studio.fixNoPatch)"); // fix a recommendation
    expect(studio).toContain("aiReasons: aiReasons(dict)"); // Design Studio labels
    expect(read("src/components/studio/design-studio-dialog.tsx")).toMatch(
      /apiErrorText\(data, labels\.stageLocked, labels\.error, labels\.stageBlocked, labels\.aiReasons\)/,
    );
  });
});

describe("AI errors are logged without provider-controlled content", () => {
  const files = [
    "src/app/api/chat/route.ts",
    "src/app/api/chat/plan/route.ts",
    "src/app/api/chat/build/route.ts",
    "src/app/api/projects/[id]/design/plan/route.ts",
    "src/app/api/projects/[id]/design/generate/route.ts",
    "src/app/api/projects/[id]/fix/route.ts",
    "src/app/api/projects/[id]/processes/route.ts",
    "src/lib/ai/engine.ts",
    "src/app/api/projects/[id]/analysis/route.ts",
  ];
  for (const path of files) {
    it(`${path} logs AI errors through logAiError only`, () => {
      const source = read(path);
      expect(source).toContain("logAiError(");
      expect(source).not.toMatch(/console\.(error|warn)\([^)]*\berr\b/);
    });
  }
});
