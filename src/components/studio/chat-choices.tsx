"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ChatMode } from "@/components/studio/studio-workspace";
import type { DesignChoice, PlanResult } from "@/lib/ai/result";
import type { Dictionary } from "@/lib/i18n";
import { record } from "@/lib/stage-one";
import { cn } from "@/lib/utils";

interface ChatReply {
  promptMeta?: unknown;
  choices?: DesignChoice | null;
}

/** Reads the clarifying question attached to an assistant message. */
export function messageChoices(msg: ChatReply): DesignChoice | null {
  if (msg.choices?.options?.length) return msg.choices;
  const value = record(record(msg.promptMeta).choices);
  return Array.isArray(value.options) && value.options.length > 0 ? (value as DesignChoice) : null;
}

/** The mode a message was sent or answered in; a stage turn stores none. */
export function chatModeOf(msg: ChatReply | undefined): ChatMode {
  return (record(msg?.promptMeta).mode as ChatMode | undefined) ?? "direct";
}

/** Whether the results in a reply went into the project. */
export const isStored = (msg: ChatReply | undefined) => record(msg?.promptMeta).saved === true;

/** An answer goes on in the mode that asked; without its plan a build has nothing to go on with. */
export function answerMode(question: ChatReply, plan: PlanResult | null): ChatMode {
  const mode = chatModeOf(question);
  return mode === "build" && !plan ? "plan" : mode;
}

/** A question of the AI with its answers as buttons. */
export function ChatChoices({
  dict,
  choices,
  onAnswer,
  onOwn,
}: {
  dict: Dictionary;
  choices: DesignChoice;
  onAnswer: (answer: string) => void;
  /** The user writes an answer of their own. */
  onOwn: () => void;
}) {
  const [custom, setCustom] = useState<{ index: number; text: string } | null>(null);
  const text = custom?.text.trim() ?? "";

  return (
    <div className="mt-2.5 border-t pt-2.5 border-[var(--border-subtle)]">
      <p className="mb-1.5 text-xs font-semibold">{choices.question}</p>
      <div className="flex flex-col gap-1.5">
        {choices.options.map((opt, i) => {
          const customizing = custom?.index === i;
          return (
            <div
              key={i}
              className={cn(
                "rounded-lg border p-2.5 transition-colors",
                opt.recommended
                  ? "border-[var(--accent-ring)] bg-secondary/85"
                  : "border-[var(--border-subtle)] bg-[var(--surface-sub)]",
              )}
            >
              <div className="flex flex-wrap items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium">
                    {opt.label}
                    {opt.recommended && (
                      <Badge
                        variant="secondary"
                        className="ms-1.5 border-0 bg-[var(--accent-soft)] text-[var(--accent-mid)] ring-1 ring-inset ring-[var(--accent-ring)]"
                      >
                        {dict.studio.choiceRecommended}
                      </Badge>
                    )}
                  </p>
                  {opt.description && <p className="mt-0.5 text-[11px] text-muted-foreground">{opt.description}</p>}
                </div>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant={opt.recommended ? "default" : "outline"}
                    className="h-7 text-[11px]"
                    aria-label={`${dict.studio.choicePick}: ${opt.label}`}
                    onClick={() => onAnswer(opt.value ?? opt.label)}
                  >
                    {dict.studio.choicePick}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-[11px]"
                    aria-expanded={customizing}
                    aria-label={`${dict.studio.choiceCustomize}: ${opt.label}`}
                    onClick={() => setCustom(customizing ? null : { index: i, text: "" })}
                  >
                    {dict.studio.choiceCustomize}
                  </Button>
                </div>
              </div>
              {customizing && (
                <form
                  className="mt-1.5 flex gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (text) onAnswer(`${opt.label} - ${text}`);
                  }}
                >
                  <Input
                    value={custom.text}
                    onChange={(e) => setCustom({ index: i, text: e.target.value })}
                    placeholder={dict.studio.choiceCustomPlaceholder}
                    aria-label={dict.studio.choiceCustomPlaceholder}
                    className="h-7 text-xs border-[var(--border-strong)] bg-background"
                  />
                  <Button type="submit" size="sm" className="h-7 shrink-0 text-[11px]" disabled={!text}>
                    {dict.studio.choiceSend}
                  </Button>
                </form>
              )}
            </div>
          );
        })}
      </div>
      <button
        type="button"
        className="mt-2 text-[11px] font-medium hover:underline text-[var(--accent-mid)] hover:text-[var(--accent-ink)]"
        onClick={onOwn}
      >
        {dict.studio.choiceOwn}
      </button>
    </div>
  );
}
