"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Loader2, Rocket } from "lucide-react";
import { FeaturePickerDialog } from "@/components/new-project/feature-picker-dialog";
import {
  GITHUB_CHOICE_DEFAULT,
  GithubChoice,
  type GithubChoiceValue,
  connectProjectRepo,
  shouldWarnGithubEmpty,
  wantsGithubConnect,
} from "@/components/new-project/github-choice";
import { InfoButton, InfoPanel, type InfoControl } from "@/components/new-project/info-panel";
import { LayoutPicker } from "@/components/new-project/layout-picker";
import { replaceQuestion, templateChangeAction } from "@/components/new-project/preset";
import { useMinWidth } from "@/components/new-project/use-min-width";
import { ThemePicker, type ThemeValue } from "@/components/new-project/theme-picker";
import { StepColumns } from "@/components/new-project/step-columns";
import { createProjectErrorText } from "@/components/new-project/create-error";
import { ThemePreview } from "@/components/new-project/theme-preview";
import { filterTypeCards, noMatchReason, typeSearchText } from "@/components/new-project/type-filter";
import { TypeSkeleton } from "@/components/new-project/type-skeleton";
import { CategoryIcon } from "@/components/site-art/category-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { csrfFetch } from "@/lib/csrf-client";
import { patErrorText } from "@/lib/github-connection";
import { fmt } from "@/lib/format";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { submittedLayout, type LayoutId } from "@/lib/layout-styles";
import { SHELF_ORDER, categoryForTemplate, type ShelfId } from "@/lib/site-categories";
import { templatesFor } from "@/lib/site-templates";
import { SITE_THEMES, themeForType } from "@/lib/site-themes";
import { cn } from "@/lib/utils";
import { infoContent, infoKey, rowEnd, type InfoItem } from "@/lib/wizard-info";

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

type Step = 1 | 2 | 3;

