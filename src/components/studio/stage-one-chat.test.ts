/** The chat of a Stage 1 with a brief: it answers and suggests, and has no plans. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { messageProse } from "@/lib/ai/reply-text";
import type { Dictionary } from "@/lib/i18n";
import { aiErrorText, aiReasons } from "@/lib/stage-locked";
import { ChatMessage } from "./chat-message";
import { StageOneChatEmpty } from "./stage-one-chat-empty";
import { StudioComposer } from "./studio-composer";

const dicts = [en, id] as unknown as Dictionary[];
const nothing = () => {};
type ComposerProps = Parameters<typeof StudioComposer>[0];
const composer = (dict: Dictionary, props: Partial<ComposerProps> = {}) =>
  renderToStaticMarkup(createElement(StudioComposer, { dict, lang: "id", value: "", onChange: nothing, onSend: nothing, loading: false, mode: "ask", onModeChange: nothing, planActions: null, onOpenBrief: nothing, ...props }));
const message = (dict: Dictionary, promptMeta: object, content = "Baik.", props: Partial<Parameters<typeof ChatMessage>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(ChatMessage, { dict, msg: { role: "assistant", content, promptMeta }, prose: content.startsWith("{") ? "" : content, isLast: true, loading: false, unreadable: false, onAnswer: nothing, onOwn: nothing, onOpenFindings: nothing, ...props }),
  );

describe("its composer", () => {
  it("has no plan or build, open or closed", () => {
    for (const dict of dicts) {
      const w = dict.workspace;
      for (const compact of [false, true]) {
        const html = composer(dict, { compact });
        expect(html).toContain(dict.studio.stageOneChat.placeholder);
        for (const other of ["radio", `>${w.modePlan}<`, `>${w.modeBuild}<`, w.planModeHint, w.buildNeedsPlan]) expect(html, other).not.toContain(other);
        expect(composer(dict, { compact, mode: "plan" })).toContain(w.modePlan);
      }
    }
  });

  it("cannot be used before the brief is, says why to everyone, and keeps what is in it", () => {
    for (const dict of dicts) {
      const { useBriefFirst } = dict.studio.stageOneChat;
      const html = composer(dict, { blocked: "brief", value: "Masih ada" });
      const why = /aria-describedby="([^"]+)"/.exec(html)![1];
      expect(html).toMatch(new RegExp(`id="${why}"[^>]*>${useBriefFirst}`));
      expect(html).toMatch(/<textarea[^>]*readOnly=""[^>]*aria-disabled="true"|<textarea[^>]*aria-disabled="true"[^>]*readOnly=""/);
      expect(html).toContain("Masih ada</textarea>");
      expect(html).toContain(dict.studio.briefSheet.open);
      expect(html).toMatch(new RegExp(`<button[^>]*disabled=""[^>]*>(?:(?!</button>).)*${dict.studio.send}`));
      expect(composer(dict, { blocked: "brief", compact: true })).toContain(useBriefFirst);
    }
    expect(id.studio.stageOneChat.useBriefFirst).toBe("Gunakan brief dulu, lalu tanyakan apa saja tentang isinya.");
    expect(id.studio.stageOneChat.placeholder).toBe("Tanyakan sesuatu atau minta usulan untuk brief ini");
  });

  it("leads to the settings without an AI model", () => {
    const html = composer(dicts[1], { blocked: "model" });
    expect(html).toContain(id.studio.noModel);
    expect(html).toMatch(new RegExp(`href="/id/settings"[^>]*>${id.studio.addApiKey}`));
  });
});

describe("an answer", () => {
  it("with suggestions says how many are in the findings, and leads there", () => {
    const html = message(dicts[1], { saved: true, added: ["a", "b"] });
    expect(html).toContain("2 usulan masuk ke Temuan");
    expect(html).toContain(id.studio.findings.showFindings);
    expect(message(dicts[0], { added: ["a"] })).toContain("1 suggestion added to Findings");
    expect(message(dicts[0], { added: ["a", "b"] })).toContain("2 suggestions added to Findings");
    expect(html).not.toContain(id.studio.findings.changesApproved);
  });

  it("says that applying ends the approval only for a suggested change that is still open", () => {
    const note = id.studio.findings.changesApproved;
    expect(message(dicts[1], { added: ["change", "extra"] }, "Baik.", { endsApproval: ["change"] })).toContain(note);
    expect(message(dicts[1], { added: ["extra"] }, "Baik.", { endsApproval: ["change"] })).not.toContain(note);
    expect(message(dicts[1], { added: ["change"] }, "Baik.", { endsApproval: ["change"], isLast: false })).not.toContain(note);
  });

  it("without new ones says nothing of them", () => {
    for (const meta of [{ saved: true, added: [] }, { saved: false }, {}]) expect(message(dicts[1], meta)).not.toMatch(/Temuan|<button/);
    // Only known suggestions, and no word beside them.
    expect(message(dicts[1], { saved: true, added: [] }, '{"roles":["Kurir"]}')).toContain(id.studio.stageOneChat.nothingNew);
    expect(message(dicts[1], { saved: true, added: ["a"] }, '{"roles":["Kurir"]}')).not.toContain(id.workspace.structuredReplyNote);
    for (const nothing of ["{}", '{"recommendations": []}', '```json\n{\n  "recommendations": []\n}\n```']) {
      const html = message(dicts[1], { saved: false, added: [] }, nothing, { prose: messageProse({ content: nothing }) });
      expect(html, nothing).toContain(id.studio.stageOneChat.nothingNew);
      expect(html, nothing).not.toContain(id.workspace.unreadableReplyNote);
    }
  });
});

describe("the empty chat of a used brief", () => {
  const empty = (dict: Dictionary, onAsk?: (question: string) => void) => renderToStaticMarkup(createElement(StageOneChatEmpty, { dict, title: "Analisis", onAsk }));

  it("says what it is for, with questions to start from", () => {
    for (const dict of dicts) {
      const { empty: text, examples } = dict.studio.stageOneChat;
      const html = empty(dict, nothing);
      expect(html).toContain(text);
      expect(examples).toHaveLength(3);
      for (const question of examples) expect(html).toMatch(new RegExp(`<button[^>]*type="button"[^>]*>${question.replace("?", "\\?")}`));
    }
    expect(id.studio.stageOneChat.examples[0]).toBe("Apa yang masih kurang di brief ini?");
  });

  it("has no questions where none can be sent", () => {
    expect(empty(dicts[0])).not.toContain("<button");
  });
});

it("a refusal of the server has a text in both languages", () => {
  for (const dict of dicts) {
    for (const [code, text] of [["NO_PLAN_IN_STAGE_ONE", dict.studio.stageOneChat.noPlan], ["BRIEF_NOT_USED", dict.studio.findings.errorNotUsed]]) {
      expect(aiErrorText({ error: "English", code }, aiReasons(dict), "x")).toBe(text);
    }
  }
});

vi.mock("next/link", () => ({ default: ({ href, children, className }: { href: string; children?: string; className?: string }) => createElement("a", { className, href }, children) }));
