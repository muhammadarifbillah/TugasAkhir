"use client";

import { m } from "motion/react";
import { Hammer, ListTodo, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { tabKeyNav } from "@/components/studio/tab-key-nav";

export type ComposerMode = "plan" | "build";
const MODES: readonly ComposerMode[] = ["plan", "build"];

/** Always-visible prompt composer with the Plan/Build mode switch. */
export function StudioComposer({
  dict,
  value,
  onChange,
  onSend,
  loading,
  mode,
  onModeChange,
  planActions,
}: {
  dict: Dictionary;
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  loading: boolean;
  mode: ComposerMode;
  onModeChange: (mode: ComposerMode) => void;
  /** Action count of the active plan, or null when no plan is waiting. */
  planActions: number | null;
}) {
  const w = dict.workspace;
  const placeholder =
    mode === "plan" ? dict.studio.chatPlaceholder : planActions !== null ? w.buildPlaceholder : w.buildNeedsPlan;

  return (
    <div className="border-t border-[#3B507D]/24 bg-[#F5F0EA]/95 px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] dark:border-[#E0C58E]/30 dark:bg-[#0A1533]/96">
      <div className="rounded-[12px] border border-[#3B507D]/32 bg-[#FCF9F5] shadow-[inset_0_1px_0_rgb(252_249_245/0.85),0_1px_3px_rgb(17_34_80/0.06)] transition-[border-color,box-shadow] focus-within:border-[#112250]/65 focus-within:ring-2 focus-within:ring-[#E0C58E]/45 dark:border-[#E0C58E]/42 dark:bg-[linear-gradient(165deg,#1C3163_0%,#112250_100%)] dark:shadow-[inset_0_1px_0_rgb(224_197_142/0.16)] dark:focus-within:border-[#E0C58E] dark:focus-within:ring-[#E0C58E]/30">
        <Textarea
          id="chat-input"
          name="chatInput"
          aria-label={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
              e.preventDefault();
              onSend();
            }
          }}
          placeholder={placeholder}
          rows={2}
          className="min-h-[3.25rem] resize-none border-0 bg-transparent px-3 pt-2.5 pb-1.5 text-sm shadow-none focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-[11px] border-t border-[#3B507D]/16 bg-[#EAE2D7]/45 px-2.5 py-1.5 dark:border-[#E0C58E]/22 dark:bg-[#0A1533]/55">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="radiogroup"
              aria-label={w.modeLabel}
              className="flex rounded-lg border border-[#3B507D]/24 bg-[#FCF9F5]/85 p-0.5 dark:border-[#E0C58E]/34 dark:bg-[#112250]"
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
                      checked ? "text-[#FCF9F5] dark:text-[#112250]" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {checked && (
                      <m.span
                        layoutId="composer-mode-indicator"
                        className="absolute inset-0 -z-10 rounded-md bg-[#112250] shadow-[inset_0_1px_0_rgb(252_249_245/0.2)] dark:bg-[#E0C58E]"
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
            {mode === "build" && (
              <span className={cn("font-mono text-[11px] tabular-nums", planActions !== null ? "text-success" : "text-warning")}>
                {planActions !== null ? fmt(w.actionsReady, { count: planActions }) : w.buildNeedsPlan}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <kbd className="hidden items-center rounded border border-[#3B507D]/25 bg-[#FCF9F5]/85 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-flex dark:border-[#E0C58E]/30 dark:bg-[#112250]/85">
              {dict.studio.shortcutHint}
            </kbd>
            <Button
              size="sm"
              onClick={onSend}
              disabled={loading || !value.trim()}
              className="h-7 rounded-md bg-[#112250] px-3 text-xs font-semibold text-[#FCF9F5] shadow-xs hover:bg-[#1C3163] dark:bg-[#E0C58E] dark:text-[#112250] dark:hover:bg-[#F0DCAD]"
            >
              {loading ? <Loader2 className="animate-spin" /> : <Send className="size-3.5" />}
              {mode === "plan" ? dict.studio.send : w.modeBuild}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
