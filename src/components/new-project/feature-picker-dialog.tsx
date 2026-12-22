"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ChevronDown, ShieldCheck } from "lucide-react";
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
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import type { CategoryId } from "@/lib/site-categories";
import { SITE_FEATURES, featuresFor, type FeatureDef } from "@/lib/site-features";
import { cn } from "@/lib/utils";
import { infoContent, type InfoItem } from "@/lib/wizard-info";
import { InfoButton, InfoPanel, type InfoControl } from "./info-panel";
import { useMinWidth } from "./use-min-width";

type FeatureCopy = Record<string, { name: string; desc: string }>;

const headingClass = "text-xs font-semibold uppercase tracking-wide text-muted-foreground";

export function FeaturePickerDialog({
  dict,
  help,
  category,
  initial,
  open,
  onOpenChange,
  onAgree,
}: {
  dict: Dictionary;
  help: WizardHelp;
  category: CategoryId | null;
  /** The last agreed selection for this category; null starts from the core features. */
  initial: string[] | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAgree: (ids: string[]) => void;
}) {
  // Opened without a DialogTrigger, so Radix has nothing to refocus on close: return to the button that opened it.
  const opener = useRef<HTMLElement | null>(null);
  // Kept here, not in the form, so the dialog's own Esc handler can close the explanation first.
  const [infoId, setInfoId] = useState<string | null>(null);
  const infoTrigger = useRef<HTMLElement | null>(null);
  const wide = useMinWidth(1024);
  const sideBySide = wide && infoId !== null;

  function closeInfo() {
    setInfoId(null);
    if (infoTrigger.current?.isConnected) infoTrigger.current.focus();
  }

  return (
    <Dialog open={open && category !== null} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn("flex flex-col max-h-[90dvh] max-w-xl", sideBySide && "max-w-[60rem]")}
        closeLabel={dict.common.close}
        onOpenAutoFocus={() => {
          opener.current = document.activeElement as HTMLElement | null;
        }}
        onEscapeKeyDown={(e) => {
          if (infoId) {
            e.preventDefault();
            closeInfo();
          }
        }}
        onCloseAutoFocus={(e) => {
          setInfoId(null);
          if (opener.current?.isConnected) {
            e.preventDefault();
            opener.current.focus();
          }
        }}
      >
        {/* Mounted only while open, so each opening starts from `initial`. */}
        {category && (
          <FeatureForm
            dict={dict}
            help={help}
            category={category}
            initial={initial}
            infoId={infoId}
            info={{
              openKey: infoId ? `feature:${infoId}` : null,
              panelId: `feature-info-${category}`,
              label: (name) => fmt(help.ui.infoFor, { name }),
              open: (item, el) => {
                if (item.kind !== "feature") return;
                infoTrigger.current = el;
                setInfoId(item.featureId);
              },
              close: closeInfo,
            }}
            wide={wide}
            dropInfo={() => setInfoId(null)}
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
  help,
  category,
  initial,
  infoId,
  info,
  wide,
  dropInfo,
  onCancel,
  onAgree,
}: {
  dict: Dictionary;
  help: WizardHelp;
  category: CategoryId;
  initial: string[] | null;
  infoId: string | null;
  info: InfoControl;
  wide: boolean;
  /** Closes the explanation without moving focus. */
  dropInfo: () => void;
  onCancel: () => void;
  onAgree: (ids: string[]) => void;
}) {
  const own = SITE_FEATURES[category];
  const all = featuresFor(category);
  const common = all.slice(own.length);
  const [selected, setSelected] = useState(
    () => new Set(initial ?? own.filter((f) => f.core).map((f) => f.id)),
  );
  const [commonOpen, setCommonOpen] = useState(false);
  const copy = dict.wizard.features[category] as FeatureCopy;
  const commonCopy = dict.wizard.features.common as FeatureCopy;
  const checkNames = { ...dict.wizard.commonChecks, ...dict.categories.items[category].checks } as Record<string, string>;
  const commonRegion = `feature-common-${category}`;
  const shown = all.find((f) => f.id === infoId);
  const content = shown ? infoContent({ kind: "feature", category, featureId: shown.id }, dict, help, "") : null;
  const sideBySide = wide && content !== null;
  const panelStart = useRef<HTMLDivElement>(null);
  const panel: ReactNode = content && (
    <InfoPanel id={info.panelId} content={content} closeLabel={help.ui.close} onClose={info.close} startRef={panelStart} contained={sideBySide} />
  );

  // Under the row on phones the explanation may open below the visible list: bring its title into view.
  useEffect(() => {
    if (infoId) panelStart.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [infoId]);

  function toggle(id: string, on: boolean) {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    setSelected(next);
  }

  function item(f: FeatureDef) {
    const inputId = `feature-${category}-${f.id}`;
    const text = f.id.startsWith("common.") ? commonCopy[f.id.slice(7)] : copy[f.id];
    const infoItem: InfoItem = { kind: "feature", category, featureId: f.id };
    return (
      <li key={f.id} className="grid gap-2">
        <div className="flex items-start gap-2">
          <label
            htmlFor={inputId}
            className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 transition-colors hover:border-[var(--border-strong)] has-[:checked]:border-[var(--accent-mid)] has-[:checked]:bg-[var(--accent-soft)]"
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
              <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                {text.name}
                {f.core && (
                  <span className="rounded border border-[var(--border-subtle)] px-1.5 py-px text-[10px] font-medium text-muted-foreground">
                    {dict.wizard.core}
                  </span>
                )}
                {f.ai && (
                  <span className="rounded border border-[var(--accent-mid)] px-1.5 py-px text-[10px] font-semibold text-foreground">
                    {dict.wizard.aiBadge}
                  </span>
                )}
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{text.desc}</span>
              {f.external && (
                <span className="mt-1 block text-[11px] font-medium leading-relaxed text-foreground">{dict.wizard.needsOwnAccount}</span>
              )}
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
          <InfoButton info={info} item={infoItem} name={text.name} className="mt-2" />
        </div>
        {!wide && infoId === f.id && panel}
      </li>
    );
  }

  const groups: { title: string; items: FeatureDef[]; note?: string }[] = [
    { title: dict.wizard.groupCore, items: own.filter((f) => f.core) },
    { title: dict.wizard.groupMore, items: own.filter((f) => !f.core && !f.ai) },
    { title: dict.wizard.groupAi, items: own.filter((f) => f.ai), note: dict.wizard.aiKeyNote },
  ];

  return (
    <>
      <DialogHeader className="shrink-0">
        <DialogTitle>{fmt(dict.wizard.featuresTitle, { category: dict.categories.items[category].name })}</DialogTitle>
        <DialogDescription>{dict.wizard.featuresHint}</DialogDescription>
      </DialogHeader>
      <p aria-live="polite" className="sr-only">{content?.title ?? ""}</p>

      <div className="flex min-h-0 flex-1 gap-4">
        <div data-feature-scroll className="-mx-1 grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-1">
          {groups
            .filter((g) => g.items.length > 0)
            .map((g) => (
              <section key={g.title} className="grid gap-2">
                <h3 className={headingClass}>{g.title}</h3>
                {g.note && <p className="text-xs text-muted-foreground">{g.note}</p>}
                <ul className="grid gap-2">{g.items.map(item)}</ul>
              </section>
            ))}
          {common.length > 0 && (
            <section className="grid gap-2">
              <h3 className={headingClass}>
                <button
                  type="button"
                  aria-expanded={commonOpen}
                  aria-controls={commonRegion}
                  onClick={() => {
                    // Folding the group drops an explanation opened from it; focus stays here, its ⓘ is about to be hidden.
                    if (commonOpen && infoId?.startsWith("common.")) dropInfo();
                    setCommonOpen(!commonOpen);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-md py-1 text-left uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>{dict.wizard.groupCommon}</span>
                  <span className="flex items-center gap-1 normal-case tracking-normal">
                    {fmt(dict.wizard.groupCount, { n: common.length, selected: common.filter((f) => selected.has(f.id)).length })}
                    <ChevronDown className={cn("size-4 transition-transform motion-reduce:transition-none", commonOpen && "rotate-180")} aria-hidden="true" />
                  </span>
                </button>
              </h3>
              <div id={commonRegion} hidden={!commonOpen} className="space-y-2">
                <p className="text-xs text-muted-foreground">{dict.wizard.aiKeyNote}</p>
                <ul className="grid gap-2">{common.map(item)}</ul>
              </div>
            </section>
          )}
        </div>
        {sideBySide && <div className="flex min-h-0 w-[22rem] shrink-0 flex-col">{panel}</div>}
      </div>

      {/* Always mounted so screen readers announce the text when the last box is unticked. */}
      <p id="feature-pick-hint" role="status" className={cn("shrink-0 text-xs font-medium text-warning", selected.size > 0 && "sr-only")}>
        {selected.size === 0 ? dict.wizard.pickOneFeature : ""}
      </p>

      <DialogFooter className="shrink-0 gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {dict.wizard.cancel}
        </Button>
        <Button
          type="button"
          disabled={selected.size === 0}
          aria-describedby={selected.size === 0 ? "feature-pick-hint" : undefined}
          onClick={() => onAgree(all.filter((f) => selected.has(f.id)).map((f) => f.id))}
        >
          {dict.wizard.agree} <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </DialogFooter>
    </>
  );
}
