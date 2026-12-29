"use client";

import { useEffect } from "react";
import { AlertTriangle, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import type { Dictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const ID = "chat-notices";

/** What the last chat turn reports: that it failed, held no results or was cut off. */
interface ChatReport {
  dict: Dictionary;
  error: string | undefined;
  /** What the answer should have held. */
  noResult: "plan" | "result" | false;
  truncated: boolean;
}

const noResultText = (dict: Dictionary, noResult: ChatReport["noResult"]) =>
  noResult && (noResult === "plan" ? dict.studio.noPlanReply : dict.studio.structuredFailed);

export function focusChatNotices() {
  const el = document.getElementById(ID);
  if (!el) return;
  // Only now: with a lasting tabindex a click on the text would take the focus as well.
  el.tabIndex = -1;
  el.focus();
}

/** The notices themselves, in the chat. ChatAttention announces them. */
export function ChatNotices({
  dict,
  error,
  noResult,
  truncated,
  onDismissError,
  onDismissNoResult,
  onDismissTruncated,
  onReparse,
  onRetry,
  busy,
  className,
}: ChatReport & {
  onDismissError: () => void;
  onDismissNoResult: () => void;
  onDismissTruncated: () => void;
  onReparse: () => void;
  /** Sends the message again that got no plan: reading the same answer again would find none either. */
  onRetry: () => void;
  busy: boolean;
  className?: string;
}) {
  const any = Boolean(error || noResult || truncated);
  const alert = { live: false, dismissLabel: dict.workspace.dismiss };

  useEffect(() => {
    if (any || document.activeElement?.id !== ID) return;
    // A finished stage has no composer.
    (document.getElementById("chat-input") ?? document.getElementById("center-tab-chat"))?.focus();
  }, [any]);

  return (
    <div
      id={ID}
      role={any ? "group" : undefined}
      aria-label={any ? dict.workspace.chatNoticesLabel : undefined}
      // The pressed button goes away or is switched off: focus stays here, so the next Tab leads to the next notice.
      onClick={(e) => {
        if ((e.target as Element).closest("button")) focusChatNotices();
      }}
      onBlur={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.removeAttribute("tabindex");
      }}
      className={cn("@container space-y-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}
    >
      {error && <InlineAlert {...alert} message={error} onDismiss={onDismissError} />}
      {noResult && (
        <InlineAlert
          {...alert}
          tone="warning"
          onDismiss={onDismissNoResult}
          message={
            // The button is taller than the text; beside it, its margin keeps the line, and so the icon, at the text's height.
            <div className="flex flex-col items-start gap-2 @min-[38rem]:flex-row @min-[38rem]:items-center @min-[38rem]:gap-3">
              <span>{noResultText(dict, noResult)}</span>
              <Button size="sm" variant="outline" className="h-7 text-xs @min-[38rem]:-my-1.5" onClick={noResult === "plan" ? onRetry : onReparse} disabled={busy}>
                {busy ? <Loader2 className="animate-spin" /> : <RotateCcw className="size-3" />}
                {noResult === "plan" ? dict.errors.tryAgain : dict.studio.reparse}
              </Button>
            </div>
          }
        />
      )}
      {truncated && <InlineAlert {...alert} tone="warning" message={dict.studio.truncatedWarning} onDismiss={onDismissTruncated} />}
    </div>
  );
}

/**
 * Announces what the chat reports, once, whichever tab is open; while the chat is out of sight (`away`) one line leads to
 * it. It belongs in the studio's bar, which is always in view.
 */
export function ChatAttention({ dict, error, noResult, truncated, away, onOpen }: ChatReport & { away: "always" | "phone" | false; onOpen: () => void }) {
  return (
    <>
      <div className="sr-only">
        <p role="alert">{error}</p>
        <p role="status">{noResultText(dict, noResult)}</p>
        <p role="status">{truncated && dict.studio.truncatedWarning}</p>
      </div>
      {away && (error || noResult || truncated) && (
        <div
          className={cn(
            "flex h-8 items-center gap-2 border-t border-warning/35 bg-[var(--warning-surface)] px-3.5 text-xs font-medium text-warning",
            away === "phone" && "md:hidden",
          )}
        >
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate">{dict.workspace.chatNeedsAttention}</span>
          <Button size="sm" variant="outline" className="ms-auto h-7 shrink-0" onClick={onOpen}>
            {dict.workspace.openChat}
          </Button>
        </div>
      )}
    </>
  );
}
