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
      for (const call of found) expect(call).toMatch(/abortSignal: (AbortSignal\.timeout\(AI_TURN_TIMEOUT_MS\)|turnSignal\((input|opts)\.signal\))/);
    });
  }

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
      "fail(aiErrorText(data, dict.settings.reasons, dict.studio.requestFailed))",
    );
  });

  it("processes, fix and Design Studio show the localized reasons too", () => {
    const auth = { error: "AI_AUTH", message: "The AI provider rejected the API key. Check it in Settings." };
    expect(apiErrorText(auth, "locked", "fallback", undefined, id.settings.reasons)).toBe(id.settings.reasons.AI_AUTH);
    expect(apiErrorText({ error: "STAGE_LOCKED" }, "locked", "fallback", undefined, id.settings.reasons)).toBe("locked");
    expect(apiErrorText({ message: "m" }, "locked", "fallback", undefined, id.settings.reasons)).toBe("fallback");

    const studio = read("src/components/studio/studio-workspace.tsx");
    expect(studio).not.toContain("dict.settings.reasons.AI_TIMEOUT");
    expect(studio).toContain("aiErrorText(data, dict.settings.reasons, dict.studio.requestFailed)"); // processes
    expect(studio).toContain("aiErrorText(data, dict.settings.reasons, dict.studio.fixNoPatch)"); // fix a recommendation
    expect(studio).toContain("aiReasons: dict.settings.reasons"); // Design Studio labels
    expect(read("src/components/studio/fix-patch-dialog.tsx")).toContain("dict.settings.reasons,");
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
