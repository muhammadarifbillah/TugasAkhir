import { sentPrompt } from "@/lib/chat-display";
import { sanitizePrompt } from "@/lib/sanitize";

type PromptStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Prompts this page is still waiting for: going to another stage and back must not offer them again. */
const onTheWay = new Set<string>();

/**
 * Keeps what the user sent to the chat of a stage until an answer arrives, so that a reload or a lost connection does not
 * lose it. It lasts as long as the browser tab.
 */
export function unsentPrompt(projectId: string, stage: string, storage: () => PromptStorage = () => window.sessionStorage) {
  const key = `fuse.unsentPrompt.${projectId}.${stage}`;
  /** Storage may be full or denied, and must never keep the chat from working. */
  const attempt = <T>(run: (at: PromptStorage) => T): T | null => {
    try {
      return run(storage());
    } catch {
      return null;
    }
  };
  return {
    /** `asked` is how many messages of the user the chat had before this one. */
    sending(prompt: string, asked: number) {
      onTheWay.add(key);
      attempt((at) => at.setItem(key, JSON.stringify({ prompt, asked })));
    },
    failed: () => void onTheWay.delete(key),
    clear() {
      onTheWay.delete(key);
      attempt((at) => at.removeItem(key));
    },
    /** The prompt to give back, unless the chat, by the messages of the user in it, has got it after all. */
    load(messages: readonly string[]): string | null {
      if (onTheWay.has(key)) return null;
      const kept = attempt((at) => JSON.parse(at.getItem(key) ?? "null") as { prompt?: unknown; asked?: unknown } | null);
      if (typeof kept?.prompt !== "string") return null;
      const arrived = messages.slice(Number(kept.asked) || 0).map(sentPrompt);
      return arrived.includes(sanitizePrompt(kept.prompt)) ? null : kept.prompt;
    },
  };
}

/** A prompt that comes back to the composer, before what the user typed there meanwhile. */
export function joinPrompts(unsent: string, typed: string): string {
  if (!typed.trim()) return unsent;
  return typed.startsWith(unsent) ? typed : `${unsent}\n\n${typed}`;
}
