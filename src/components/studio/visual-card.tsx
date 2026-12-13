"use client";

import { type LucideIcon } from "lucide-react";

interface VisualCardProps {
  icon: LucideIcon;
  iconColor?: string;
  title: string;
  description: string;
  onClick: () => void;
}

export function VisualCard({
  icon: Icon,
  iconColor = "text-primary",
  title,
  description,
  onClick,
}: VisualCardProps) {
  return (
    <button
      onClick={onClick}
      className="card-elevated flex min-h-[100px] w-full flex-col items-start rounded-[12px] border border-[#3B507D]/32 bg-card p-3 text-left transition-all hover:border-[#112250] hover:bg-muted/40 hover:shadow-md active:scale-[0.98] dark:border-[#E0C58E]/34 dark:bg-[linear-gradient(165deg,#1C3163_0%,#112250_75%,#0A1533_100%)] dark:hover:border-[#E0C58E] dark:hover:bg-[#1C3163]/90 sm:min-h-[120px] sm:p-4"
    >
      <span className="mb-2.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#3B507D]/22 bg-[#EAE2D7]/70 dark:border-[#E0C58E]/35 dark:bg-[#0A1533]/75">
        <Icon className={`size-5 ${iconColor}`} aria-hidden="true" />
      </span>
      <h4 className="text-xs font-semibold leading-tight sm:text-sm">{title}</h4>
      <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground sm:text-xs">
        {description}
      </p>
    </button>
  );
}