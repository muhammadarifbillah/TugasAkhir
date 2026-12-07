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
      className="card-elevated flex min-h-[100px] w-full flex-col items-start rounded-xl border border-border/25 bg-card p-3 text-left transition-all hover:border-primary/40 hover:bg-muted/40 active:scale-[0.98] sm:min-h-[120px] sm:p-4"
    >
      <span className="mb-2.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
        <Icon className={`size-5 ${iconColor}`} aria-hidden="true" />
      </span>
      <h4 className="text-xs font-semibold leading-tight sm:text-sm">{title}</h4>
      <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground sm:text-xs">
        {description}
      </p>
    </button>
  );
}