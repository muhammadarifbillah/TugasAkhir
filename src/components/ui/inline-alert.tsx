"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

const TONE_CLASS = {
  danger: "border-danger/35 bg-[var(--danger-surface)] text-danger",
  warning: "border-warning/35 bg-[var(--warning-surface)] text-warning",
  success: "border-success/35 bg-[var(--success-surface)] text-success",
  info: "border-primary/30 bg-primary/8 text-foreground",
} as const;

/** Contextual alert shown next to the control that triggered it. */
export function InlineAlert({
  message,
  onDismiss,
  dismissLabel = "Dismiss",
  tone = "danger",
  live = true,
  className,
  children,
}: {
  message: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  tone?: "danger" | "warning" | "success" | "info";
  /** Off when something else announces the message. */
  live?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const Icon = tone === "success" ? CheckCircle2 : tone === "info" ? Info : AlertTriangle;
  return (
    <div
      role={!live ? undefined : tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2 text-xs animate-in fade-in-0 slide-in-from-top-1 duration-200",
        TONE_CLASS[tone],
        className,
      )}
    >
      <Icon
        className={cn("mt-0.5 size-3.5 shrink-0", tone === "info" && "text-primary")}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1 break-words">
        {message}
        {children}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          title={dismissLabel}
          className="-m-0.5 shrink-0 rounded p-1 opacity-80 hover:bg-foreground/10 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
