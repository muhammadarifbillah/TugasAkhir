import { parsePlanResult, parseStageResult, type PlanResult } from "@/lib/ai/result";
import { onlyAsks } from "@/lib/chat-display";
import { record } from "@/lib/stage-one";

/** The plan that waits for approval, from a chat in order: the newest answer of the AI is that plan, or a build of it that failed. */
export function openPlan(messages: readonly { role: string; content: string; promptMeta?: unknown }[]): PlanResult | null {
  for (const { role, content, promptMeta } of messages.toReversed()) {
    if (role !== "assistant") continue;
    const { mode, notSaved } = record(promptMeta);
    if (mode !== "build") return parsePlanResult(content);
    const result = notSaved ? null : parseStageResult(content);
    if (result && !onlyAsks(result)) return null;
  }
  return null;
}
