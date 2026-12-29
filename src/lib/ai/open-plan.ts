import { parsePlanResult, parseTurnResult, type PlanResult } from "@/lib/ai/result";
import { onlyAsks } from "@/lib/chat-display";
import { isBriefFirst, record } from "@/lib/stage-one";

/** Whether a build is finished with a summary alone: only in Stage 1, where it is the scope, and only when no brief gives that. */
export const summaryIsResult = (stageCode: string, globalSpec: unknown) => stageCode === "analysis" && !isBriefFirst(record(globalSpec).analysis);

/** Whether the results of a stage or build reply went into the project. Older messages do not say so. */
export function isSaved({ content, promptMeta }: { content: string; promptMeta?: unknown }, summaryCounts = false): boolean {
  const { saved, mode } = record(promptMeta);
  if (typeof saved === "boolean") return saved;
  const result = parseTurnResult(content, mode !== "build" ? "stage" : summaryCounts ? "summaryBuild" : "build");
  return result !== null && !onlyAsks(result);
}

/** The plan that waits for approval, from a chat in order: the newest answer of the AI is that plan, or a build of it that failed. */
export function openPlan(messages: readonly { role: string; content: string; promptMeta?: unknown }[], summaryCounts = false): PlanResult | null {
  for (const message of messages.toReversed()) {
    if (message.role !== "assistant") continue;
    if (record(message.promptMeta).mode !== "build") return parsePlanResult(message.content);
    if (isSaved(message, summaryCounts)) return null;
  }
  return null;
}
