"use client";

import { m } from "motion/react";
import { Bot, ScanSearch, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/ui/markdown";
import { ChatChoices, messageChoices } from "@/components/studio/chat-choices";
import type { DesignChoice } from "@/lib/ai/result";
import { displayUserText, isBareJson } from "@/lib/chat-display";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { record, strings } from "@/lib/stage-one";
import { cn } from "@/lib/utils";

interface Message {
  role: string;
  content: string;
  promptMeta?: unknown;
  choices?: DesignChoice | null;
}

/** The suggestions an answer in Stage 1 put in the findings; null when its message does not say. */
function addedBy(msg: Pick<Message, "promptMeta"> | undefined): string[] | null {
  const { added } = record(msg?.promptMeta);
  return Array.isArray(added) ? strings(added) : null;
}

/** "2 suggestions added to Findings"; "" when there are none. */
export function addedText(dict: Dictionary, msg: Pick<Message, "promptMeta"> | undefined): string {
  const { added, addedOne } = dict.studio.stageOneChat;
  const n = addedBy(msg)?.length ?? 0;
  return n === 0 ? "" : n === 1 ? addedOne : fmt(added, { n });
}

/** One message of the chat, with what an answer asks or has suggested. */
export function ChatMessage({
  dict,
  msg,
  prose: read,
  isLast,
  loading,
  unreadable,
  endsApproval = [],
  onAnswer,
  onOwn,
  onOpenFindings,
}: {
  dict: Dictionary;
  msg: Message;
  /** What a person can read in an answer. */
  prose: string;
  isLast: boolean;
  loading: boolean;
  /** The newest answer held data that could not be read. */
  unreadable: boolean;
  /** The open suggested changes of an approved Stage 1: applying one ends the approval, unlike ticking an extra suggestion. */
  endsApproval?: readonly string[];
  onAnswer: (answer: string) => void;
  onOwn: () => void;
  onOpenFindings: (added: string[]) => void;
}) {
  const w = dict.workspace;
  const answer = msg.role === "assistant";
  const choices = answer ? messageChoices(msg) : null;
  const showChoices = Boolean(choices) && isLast && !loading;
  const prose = answer ? read || msg.content : "";
  // A question-only reply can be pure JSON; the choices block shows
  // it, so don't dump the raw object above it.
  const proseIsJson = isBareJson(prose);
  const added = addedBy(msg);
  const jsonNote = isLast && unreadable ? w.unreadableReplyNote : !added ? w.structuredReplyNote : added.length === 0 && dict.studio.stageOneChat.nothingNew;

  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={cn("flex min-w-0 gap-2", msg.role === "user" && "justify-end")}
    >
      {answer && (
        <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-secondary text-foreground border border-[var(--border-subtle)]">
          <Bot className="size-3.5" aria-hidden="true" />
        </span>
      )}
      {answer ? (
        <div className="min-w-0 rounded-xl border px-3.5 py-2.5 text-sm [overflow-wrap:anywhere] border-[var(--border-strong)] bg-card">
          <p className="mb-1 text-[11px] font-semibold text-muted-foreground">{w.senderAi}</p>
          {!prose.trim() ? (
            <p className="text-xs text-muted-foreground">{w.emptyReplyNote}</p>
          ) : !proseIsJson ? (
            <Markdown source={prose} />
          ) : (
            !showChoices && jsonNote && <p className="text-xs text-muted-foreground">{jsonNote}</p>
          )}
          {showChoices && choices && <ChatChoices dict={dict} choices={choices} onAnswer={onAnswer} onOwn={onOwn} />}
          {added && added.length > 0 && (
            <div className={cn("grid gap-1.5 text-xs", (!proseIsJson || showChoices) && "mt-2.5 border-t border-[var(--border-subtle)] pt-2.5")}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="flex items-center gap-1.5 font-medium text-foreground">
                  <ScanSearch className="size-3.5 shrink-0 text-[var(--accent-mid)]" aria-hidden="true" />
                  {addedText(dict, msg)}
                </span>
                <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={() => onOpenFindings(added)}>
                  {dict.studio.findings.showFindings}
                </Button>
              </div>
              {isLast && added.some((id) => endsApproval.includes(id)) && <p className="leading-relaxed text-muted-foreground">{dict.studio.findings.changesApproved}</p>}
            </div>
          )}
        </div>
      ) : (
        <div className="min-w-0 rounded-xl border px-3.5 py-2 text-sm [overflow-wrap:anywhere] border-[var(--border-strong)] bg-secondary text-foreground">
          <p className="mb-1 text-[11px] font-semibold text-muted-foreground">{w.senderYou}</p>
          <div className="whitespace-pre-wrap">{displayUserText(msg.content, w.buildPromptShown)}</div>
        </div>
      )}
      {msg.role === "user" && (
        <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)] bg-secondary text-[var(--accent-ink)]">
          <User className="size-3.5" aria-hidden="true" />
        </span>
      )}
    </m.div>
  );
}
