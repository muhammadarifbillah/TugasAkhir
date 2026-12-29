import { proseOf } from "@/lib/ai/reply-text";
import { sanitizePrompt } from "@/lib/sanitize";
import { record } from "@/lib/stage-one";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

const MAX_HISTORY = 24_000;
/** So that one long reply leaves room for what was said before it. */
const MAX_MESSAGE = 12_000;
/** Below this a shortened message says too little. */
const MIN_ROOM = 500;

/** The beginning and the end of a text that is too long, with a mark for what is between them. */
function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const kept = max - 60;
  const head = Math.ceil((kept * 2) / 3);
  return `${text.slice(0, head)}\n[… ${text.length - kept} characters left out …]\n${text.slice(head - kept)}`.toWellFormed();
}

/** What a turn sends: the last messages without the JSON in them, as far back as they fit, and then the prompt. */
export function chatMessages(newestFirst: readonly { role: string; content: string; promptMeta?: unknown }[], prompt: string): ChatTurn[] {
  const history: ChatTurn[] = [];
  let room = MAX_HISTORY;
  for (const { role, content, promptMeta } of newestFirst) {
    if (role !== "user" && role !== "assistant") continue;
    const clean = sanitizePrompt(content);
    const text = proseOf(clean, record(promptMeta).saved === true) || clean;
    if (!text.trim()) continue;
    if (text.length > room && room < MIN_ROOM) break;
    const kept = shorten(text, Math.min(room, MAX_MESSAGE));
    room -= kept.length;
    history.unshift({ role, content: kept });
  }

  // Some endpoints refuse a chat that does not go from user to assistant and back.
  const messages: ChatTurn[] = [];
  for (const turn of [...history, { role: "user" as const, content: prompt }]) {
    const last = messages.at(-1);
    if (last?.role === turn.role) last.content = `${last.content}\n\n${turn.content}`;
    else if (last || turn.role === "user") messages.push({ ...turn });
  }
  return messages;
}
