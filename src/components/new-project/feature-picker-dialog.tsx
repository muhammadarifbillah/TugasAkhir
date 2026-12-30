"use client";

import { useEffect, useRef, useState } from "react";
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
import { infoContent, type InfoItem, type InfoPreviewContext } from "@/lib/wizard-info";
import { releasable } from "./double-press";
import { InfoButton, InfoPopover, type InfoControl } from "./info-panel";
import { SwappedOnMount, contentSwapped } from "./multi-click-guard";
import { OptionPreview } from "./option-preview";

type FeatureCopy = Record<string, { name: string; desc: string }>;

const headingClass = "text-xs font-semibold uppercase tracking-wide text-muted-foreground";

export function FeaturePickerDialog({
  dict,
  help,
  category,
  context,
  initial,
  canRelease,
  open,
  onOpenChange,
  onAgree,
  returnFocus,
}: {
  dict: Dictionary;
  help: WizardHelp;
  category: CategoryId | null;
  /** The choices so far, for the drawing in an explanation. */
  context: InfoPreviewContext;
  /** The last agreed selection for this category; null starts with none. */
  initial: string[] | null;
  /** A double click unticks what was ticked, as on the cards of the wizard. */
  canRelease?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAgree: (ids: string[]) => void;
  /** Where focus goes on closing instead of the button that opened the list, if there is such a place by then. */
  returnFocus?: () => HTMLElement | null;
}) {
  // Opened without a DialogTrigger, so Radix has nothing to refocus on close: return to the button that opened it.
  const opener = useRef<HTMLElement | null>(null);
  // Kept here, not in the form, so the dialog's own Esc handler can close the explanation first.
  const [info, setInfo] = useState<{ featureId: string; anchor: HTMLElement } | null>(null);
  const infoId = info?.featureId ?? null;

  // It closes over what was pressed; FeatureForm sees to the opening.
  useEffect(contentSwapped, [open]);

  function closeInfo() {
    const anchor = info?.anchor;
    setInfo(null);
    if (anchor?.isConnected) anchor.focus();
  }

  return (
    <Dialog open={open && category !== null} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex flex-col max-h-[90dvh] max-w-xl"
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
          setInfo(null);
          const target = returnFocus?.() ?? opener.current;
          if (target?.isConnected) {
            e.preventDefault();
            target.focus();
          }
        }}
      >
        {/* Mounted only while open, so each opening starts from `initial`. */}
        {category && (
          <FeatureForm
            dict={dict}
            help={help}
            category={category}
            context={context}
            initial={initial}
            canRelease={canRelease}
            infoId={infoId}
            infoAnchor={info?.anchor ?? null}
            info={{
              openKey: infoId ? `feature:${infoId}` : null,
              panelId: `feature-info-${category}`,
              label: (name) => fmt(help.ui.infoFor, { name }),
              open: (item, el) => {
                if (item.kind !== "feature") return;
                setInfo({ featureId: item.featureId, anchor: el });
              },
              close: closeInfo,
            }}
            dropInfo={() => setInfo(null)}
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
  context,
  initial,
  canRelease,
  infoId,
  infoAnchor,
  info,
  dropInfo,
  onCancel,
  onAgree,
}: {
  dict: Dictionary;
  help: WizardHelp;
  category: CategoryId;
  context: InfoPreviewContext;
  initial: string[] | null;
  canRelease?: boolean;
  infoId: string | null;
  infoAnchor: HTMLElement | null;
  info: InfoControl;
  /** Closes the explanation without moving focus. */
  dropInfo: () => void;
  onCancel: () => void;
  onAgree: (ids: string[]) => void;
}) {
  const own = SITE_FEATURES[category];
  const all = featuresFor(category);
  const common = all.slice(own.length);
  const core = own.filter((f) => f.core);
  const [selected, setSelected] = useState(() => new Set(initial));
  /** The core features were just ticked, which a screen reader would not notice. */
  const [coreTicked, setCoreTicked] = useState(false);
  const [commonOpen, setCommonOpen] = useState(false);
  const copy = dict.wizard.features[category] as FeatureCopy;
  const commonCopy = dict.wizard.features.common as FeatureCopy;
  const checkNames = { ...dict.wizard.commonChecks, ...dict.categories.items[category].checks } as Record<string, string>;
  const commonRegion = `feature-common-${category}`;
  const shown = all.find((f) => f.id === infoId);
  const content = shown ? infoContent({ kind: "feature", category, featureId: shown.id }, dict, help, "", context) : null;

  function toggle(id: string, on: boolean) {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    setSelected(next);
    setCoreTicked(false);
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
            {...releasable(selected.has(f.id), canRelease && (() => toggle(f.id, false)))}
            className="flex min-w-0 flex-1 cursor-pointer touch-manipulation items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 transition-colors hover:border-[var(--border-strong)] has-[:checked]:border-[var(--accent-mid)] has-[:checked]:bg-[var(--accent-soft)]"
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
      </li>
    );
  }

  const groups: { title: string; items: FeatureDef[]; note?: string }[] = [
    { title: dict.wizard.groupCore, items: core },
    { title: dict.wizard.groupMore, items: own.filter((f) => !f.core && !f.ai) },
    { title: dict.wizard.groupAi, items: own.filter((f) => f.ai), note: dict.wizard.aiKeyNote },
  ];

  return (
    <>
      <SwappedOnMount />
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className={headingClass}>{g.title}</h3>
                  {g.items === core && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelected(new Set([...selected, ...core.map((f) => f.id)]));
                        setCoreTicked(true);
                      }}
                    >
                      {dict.wizard.chooseCore}
                    </Button>
                  )}
                </div>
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
      </div>

      {content && infoAnchor && (
        <InfoPopover
          id={info.panelId}
          content={content}
          closeLabel={help.ui.close}
          onClose={info.close}
          onDismiss={dropInfo}
          preview={content.preview && <OptionPreview spec={content.preview} dict={dict} />}
          anchor={infoAnchor}
          portal={false}
        />
      )}

      {/* Always mounted so screen readers announce the text when the last box is unticked. */}
      <p id="feature-pick-hint" role="status" className={cn("shrink-0 text-xs font-medium text-warning", selected.size > 0 && "sr-only")}>
        {selected.size === 0 ? dict.wizard.pickOneFeature : ""}
      </p>
      <p role="status" className="sr-only">{coreTicked ? fmt(dict.wizard.coreChosen, { n: core.length }) : ""}</p>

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