export function NewProjectDialog({
  dict,
  help,
  lang,
}: {
  dict: Dictionary;
  help: WizardHelp;
  lang: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [template, setTemplate] = useState<string | null>(null);
  const [features, setFeatures] = useState<string[] | null>(null);
  /** Template code whose feature pop-up is open; the type only changes on Setuju. */
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  /** Site type waiting for the user to decide whether its preset replaces their edited text. */
  const [replaceAsk, setReplaceAsk] = useState<string | null>(null);
  const [githubWarned, setGithubWarned] = useState(false);
  const [theme, setTheme] = useState<ThemeValue>({ themeId: SITE_THEMES[0].id, paletteId: SITE_THEMES[0].palettes[0].id });
  const [themePicked, setThemePicked] = useState(false);
  const [layoutId, setLayoutId] = useState<LayoutId>("auto");
  const [name, setName] = useState("");
  const [outputLanguage, setOutputLanguage] = useState(lang === "id" ? "id" : "en");
  const [description, setDescription] = useState("");
  const [requirements, setRequirements] = useState("");
  const [uiPreferences, setUiPreferences] = useState("");
  const [pat, setPat] = useState("");
  const [githubStatus, setGithubStatus] = useState<{ connected: boolean; username: string | null } | null>(null);
  const [githubChoice, setGithubChoice] = useState<GithubChoiceValue>(GITHUB_CHOICE_DEFAULT);
  const [githubWarning, setGithubWarning] = useState<{ projectId: string; message: string } | null>(null);
  const [typeQuery, setTypeQuery] = useState("");
  const [typeShelf, setTypeShelf] = useState<ShelfId | null>(null);
  const typeSearchId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  /** Item whose info panel the user opened; on step 2 the chosen theme shows when none is. */
  const [info, setInfo] = useState<InfoItem | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const panelStart = useRef<HTMLDivElement>(null);
  const panelId = `${useId()}-info`;
  const wide = useMinWidth(1024);
  const sm = useMinWidth(640);
  const openKey = info ? infoKey(info) : null;

  // Keyboard and screen-reader users land on the new step's heading, not on <body>.
  useEffect(() => {
    if (moved.current) headingRef.current?.focus();
  }, [step]);

  // The GitHub box says whether a token is already stored, by the same rule as Settings.
  useEffect(() => {
    if (step !== 3 || githubStatus) return;
    let cancelled = false;
    fetch("/api/user/github")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { connected?: boolean; username?: string | null } | null) => {
        if (!cancelled && data) setGithubStatus({ connected: Boolean(data.connected), username: data.username ?? null });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [step, githubStatus]);

  // Bring the panel's start (title and primary button) into view, scrolling only as far as needed.
  useEffect(() => {
    if (!openKey) return;
    panelStart.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [openKey]);

  function go(next: Step) {
    moved.current = true;
    setError(null);
    setReplaceAsk(null);
    setInfo(null);
    setStep(next);
  }

  function openInfo(item: InfoItem, el: HTMLElement) {
    trigger.current = el;
    // A replace question belongs to the type that raised it, not to the card opened now.
    if (item.kind === "type" && item.code !== replaceAsk) setReplaceAsk(null);
    setInfo(item);
  }

  function closeInfo() {
    // A filter may have remounted the trigger (its new copy is marked expanded) or hidden it (then the search box or the group's pressed chip).
    const el = trigger.current?.isConnected
      ? trigger.current
      : (document.querySelector<HTMLElement>(`[aria-controls="${panelId}"][aria-expanded="true"]`) ??
        (info?.kind === "type"
          ? document.getElementById(typeSearchId)
          : info?.kind === "theme" || info?.kind === "layout"
            ? document.querySelector<HTMLElement>(`[data-info-fallback="${info.kind}"] [aria-pressed="true"]`)
            : null));
    setInfo(null);
    el?.focus();
  }

  const infoControl: InfoControl = {
    openKey,
    panelId,
    label: (name) => fmt(help.ui.infoFor, { name }),
    open: openInfo,
    close: closeInfo,
  };

  function presetFor(code: string) {
    const preset = TEMPLATES.find((t) => t.code === code);
    return {
      description: preset?.desc ? dict.dashboard[preset.desc] : "",
      requirements: preset?.req ? dict.dashboard[preset.req] : "",
    };
  }

  function applyPreset(code: string) {
    const preset = presetFor(code);
    setDescription(preset.description);
    setRequirements(preset.requirements);
  }

  function chooseTemplate(code: string, picked: string[] | null) {
    // Re-picking the same type keeps what the user already typed.
    const action = templateChangeAction(
      template,
      code,
      { description, requirements },
      template === null ? null : presetFor(template),
    );
    setTemplate(code);
    setFeatures(picked);
    // Follow the type until the user picks a theme; an explicit choice is never overridden.
    if (!themePicked) setTheme(themeForType(categoryForTemplate(code)?.id ?? null));
    if (action === "ask") {
      // Never overwrite typed text silently: stay on step 1 and ask inline.
      setReplaceAsk(code);
      return;
    }
    if (action === "apply") applyPreset(code);
    go(2);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Enter in a field of step 1 or 2 (type search) submits the form implicitly; only step 3 creates.
    if (step !== 3 || !template) return;
    if (shouldWarnGithubEmpty(githubChoice, githubWarned)) {
      setGithubWarned(true);
      document.getElementById("githubExistingRepo")?.focus();
      return;
    }
    setLoading(true);
    setError(null);

    // Validate the optional token before creating the project so a bad token
    // cannot leave a project behind without the repo push it was meant for.
    if (pat.trim()) {
      try {
        const gh = await csrfFetch("/api/user/github", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pat: pat.trim() }),
        });
        if (!gh.ok) {
          const data = (await gh.json().catch(() => null)) as { code?: string } | null;
          setError(patErrorText(data?.code, dict));
          setLoading(false);
          return;
        }
      } catch {
        setError(dict.settings.githubPatUnreachable);
        setLoading(false);
        return;
      }
    }

    try {
      const res = await csrfFetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description: description.trim(),
          template,
          scopeRequirements: requirements.trim(),
          uiPreferences: uiPreferences.trim(),
          outputLanguage,
          features: template === "custom" ? null : features,
          theme: { ...theme, layoutId: submittedLayout(category?.id ?? null, layoutId) },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { project?: { id: string } };
      if (!res.ok || !data.project) {
        setError(createProjectErrorText(res.status, dict));
        return;
      }
      // The project already exists here: a GitHub failure only warns, it never undoes the project.
      if (wantsGithubConnect(githubChoice)) {
        const githubError = await connectProjectRepo(data.project.id, githubChoice, dict);
        if (githubError) {
          setGithubWarning({
            projectId: data.project.id,
            message: dict.dashboard.githubRepoFailed.replace("{error}", githubError),
          });
          return;
        }
      }
      router.push(`/${lang}/studio/${data.project.id}/analysis`);
    } catch {
      setError(dict.dashboard.failedCreateProject);
    } finally {
      setLoading(false);
    }
  }

  const stepNames = [dict.wizard.stepType, dict.wizard.stepTheme, dict.wizard.stepDetails];
  const headings = [dict.wizard.typeTitle, dict.wizard.themeTitle, dict.wizard.stepDetails];
  const category = categoryForTemplate(template);
  const pendingCategory = categoryForTemplate(pendingCode)?.id ?? null;
  const typeText = (t: (typeof TEMPLATES)[number]) => typeSearchText(t.code, dict.dashboard[t.label], t.desc ? dict.dashboard[t.desc] : "", dict);
  const visibleTypes = filterTypeCards(TEMPLATES, typeShelf, typeQuery, typeText);
  const typeMatches = visibleTypes.filter((t) => t.code !== "custom").length;
  const missReason = noMatchReason(TEMPLATES, typeShelf, typeQuery, typeText);
  // The selected card: the one whose panel is open, else the agreed type.
  const picked = info?.kind === "type" ? info.code : template;
  const question = replaceQuestion(replaceAsk, picked, template);
  const hiddenPick = picked && !visibleTypes.some((t) => t.code === picked) ? TEMPLATES.find((t) => t.code === picked) : undefined;
  const clearTypeFilter = () => {
    setTypeQuery("");
    setTypeShelf(null);
    // The clear button unmounts; keep focus in the search box instead of dropping it on <body>.
    document.getElementById(typeSearchId)?.focus();
  };
  const shownInfo: InfoItem | null = info ?? (step === 2 ? { kind: "theme", themeId: theme.themeId } : null);
  const content = shownInfo && infoContent(shownInfo, dict, help, lang);
  const typeAction = info?.kind === "type" && (
    <Button
      type="button"
      className="justify-self-start"
      onClick={() => (categoryForTemplate(info.code) ? setPendingCode(info.code) : chooseTemplate("custom", null))}
    >
      {categoryForTemplate(info.code) ? help.ui.chooseFeatures : help.ui.customNext} <ArrowRight className="size-4" aria-hidden="true" />
    </Button>
  );
  const panel = content && (
    <InfoPanel
      id={panelId}
      content={content}
      closeLabel={help.ui.close}
      onClose={info ? closeInfo : undefined}
      action={typeAction || undefined}
      startRef={panelStart}
      contained={wide}
    />
  );
  // Below lg the type panel opens after the chosen card's row (1 column, 2 from sm); a card hidden by the filter leaves it at the top.
  const typeIndex = info?.kind === "type" ? visibleTypes.findIndex((t) => t.code === info.code) : -1;
  const panelAt = wide || info?.kind !== "type" ? null : typeIndex < 0 ? "top" : rowEnd(typeIndex, sm ? 2 : 1, visibleTypes.length);
  const inlinePanel = !wide && info ? panel : undefined;

  return (
    <div className="fuse-framed-shell">
      <div className="fuse-framed-inner p-6 sm:p-8">
        <form onSubmit={onSubmit} className="flex flex-col gap-6">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs" aria-label={fmt(dict.wizard.steps, { n: step })}>
            {stepNames.map((label, i) => {
              const n = (i + 1) as Step;
              const current = n === step;
              return (
                <li key={label} className="flex items-center gap-2" aria-current={current ? "step" : undefined}>
                  {i > 0 && <span aria-hidden="true" className="text-muted-foreground">·</span>}
                  <span
                    className={cn(
                      "flex items-center gap-1.5 rounded-md px-2 py-1 font-medium",
                      current ? "bg-[var(--accent-soft)] text-foreground ring-1 ring-inset ring-[var(--accent-ring)]" : "text-muted-foreground",
                    )}
                  >
                    <span className="font-mono tabular-nums">{n}</span> {label}
                  </span>
                </li>
              );
            })}
          </ol>

          <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold leading-snug focus:outline-none">
            {headings[step - 1]}
          </h2>
          <p aria-live="polite" className="sr-only">{info ? content?.title : ""}</p>

          {step === 1 && (
            <>
              <StepColumns aside={wide && info ? panel : undefined}>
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
                  <p aria-live="polite" className="text-xs text-muted-foreground">{fmt(dict.wizard.typeCount, { n: typeMatches })}</p>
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
              <div className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2", wide && info ? "lg:grid-cols-2 xl:grid-cols-3" : "lg:grid-cols-3 xl:grid-cols-4")}>
                {panelAt === "top" && <div className="col-span-full">{panel}</div>}
                {visibleTypes.map((t, i) => {
                  const active = picked === t.code;
                  const open = info?.kind === "type" && info.code === t.code;
                  const cat = categoryForTemplate(t.code);
                  const photo = cat ? templatesFor(cat.id)[0] : undefined;
                  return (
                    <Fragment key={t.code}>
                    <button
                      type="button"
                      data-type-card={t.code}
                      aria-pressed={active}
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={(e) => openInfo({ kind: "type", code: t.code, name: dict.dashboard[t.label] }, e.currentTarget)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape" && open) {
                          e.stopPropagation();
                          closeInfo();
                        }
                      }}
                      className={cn(
                        "group flex flex-col overflow-hidden rounded-xl border text-left transition-[border-color,background-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "border-[var(--accent-mid)] bg-[var(--accent-soft)] ring-1 ring-inset ring-[var(--accent-ring)] shadow-[0_10px_24px_-16px_var(--fuse-glow)]"
                          : "border-[var(--border-subtle)] bg-[var(--surface-inset)] shadow-[var(--fuse-sheen,none)] hover:border-[var(--border-strong)] hover:shadow-[var(--fuse-shadow-soft)]",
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
                    {panelAt === i && <div className="col-span-full">{panel}</div>}
                    </Fragment>
                  );
                })}
              </div>
              </StepColumns>
              {/* Always mounted so the question is announced when it appears. */}
              <p role="status" className="sr-only">{question ? dict.wizard.replaceDescConfirm : ""}</p>
              {question && (
                <div role="group" aria-label={dict.wizard.replaceDescConfirm} className="grid gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-sub)]/60 p-4">
                  <p className="text-sm leading-relaxed">{dict.wizard.replaceDescConfirm}</p>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      autoFocus
                      onClick={() => go(2)}
                    >
                      {dict.wizard.replaceDescKeep}
                    </Button>
                    <Button
                      type="button"
                      onClick={() => {
                        applyPreset(question);
                        go(2);
                      }}
                    >
                      {dict.wizard.replaceDescReplace}
                    </Button>
                  </div>
                </div>
              )}
              {template && !question && picked === template && (
                <div className="flex justify-end">
                  <Button type="button" onClick={() => go(2)}>
                    {dict.wizard.next} <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <StepColumns
                aside={
                  <div className="grid min-h-0 gap-3 lg:grid-rows-[auto_minmax(0,1fr)]">
                    <ThemePreview
                      dict={dict}
                      category={category?.id ?? null}
                      themeId={theme.themeId}
                      paletteId={theme.paletteId}
                      layoutId={layoutId}
                    />
                    {wide || !info ? panel : null}
                  </div>
                }
              >
                <ThemePicker
                  dict={dict}
                  category={category?.id ?? null}
                  value={theme}
                  onChange={(v) => {
                    setThemePicked(true);
                    setTheme(v);
                    setInfo(null);
                  }}
                  info={infoControl}
                  panel={inlinePanel}
                />
                <LayoutPicker
                  dict={dict}
                  category={category?.id ?? null}
                  value={layoutId}
                  onChange={setLayoutId}
                  info={infoControl}
                  panel={inlinePanel}
                />
              </StepColumns>
              <div className="flex justify-between gap-2">
                <Button type="button" variant="ghost" onClick={() => go(1)}>
                  <ArrowLeft className="size-4" aria-hidden="true" /> {dict.wizard.back}
                </Button>
                <Button type="button" onClick={() => go(3)}>
                  {dict.wizard.next} <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <StepColumns aside={wide && info ? panel : undefined}>
              <div className="grid gap-4 sm:grid-cols-[1.35fr_1fr] sm:items-start">
                <div className="grid gap-2">
                  <Label htmlFor="name">{dict.dashboard.name}</Label>
                  <Input
                    id="name"
                    name="name"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={dict.dashboard.phName}
                  />
                </div>

                <div className="grid gap-2">
                  <div className="flex items-center gap-1.5">
                    <Label htmlFor="outputLanguage">{dict.dashboard.contentLanguage}</Label>
                    <InfoButton info={infoControl} item={{ kind: "language" }} name={dict.dashboard.contentLanguage} />
                  </div>
                  <Select name="outputLanguage" value={outputLanguage} onValueChange={setOutputLanguage}>
                    <SelectTrigger id="outputLanguage">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(dict.dashboard.languages).map(([code, label]) => (
                        <SelectItem key={code} value={code}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs leading-relaxed text-muted-foreground">{dict.dashboard.contentLanguageHint}</p>
                </div>
              </div>
              {info?.kind === "language" && inlinePanel}

              <div className="grid gap-2">
                <Label htmlFor="description">{dict.dashboard.description}</Label>
                <Textarea
                  id="description"
                  name="description"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={dict.dashboard.phDescription}
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="uiPreferences">{dict.dashboard.uiPreferences}</Label>
                <Textarea
                  id="uiPreferences"
                  name="uiPreferences"
                  rows={2}
                  value={uiPreferences}
                  onChange={(e) => setUiPreferences(e.target.value)}
                  placeholder={dict.dashboard.phUiPreferences}
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="scopeRequirements">{dict.dashboard.requirements}</Label>
                <Textarea
                  id="scopeRequirements"
                  name="scopeRequirements"
                  rows={4}
                  value={requirements}
                  onChange={(e) => setRequirements(e.target.value)}
                  placeholder={dict.dashboard.phRequirements}
                />
              </div>

              <div className="grid gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-sub)]/60 p-4">
                <p className="text-xs font-semibold">{dict.dashboard.githubConnectTitle}</p>
                {githubStatus?.connected ? (
                  <p className="text-[11px] text-muted-foreground">
                    {dict.deliverables.githubConnectedAs.replace("{username}", githubStatus.username ?? "")}
                  </p>
                ) : githubStatus?.username ? (
                  <p className="text-[11px] text-warning">
                    {dict.deliverables.githubNeedsToken.replace("{username}", githubStatus.username)}
                  </p>
                ) : null}
                <Label htmlFor="githubPat" className="text-xs">{dict.dashboard.githubPat}</Label>
                <Input
                  id="githubPat"
                  type="password"
                  autoComplete="new-password"
                  value={pat}
                  onChange={(e) => setPat(e.target.value)}
                />
                <p className="text-[11px] text-muted-foreground">{dict.dashboard.githubPatHint}</p>
                <div className="border-t border-[var(--border-subtle)] pt-3">
                  <GithubChoice dict={dict} value={githubChoice} onChange={setGithubChoice} emptyHint={githubWarned} info={infoControl} />
                </div>
              </div>
              {info?.kind === "github" && inlinePanel}
              </StepColumns>

              {error && (
                <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {error}
                </p>
              )}

              {githubWarning ? (
                <div className="grid gap-3">
                  <p role="alert" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
                    {githubWarning.message}
                  </p>
                  <Button
                    type="button"
                    size="lg"
                    className="w-full"
                    onClick={() => router.push(`/${lang}/studio/${githubWarning.projectId}/analysis`)}
                  >
                    {dict.dashboard.githubRepoContinue}
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                  <Button type="button" variant="ghost" size="lg" onClick={() => go(2)} disabled={loading}>
                    <ArrowLeft className="size-4" aria-hidden="true" /> {dict.wizard.back}
                  </Button>
                  <Button type="submit" disabled={loading} size="lg" className="sm:min-w-48">
                    {loading ? <Loader2 className="animate-spin" /> : <Rocket className="size-4" aria-hidden="true" />}
                    {dict.wizard.createProject}
                  </Button>
                </div>
              )}
            </>
          )}
        </form>
      </div>

      <FeaturePickerDialog
        dict={dict}
        help={help}
        category={pendingCategory}
        initial={pendingCode === template ? features : null}
        open={pendingCode !== null}
        onOpenChange={(open) => {
          if (!open) setPendingCode(null);
        }}
        onAgree={(ids) => {
          if (pendingCode) chooseTemplate(pendingCode, ids);
          setPendingCode(null);
        }}
      />
    </div>
  );
}
