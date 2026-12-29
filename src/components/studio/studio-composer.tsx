"use client";

import Link from "next/link";
import { useId } from "react";
import { m } from "motion/react";
import { ChevronDown, ChevronUp, FileText, Hammer, ListTodo, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { tabKeyNav } from "@/components/studio/tab-key-nav";

export type ComposerMode = "plan" | "build";
const MODES: readonly ComposerMode[] = ["plan", "build"];

/** Always-visible prompt composer with collapsible docked bar and Plan/Build differentiation. */
export function StudioComposer({
  dict,
  lang,
  blocked = null,
  onOpenBrief,
  value,
  onChange,
  onSend,
  loading,
  mode,
  onModeChange,
  planActions,
  compact = false,
  onExpand,
  onCollapse,
}: {
  dict: Dictionary;
  lang: string;
  /** What has to be there before anything can be sent: the brief in use, or an AI model. */
  blocked?: "brief" | "model" | null;
  onOpenBrief: () => void;
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  loading: boolean;
  /** "ask" is for a chat without plans, which has no modes to choose from. */
  mode: ComposerMode | "ask";
  onModeChange: (mode: ComposerMode) => void;
  /** Action count of the active plan, or null when no plan is waiting. */
  planActions: number | null;
  compact?: boolean;
  onExpand?: () => void;
  onCollapse?: () => void;
}) {
  const w = dict.workspace;
  const s = dict.studio;
  const reasonId = useId();
  const placeholder =
    mode === "ask" ? s.stageOneChat.placeholder : mode === "plan" ? s.chatPlaceholder : planActions !== null ? w.buildPlaceholder : w.buildNeedsPlan;
  const reason = blocked === "brief" ? s.stageOneChat.useBriefFirst : blocked === "model" ? `${s.noModel} ${s.briefSheet.aiOptional}` : null;

  if (compact) {
    const ModeIcon = mode === "plan" ? ListTodo : Hammer;
    return (
      <div className="border-t px-3 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] border-[var(--border-subtle)] bg-[var(--header-bg)]">
        <div className="flex items-center gap-2 rounded-[10px] border px-2.5 py-1.5 border-[var(--border-strong)] bg-card">
          {mode !== "ask" && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-ink)]">
              <ModeIcon className="size-3" aria-hidden="true" />
              {mode === "plan" ? w.modePlan : w.modeBuild}
            </span>
          )}
          <button
            type="button"
            onClick={onExpand}
            className="min-w-0 flex-1 truncate text-start text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:underline"
          >
            {reason ?? (mode === "ask" ? placeholder : w.composerExpand)}
          </button>
          {!blocked && (
            <kbd className="hidden items-center rounded border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-flex border-[var(--border-subtle)] bg-[var(--surface-inset)]">
              {dict.studio.shortcutHint}
            </kbd>
          )}
          <button
            type="button"
            onClick={onExpand}
            aria-label={w.composerExpand}
            title={w.composerExpand}
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--surface-inset)] text-muted-foreground transition-colors hover:border-[var(--accent-mid)] hover:text-foreground"
          >
            <ChevronUp className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="border-t px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] short:pt-1.5 border-[var(--border-subtle)] bg-[var(--header-bg)]">
      <div
        className={cn(
          "rounded-[12px] border bg-card transition-[border-color,box-shadow] focus-within:ring-2 bg-[image:var(--surface-composer-gradient)] shadow-[var(--satin-sheen)] focus-within:border-[var(--accent-mid)] focus-within:ring-[var(--accent-ring)]",
          mode === "build" && planActions !== null
            ? "border-[var(--accent-mid)]/65"
            : "border-[var(--border-strong)]",
        )}
      >
        <Textarea
          id="chat-input"
          name="chatInput"
          aria-label={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
              e.preventDefault();
              if (!blocked) onSend();
            }
          }}
          // Not `disabled`: it still takes focus, so that a screen reader comes past the reason, and text in it can be read.
          readOnly={blocked !== null}
          aria-disabled={blocked !== null || undefined}
          aria-describedby={reason ? reasonId : undefined}
          placeholder={placeholder}
          rows={2}
          className="min-h-[3.25rem] short:min-h-[2.5rem] resize-none border-0 px-3 pt-2.5 pb-1.5 text-sm shadow-none focus-visible:border-0 focus-visible:ring-0 bg-transparent aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-[11px] border-t px-2.5 py-1.5 border-[var(--border-subtle)] bg-[var(--surface-sub)]">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {mode !== "ask" && (
              <div
                role="radiogroup"
                aria-label={w.modeLabel}
                className="flex rounded-lg border p-0.5 border-[var(--border-strong)] bg-card"
                onKeyDown={(e) => tabKeyNav(e, MODES, mode, onModeChange)}
              >
                {MODES.map((opt) => {
                  const checked = mode === opt;
                  const Icon = opt === "plan" ? ListTodo : Hammer;
                  return (
                    <button
                      key={opt}
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      tabIndex={checked ? 0 : -1}
                      onClick={() => onModeChange(opt)}
                      className={cn(
                        "relative isolate flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                        checked ? "text-[var(--accent-ink)]" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {checked && (
                        <m.span
                          layoutId="composer-mode-indicator"
                          className="absolute inset-0 -z-10 rounded-md bg-secondary ring-1 ring-inset ring-[var(--accent-ring)]"
                          transition={{ type: "spring", stiffness: 500, damping: 40 }}
                          aria-hidden="true"
                        />
                      )}
                      <Icon className="size-3.5" aria-hidden="true" />
                      {opt === "plan" ? w.modePlan : w.modeBuild}
                    </button>
                  );
                })}
              </div>
            )}
            {mode === "ask" ? (
              reason && (
                <>
                  <p id={reasonId} className="text-xs leading-relaxed text-foreground">{reason}</p>
                  {blocked === "brief" ? (
                    <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={onOpenBrief}>
                      <FileText className="size-3.5" aria-hidden="true" /> {s.briefSheet.open}
                    </Button>
                  ) : (
                    <Link href={`/${lang}/settings`} className="text-xs font-semibold text-[var(--accent-ink)] underline underline-offset-2">{s.addApiKey}</Link>
                  )}
                </>
              )
            ) : mode === "build" ? (
              <span
                className={cn(
                  "rounded-full border px-2 py-0.5 font-mono text-[10.5px] tabular-nums",
                  planActions !== null
                    ? "border-success/35 bg-success/12 text-success"
                    : "border-warning/35 bg-warning/12 text-warning",
                )}
              >
                {planActions !== null ? fmt(w.actionsReady, { count: planActions }) : w.buildNeedsPlan}
              </span>
            ) : (
              <span className="hidden truncate text-[11px] text-muted-foreground sm:inline">
                {w.planModeHint}
              </span>
            )}
          </div>
          <div className={cn("flex items-center gap-2", mode === "ask" && "ms-auto")}>
            {!blocked && (
              <kbd className="hidden items-center rounded border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-flex border-[var(--border-strong)] bg-card/85">
                {dict.studio.shortcutHint}
              </kbd>
            )}
            {onCollapse && (
              <button
                type="button"
                onClick={onCollapse}
                aria-label={w.composerCollapse}
                title={w.composerCollapse}
                className="inline-flex size-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-card text-muted-foreground transition-colors hover:border-[var(--accent-mid)] hover:text-foreground"
              >
                <ChevronDown className="size-3.5" aria-hidden="true" />
              </button>
            )}
            <Button
              size="sm"
              onClick={onSend}
              disabled={loading || blocked !== null || !value.trim()}
              className="h-7 rounded-md px-3 text-xs font-semibold shadow-xs"
            >
              {loading ? <Loader2 className="animate-spin" /> : <Send className="size-3.5" />}
              {mode === "build" ? w.modeBuild : s.send}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
