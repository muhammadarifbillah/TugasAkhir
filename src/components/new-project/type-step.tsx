"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { CategoryIcon } from "@/components/site-art/category-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmt } from "@/lib/format";
import { SHELF_ORDER, categoryForTemplate, type ShelfId } from "@/lib/site-categories";
import { templatesFor } from "@/lib/site-templates";
import { cn } from "@/lib/utils";
import type { InfoItem } from "@/lib/wizard-info";
import { overridesFromSaved, type WizardOverrides } from "@/lib/wizard-model";
import { optionCopy } from "@/lib/wizard-options";
import { releasable } from "./double-press";
import { ClearButton, FieldGroup, OptionFieldset, StepAdjustments, clearGroup, type WizardStepProps } from "./option-group";
import { replaceQuestion } from "./preset";
import { filterTypeCards, noMatchReason, typeSearchText } from "./type-filter";
import { TypeSkeleton } from "./type-skeleton";

// Grouped by shelf (SHELF_ORDER), Custom last.
export const TEMPLATES = [
  { code: "e-commerce", label: "templateEcommerce", desc: "templateEcommerceDesc", req: "templateEcommerceReq" },
  { code: "marketplace", label: "templateMarketplace", desc: "templateMarketplaceDesc", req: "templateMarketplaceReq" },
  { code: "lms", label: "templateLms", desc: "templateLmsDesc", req: "templateLmsReq" },
  { code: "school", label: "templateSchool", desc: "templateSchoolDesc", req: "templateSchoolReq" },
  { code: "saas", label: "templateSaas", desc: "templateSaasDesc", req: "templateSaasReq" },
  { code: "company", label: "templateCompany", desc: "templateCompanyDesc", req: "templateCompanyReq" },
  { code: "portfolio", label: "templatePortfolio", desc: "templatePortfolioDesc", req: "templatePortfolioReq" },
  { code: "rest-api", label: "templateRestApi", desc: "templateRestApiDesc", req: "templateRestApiReq" },
  { code: "docs", label: "templateDocs", desc: "templateDocsDesc", req: "templateDocsReq" },
  { code: "news", label: "templateNews", desc: "templateNewsDesc", req: "templateNewsReq" },
  { code: "blog", label: "templateBlog", desc: "templateBlogDesc", req: "templateBlogReq" },
  { code: "community", label: "templateCommunity", desc: "templateCommunityDesc", req: "templateCommunityReq" },
  { code: "nonprofit", label: "templateNonprofit", desc: "templateNonprofitDesc", req: "templateNonprofitReq" },
  { code: "jobs", label: "templateJobs", desc: "templateJobsDesc", req: "templateJobsReq" },
  { code: "clinic", label: "templateClinic", desc: "templateClinicDesc", req: "templateClinicReq" },
  { code: "restaurant", label: "templateRestaurant", desc: "templateRestaurantDesc", req: "templateRestaurantReq" },
  { code: "hotel", label: "templateHotel", desc: "templateHotelDesc", req: "templateHotelReq" },
  { code: "event", label: "templateEvent", desc: "templateEventDesc", req: "templateEventReq" },
  { code: "custom", label: "templateCustom", desc: null, req: null },
] as const;

export interface LastChoices {
  template: string;
  features: string[] | null;
  theme: { themeId: string; paletteId: string; layoutId?: string } | null;
  targets: string[];
  needs?: unknown;
  designPrefs?: unknown;
  uxPrefs?: unknown;
  security?: unknown;
  outputLanguage: string;
}

/** The last project's preferences; its name, texts, brand, accepted risks and AI notes belong to that project. */
export function lastChoicesOverrides(last: LastChoices): WizardOverrides {
  const next = overridesFromSaved({ ...last, name: null, description: null, scopeRequirements: null, idea: null });
  if (next.design) next.design = { ...next.design, brand: { logo: next.design.brand?.logo } };
  if (next.security) {
    const controls = Object.fromEntries(Object.entries(next.security.controls ?? {}).filter(([, choice]) => choice !== "waived"));
    next.security = { ...next.security, controls, aiNotes: undefined };
  }
  return next;
}

