import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { displayUserText, isBareJson, onlyAsks } from "./chat-display";
import { reopenMarker, reopenPendingFrom } from "./reopen";

describe("L7: the transcript shows a readable build line", () => {
  it("the stored and the optimistic build prompt read as the localized line", () => {
    for (const content of ["[BUILD MODE] Execute the approved plan: Add a menu page", "Execute the approved plan: Add a menu page"]) {
      expect(displayUserText(content, id.workspace.buildPromptShown)).toBe("Jalankan rencana yang disetujui: Add a menu page");
      expect(displayUserText(content, en.workspace.buildPromptShown)).toBe("Run the approved plan: Add a menu page");
    }
    expect(displayUserText("Tambahkan halaman menu", id.workspace.buildPromptShown)).toBe("Tambahkan halaman menu");
    // A plan without a summary; the prompt is trimmed before it is sent.
    for (const content of ["Execute the approved plan:", "[BUILD MODE] Execute the approved plan: "]) {
      expect(displayUserText(content, id.workspace.buildPromptShown)).toBe("Jalankan rencana yang disetujui");
      expect(displayUserText(content, en.workspace.buildPromptShown)).toBe("Run the approved plan");
    }
    // An answer to a question the build asked.
    expect(displayUserText("[BUILD MODE] Email", id.workspace.buildPromptShown)).toBe("Email");
    // A summary with replacement patterns is inserted literally.
    expect(displayUserText("Execute the approved plan: harga $& dan $1", en.workspace.buildPromptShown)).toBe(
      "Run the approved plan: harga $& dan $1",
    );
  });

  it("the prompt sent to the model stays as it is", () => {
    const studio = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
    expect(studio).toContain("void sendPrompt(`Execute the approved plan: ${activePlan.summary}`, \"build\");");
    expect(readFileSync("src/lib/ai/engine.ts", "utf8")).toContain("content: `[BUILD MODE] ${userPrompt}`,");
  });

  it("a bare JSON reply is recognised, so the raw object is not shown above the plan", () => {
    expect(isBareJson('{"summary":"x","actions":[]}')).toBe(true);
    expect(isBareJson('```json\n{"summary":"x","actions":[]}\n```')).toBe(true);
    expect(isBareJson("Here is the plan")).toBe(false);
    expect(isBareJson("```ts\nconst a = {}\n```")).toBe(false);
    const question = { question: "Q?", options: [] };
    expect(onlyAsks({ choices: question })).toBe(true);
    expect(onlyAsks({ summary: "s", choices: question, recommendations: [] })).toBe(true);
    expect(onlyAsks({ choices: question, codeArtifacts: {}, recommendedStack: null, uiPlan: { roles: [] }, manualBook: " " })).toBe(true);
    for (const result of [{}, { summary: "s" }, { choices: question, codeArtifacts: { "a.ts": "1" } }, { choices: question, securityScore: 0 }]) expect(onlyAsks(result)).toBe(false);
    const studio = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
    expect(studio).toContain("isBareJson(prose)");
    expect(studio).not.toContain("!(showChoices && proseIsJson) && <Markdown");
    expect(id.workspace.structuredReplyNote).toBeTruthy();
    expect(en.workspace.structuredReplyNote).toBeTruthy();
  });
});

describe("L1: pending stages say which earlier stage was reopened", () => {
  it("returns the reopened stage for a pending stage only", () => {
    const spec = reopenMarker({}, "design", ["development", "testing", "handover"], "2026-12-22T00:00:00.000Z");
    expect(reopenPendingFrom(spec, "testing")).toBe("design");
    expect(reopenPendingFrom(spec, "design")).toBeNull();
    expect(reopenPendingFrom({}, "testing")).toBeNull();
  });

  it("the studio shows one localized notice on that stage", () => {
    expect(id.workspace.reopenPendingNotice).toContain("{stage}");
    expect(en.workspace.reopenPendingNotice).toContain("{stage}");
    expect(id.workspace.reopenPendingNotice).toMatch(/Tahap/);
    const studio = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
    expect(studio).toContain("fmt(w.reopenPendingNotice, { stage: stageName(props.reopenedFrom) })");
    expect(readFileSync("src/app/[lang]/studio/[projectId]/[stage]/page.tsx", "utf8")).toContain(
      "reopenedFrom={reopenPendingFrom(globalSpec, stageDef.code)}",
    );
  });
});

describe("L2: a thinking turn can be cancelled", () => {
  it("the studio aborts the request and hands the prompt back", () => {
    const studio = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
    expect(studio).toContain("signal: controller.signal");
    expect(studio).toContain("onClick={() => turnAbort.current?.abort()}");
    expect(studio).toContain("aria-label={w.cancelTurnLabel}");
    expect(id.workspace.cancelTurnLabel).toContain(id.workspace.cancelTurn);
    expect(en.workspace.cancelTurnLabel).toContain(en.workspace.cancelTurn);
    expect(id.workspace.cancelTurnLabel).not.toBe(id.workspace.cancelTurn);
    expect(studio).toMatch(/if \(controller\.signal\.aborted\) \{\s*setMessages\(\(m\) => m\.filter\(\(x\) => x\.id !== userMsg\.id\)\);\s*cancelled\(\{ prompt,/);
    // Only once the server has said that it did not store it.
    expect(studio).toContain("if (!arrived) setInput(turn.handBack);");
    expect(id.workspace.cancelTurn).toBe("Batalkan");
    expect(en.workspace.cancelTurn).toBe("Cancel");
  });

  it("the routes pass request.signal to the model call together with the timeout", () => {
    for (const route of ["src/app/api/chat/route.ts", "src/app/api/chat/plan/route.ts", "src/app/api/chat/build/route.ts"]) {
      expect(readFileSync(route, "utf8")).toContain("signal: request.signal,");
    }
    const engine = readFileSync("src/lib/ai/engine.ts", "utf8");
    expect(engine).toContain("AbortSignal.any([signal, timeout])");
    // A reply that can be used is saved (a paid build is kept, usage recorded): the only abort check after generation is for two that cannot.
    expect(engine.match(/throwIfAborted/g)).toHaveLength(1);
    expect(engine).toMatch(/if \(opts\.read\(text\)\) return text;[^;]*throwIfAborted\(\);\s*return null;/);
  });
});
