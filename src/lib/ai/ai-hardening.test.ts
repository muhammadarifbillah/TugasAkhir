import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { aiErrorText, apiErrorText } from "@/lib/stage-locked";
import { AI_TURN_TIMEOUT_MS } from "./provider";

const read = (p: string) => readFileSync(p, "utf8");
const calls = (source: string) => source.split(/await generateText\(\{/).slice(1).map((s) => s.slice(0, s.indexOf("});")));

describe("AI calls cannot hang forever", () => {
  it("stage turns share one 300 s timeout", () => {
    expect(AI_TURN_TIMEOUT_MS).toBe(300_000);
  });

  for (const path of ["src/lib/ai/engine.ts", "src/lib/ai/recommend-stack.ts"]) {
    it(`${path}: every generateText call has the shared timeout`, () => {
      const found = calls(read(path));
      expect(found.length).toBeGreaterThan(0);
      for (const call of found) expect(call).toContain("abortSignal: AbortSignal.timeout(AI_TURN_TIMEOUT_MS)");
    });
  }

  it("the connection test times out after 20 s without retries, so the timeout reason is reachable", () => {
    const [call] = calls(read("src/app/api/keys/test/route.ts"));
    expect(call).toContain("abortSignal: AbortSignal.timeout(20_000)");
    expect(call).toContain("maxRetries: 0");
  });

  it("a timed-out turn shows the localized timeout text, not the server's English sentence", () => {
    const data = { error: "AI_TIMEOUT", message: "The AI provider took too long to respond. Please try again." };
    expect(aiErrorText(data, id.settings.reasons.AI_TIMEOUT, "x")).toBe(id.settings.reasons.AI_TIMEOUT);
    expect(aiErrorText(data, en.settings.reasons.AI_TIMEOUT, "x")).toBe(en.settings.reasons.AI_TIMEOUT);
    expect(aiErrorText({ error: "OTHER", message: "m" }, "t", "x")).toBe("m");
    expect(aiErrorText({}, "t", "fallback")).toBe("fallback");
    expect(read("src/components/studio/studio-workspace.tsx")).toContain(
      "fail(aiErrorText(data, dict.settings.reasons.AI_TIMEOUT, dict.studio.requestFailed))",
    );
  });

  it("processes, fix and Design Studio show the localized timeout text too", () => {
    const timeout = { error: "AI_TIMEOUT", message: "The AI provider took too long to respond. Please try again." };
    expect(apiErrorText(timeout, "locked", "fallback", undefined, id.settings.reasons.AI_TIMEOUT)).toBe(id.settings.reasons.AI_TIMEOUT);
    expect(apiErrorText({ error: "STAGE_LOCKED" }, "locked", "fallback", undefined, "t")).toBe("locked");
    expect(apiErrorText({ message: "m" }, "locked", "fallback", undefined, "t")).toBe("m");

    const studio = read("src/components/studio/studio-workspace.tsx");
    expect(studio).toContain("aiErrorText(data, dict.settings.reasons.AI_TIMEOUT, dict.studio.requestFailed)"); // processes
    expect(studio).toContain("aiErrorText(data, dict.settings.reasons.AI_TIMEOUT, dict.studio.fixNoPatch)"); // fix a recommendation
    expect(studio).toContain("aiTimeout: dict.settings.reasons.AI_TIMEOUT"); // Design Studio labels
    expect(read("src/components/studio/fix-patch-dialog.tsx")).toContain("dict.settings.reasons.AI_TIMEOUT");
    expect(read("src/components/studio/design-studio-dialog.tsx")).toMatch(
      /apiErrorText\(data, labels\.stageLocked, labels\.error, labels\.stageBlocked, labels\.aiTimeout\)/,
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
    "src/lib/ai/recommend-stack.ts",
    "src/lib/ai/auto-analysis.ts",
  ];
  for (const path of files) {
    it(`${path} logs AI errors through logAiError only`, () => {
      const source = read(path);
      expect(source).toContain("logAiError(");
      expect(source).not.toMatch(/console\.(error|warn)\([^)]*\berr\b/);
    });
  }
});
