"use client";

import { useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import type { CategoryId } from "@/lib/site-categories";
import { SITE_FEATURES } from "@/lib/site-features";
import { cn } from "@/lib/utils";

type FeatureCopy = Record<string, { name: string; desc: string }>;

export function FeaturePickerDialog({
  dict,
  category,
  initial,
  open,
  onOpenChange,
  onAgree,
}: {
  dict: Dictionary;
  category: CategoryId | null;
  /** The last agreed selection for this category; null starts from the core features. */
  initial: string[] | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAgree: (ids: string[]) => void;
}) {
  return (
    <Dialog open={open && category !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-xl overflow-y-auto" closeLabel={dict.common.close}>
        {/* Mounted only while open, so each opening starts from `initial`. */}
        {category && (
          <FeatureForm
            dict={dict}
            category={category}
            initial={initial}
            onCancel={() => onOpenChange(false)}
            onAgree={onAgree}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FeatureForm({
  dict,
  category,
  initial,
  onCancel,
  onAgree,
}: {
  dict: Dictionary;
  category: CategoryId;
  initial: string[] | null;
  onCancel: () => void;
  onAgree: (ids: string[]) => void;
}) {
  const features = SITE_FEATURES[category];
  const [selected, setSelected] = useState(
    () => new Set(initial ?? features.filter((f) => f.core).map((f) => f.id)),
  );
  const copy = dict.wizard.features[category] as FeatureCopy;
  const checkNames = dict.categories.items[category].checks as Record<string, string>;

  function toggle(id: string, on: boolean) {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    setSelected(next);
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{fmt(dict.wizard.featuresTitle, { category: dict.categories.items[category].name })}</DialogTitle>
        <DialogDescription>{dict.wizard.featuresHint}</DialogDescription>
      </DialogHeader>

      <ul className="grid gap-2">
        {features.map((f) => {
          const inputId = `feature-${category}-${f.id}`;
          return (
            <li key={f.id}>
              <label
                htmlFor={inputId}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 transition-colors hover:border-[var(--border-strong)] has-[:checked]:border-[var(--accent-mid)] has-[:checked]:bg-[var(--accent-soft)]"
              >
                <input
                  id={inputId}
                  type="checkbox"
                  value={f.id}
                  checked={selected.has(f.id)}
                  onChange={(e) => toggle(f.id, e.target.checked)}
                  className="mt-0.5 size-4 shrink-0 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    {copy[f.id].name}
                    {f.core && (
                      <span className="rounded border border-[var(--border-subtle)] px-1.5 py-px text-[10px] font-medium text-muted-foreground">
                        {dict.wizard.core}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{copy[f.id].desc}</span>
                  {f.checks && (
                    <span className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                      <ShieldCheck className="mt-px size-3 shrink-0" aria-hidden="true" />
                      <span>
                        {dict.wizard.willCheck} {f.checks.map((c) => checkNames[c]).join(" · ")}
                      </span>
                    </span>
                  )}
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      {/* Always mounted so screen readers announce the text when the last box is unticked. */}
      <p id="feature-pick-hint" role="status" className={cn("text-xs font-medium text-warning", selected.size > 0 && "sr-only")}>
        {selected.size === 0 ? dict.wizard.pickOneFeature : ""}
      </p>

      <DialogFooter className="gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {dict.wizard.cancel}
        </Button>
        <Button
          type="button"
          disabled={selected.size === 0}
          aria-describedby={selected.size === 0 ? "feature-pick-hint" : undefined}
          onClick={() => onAgree(features.filter((f) => selected.has(f.id)).map((f) => f.id))}
        >
          {dict.wizard.agree} <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </DialogFooter>
    </>
  );
}
