"use client";

import { useRef } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import type { Dictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** What the last chat turn reports: that it failed, held no results or was cut off. */
export function ChatNotices({
  dict,
  error,
  onDismissError,
  noResult,
  onDismissNoResult,
  onReparse,
  reparsing,
  truncated,
  onDismissTruncated,
  className,
}: {
  dict: Dictionary;
  error: string | undefined;
  onDismissError: () => void;
  noResult: boolean;
  onDismissNoResult: () => void;
  onReparse: () => void;
  reparsing: boolean;
  truncated: boolean;
  onDismissTruncated: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const dismissLabel = dict.workspace.dismiss;
  return (
    <div
      ref={ref}
      role="group"
      aria-label={dict.workspace.noticesLabel}
      tabIndex={-1}
      // The pressed button goes away; focus stays here, so the next Tab leads to what comes after it.
      onClick={() => ref.current?.focus({ preventScroll: true })}
      className={cn("space-y-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}
    >
      {error && <InlineAlert message={error} onDismiss={onDismissError} dismissLabel={dismissLabel} />}
      {noResult && (
        <InlineAlert tone="warning" message={dict.studio.structuredFailed} onDismiss={onDismissNoResult} dismissLabel={dismissLabel}>
          <Button size="sm" variant="outline" className="mt-2 h-7 text-xs" onClick={onReparse} disabled={reparsing}>
            {reparsing ? <Loader2 className="animate-spin" /> : <RotateCcw className="size-3" />}
            {dict.studio.reparse}
          </Button>
        </InlineAlert>
      )}
      {truncated && (
        <InlineAlert tone="warning" message={dict.studio.truncatedWarning} onDismiss={onDismissTruncated} dismissLabel={dismissLabel} />
      )}
    </div>
  );
}