/** Step 1. The search and the shelf are the dialog's, so they are still there when the user comes back to this step. */
export function TypeStep({
  step: stepProps,
  info,
  typeSearchId,
  typeQuery,
  setTypeQuery,
  typeShelf,
  setTypeShelf,
  lastChoices,
  applyLastChoices,
  onFeatures,
  onReleaseType,
  replaceAsk,
  answerReplace,
  bar,
  continueFooter,
}: {
  step: WizardStepProps;
  info: InfoItem | null;
  typeSearchId: string;
  typeQuery: string;
  setTypeQuery: (query: string) => void;
  typeShelf: ShelfId | null;
  setTypeShelf: (shelf: ShelfId | null) => void;
  lastChoices?: LastChoices | null;
  applyLastChoices: () => void;
  /** Opens the feature picker for the chosen type. */
  onFeatures: () => void;
  /** Takes the type back, with what belongs to it. */
  onReleaseType: () => void;
  replaceAsk: string | null;
  answerReplace: (replace: boolean) => void;
  bar: (children: ReactNode) => ReactNode;
  continueFooter: () => ReactNode;
}) {
  const { dict, resolved } = stepProps;
  const { panelId, open: openInfo, close: closeInfo } = stepProps.info;
  const { template } = resolved;
  const typeText = (t: (typeof TEMPLATES)[number]) => typeSearchText(t.code, dict.dashboard[t.label], t.desc ? dict.dashboard[t.desc] : "", dict);
  const visibleTypes = filterTypeCards(TEMPLATES, typeShelf, typeQuery, typeText);
  const typeMatches = visibleTypes.filter((t) => t.code !== "custom").length;
  const missReason = noMatchReason(TEMPLATES, typeShelf, typeQuery, typeText);
  // The question goes on hold while the explanation of another type is open.
  const picked = info?.kind === "type" ? info.code : template;
  const question = replaceQuestion(replaceAsk, picked, template);
  const hiddenPick = template && !visibleTypes.some((t) => t.code === template) ? TEMPLATES.find((t) => t.code === template) : undefined;
  const { features: hasFeatures } = resolved.keyChoices;
  const clearTypeFilter = () => {
    setTypeQuery("");
    setTypeShelf(null);
    // The clear button unmounts; keep focus in the search box instead of dropping it on <body>.
    document.getElementById(typeSearchId)?.focus();
  };

  return (
    <>
      {lastChoices && !question && (
        <div className="flex justify-end">
          <Button type="button" variant="outline" onClick={applyLastChoices} className="h-auto min-h-10 whitespace-normal">
            {fmt(dict.wizard.lastProject, {
              type:
                dict.dashboard[
                  (TEMPLATES.find((t) => t.code === lastChoices.template)?.label ?? "templateCustom") as keyof typeof dict.dashboard
                ] as string,
            })}
          </Button>
        </div>
      )}
      <div className="grid gap-3">
        <label htmlFor={typeSearchId} className="sr-only">
          {dict.wizard.typeSearchLabel}
        </label>
        <Input
          type="search"
          id={typeSearchId}
          value={typeQuery}
          onChange={(e) => setTypeQuery(e.target.value)}
          placeholder={dict.wizard.typeSearchPlaceholder}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label={dict.wizard.typeShelvesLabel} className="flex flex-wrap gap-1.5">
            {[null, ...SHELF_ORDER].map((s) => (
              <button
                key={s ?? "all"}
                type="button"
                aria-pressed={typeShelf === s}
                onClick={() => setTypeShelf(s)}
                className="min-h-9 rounded-full border border-[var(--border-subtle)] px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-[var(--border-strong)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none aria-pressed:border-[var(--accent-mid)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-foreground"
              >
                {s ? dict.categories.shelves[s] : dict.wizard.typeShelfAll}
              </button>
            ))}
          </div>
          <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1.5">
            <p aria-live="polite" className="text-xs text-muted-foreground">{fmt(dict.wizard.typeCount, { n: typeMatches })}</p>
            {template && <ClearButton dict={dict} label={dict.wizard.summaryType} onClear={onReleaseType} />}
          </div>
          {/* Always mounted (and kept in the layout) so a pick hidden by the filter is announced. */}
          <p aria-live="polite" className="basis-full text-xs text-muted-foreground">
            {hiddenPick ? fmt(dict.wizard.typeSelectedHidden, { name: dict.dashboard[hiddenPick.label] }) : ""}
          </p>
        </div>
        {missReason && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[var(--border-strong)] px-4 py-3">
            <p className="text-sm text-muted-foreground">
              {missReason === "otherShelves" && typeShelf
                ? fmt(dict.wizard.typeEmptyShelf, { q: typeQuery.trim(), shelf: dict.categories.shelves[typeShelf] })
                : fmt(dict.wizard.typeEmpty, { q: typeQuery.trim() })}
            </p>
            {missReason === "otherShelves" ? (
              <Button type="button" variant="outline" size="sm" onClick={() => setTypeShelf(null)}>
                {dict.wizard.typeSearchAllShelves}
              </Button>
            ) : (
              <Button type="button" variant="outline" size="sm" onClick={clearTypeFilter}>
                {dict.wizard.typeClear}
              </Button>
            )}
          </div>
        )}
      </div>
      <StepAdjustments
        dict={dict}
        resolved={resolved}
        adjustments={resolved.adjustments.filter(({ path }) => ["template", "features", "targets"].includes(path.split(".")[0]))}
      />
      <div
        data-field="template"
        role="group"
        aria-label={dict.wizard.typeTitle}
        tabIndex={-1}
        className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4", "rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}
      >
        {visibleTypes.map((t) => {
          const active = template === t.code;
          const open = info?.kind === "type" && info.code === t.code;
          const cat = categoryForTemplate(t.code);
          const photo = cat ? templatesFor(cat.id)[0] : undefined;
          return (
            <button
              type="button"
              data-type-card={t.code}
              key={t.code}
              aria-pressed={active}
              aria-expanded={open}
              aria-controls={panelId}
              {...releasable(active, onReleaseType)}
              onClick={(e) => openInfo({ kind: "type", code: t.code, name: dict.dashboard[t.label] }, e.currentTarget)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && open) {
                  e.stopPropagation();
                  closeInfo();
                }
              }}
              className={cn(
                "group flex touch-manipulation flex-col overflow-hidden rounded-xl border text-left transition-[border-color,background-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-[var(--accent-mid)] bg-[var(--accent-soft)] ring-1 ring-inset ring-[var(--accent-ring)] shadow-[0_10px_24px_-16px_var(--fuse-glow)]"
                  : "border-[var(--border-subtle)] bg-[var(--surface-inset)] shadow-[var(--fuse-sheen,none)] hover:border-[var(--border-strong)] hover:shadow-[var(--fuse-shadow-soft)] aria-expanded:border-[var(--border-strong)]",
              )}
            >
              <span aria-hidden="true" className="relative block aspect-[16/10] w-full overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--surface-sub)]">
                {photo ? (
                  <Image
                    src={photo.pages[0].thumb}
                    alt=""
                    fill
                    sizes="(min-width:1280px) 17rem, (min-width:1024px) 21rem, (min-width:640px) 45vw, 92vw"
                    draggable={false}
                    className="object-cover object-top"
                  />
                ) : cat ? (
                  <TypeSkeleton category={cat.id} />
                ) : (
                  <span className="flex h-full items-center justify-center text-muted-foreground">
                    <CategoryIcon id={null} className="size-8" />
                  </span>
                )}
              </span>
              <span className="block p-3">
                <span className="block text-[13px] font-semibold leading-snug text-foreground">{dict.dashboard[t.label]}</span>
                <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted-foreground">
                  {t.desc ? dict.dashboard[t.desc] : dict.dashboard.templateCustomCard}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {/* Always mounted so the question is announced when it appears. */}
      <p role="status" className="sr-only">{question ? dict.wizard.replaceDescConfirm : ""}</p>
      {resolved.category && (
        <FieldGroup
          dict={dict}
          path="features"
          label={dict.wizard.summaryFeatures}
          hint={hasFeatures ? resolved.features.map((id) => optionCopy(dict, "laterFeatures", id, resolved.category).name).join(", ") : undefined}
          badge="required"
          describedBy="features-missing"
          action={
            <div className="ms-auto flex flex-wrap items-center gap-2">
              {hasFeatures && <ClearButton dict={dict} label={dict.wizard.summaryFeatures} onClear={() => clearGroup(stepProps, "features", dict.wizard.summaryFeatures)} />}
              <Button type="button" variant="outline" size="sm" aria-label={`${dict.wizard.summaryEdit}: ${dict.wizard.summaryFeatures}`} onClick={onFeatures}>
                {dict.wizard.summaryEdit}
              </Button>
            </div>
          }
          emphasis
        >
          <p id="features-missing" role="status" className={hasFeatures ? "sr-only" : "text-xs font-medium text-warning"}>
            {hasFeatures ? "" : `${dict.wizard.choice.missingTitle}: ${dict.wizard.summaryFeatures}`}
          </p>
        </FieldGroup>
      )}
      <OptionFieldset step={stepProps} group="targets" path="targets" label={dict.wizard.targets.label} hint={dict.wizard.targets.hint}>
        {resolved.keyChoices.targets && resolved.targets.includes("mobile") && (
          <p className="text-[11.5px] leading-relaxed text-muted-foreground">{dict.wizard.targets.mobileNote}</p>
        )}
      </OptionFieldset>
      {question
        ? bar(
            <div role="group" aria-label={dict.wizard.replaceDescConfirm} className="grid gap-2 sm:flex sm:items-center sm:justify-between sm:gap-4">
              <p className="text-sm leading-relaxed">{dict.wizard.replaceDescConfirm}</p>
              <div className="flex shrink-0 flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" autoFocus data-replace-keep onClick={() => answerReplace(false)}>
                  {dict.wizard.replaceDescKeep}
                </Button>
                <Button type="button" onClick={() => answerReplace(true)}>
                  {dict.wizard.replaceDescReplace}
                </Button>
              </div>
            </div>,
          )
        : continueFooter()}
    </>
  );
}
