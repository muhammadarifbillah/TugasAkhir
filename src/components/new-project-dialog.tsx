"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, CircleAlert, Loader2, Rocket, X } from "lucide-react";
import { DesignStep } from "@/components/new-project/design-step";
import { DetailStep } from "@/components/new-project/detail-step";
import { FeaturePickerDialog } from "@/components/new-project/feature-picker-dialog";
import {
  GITHUB_CHOICE_DEFAULT,
  GithubChoice,
  type GithubChoiceValue,
  connectProjectRepo,
  shouldWarnGithubEmpty,
  wantsGithubConnect,
} from "@/components/new-project/github-choice";
import { InfoPopover, type InfoControl } from "@/components/new-project/info-panel";
import { LayoutPicker } from "@/components/new-project/layout-picker";
import { NeedsStep } from "@/components/new-project/needs-step";
import { FieldGroup, OptionFieldset, StepAdjustments, type WizardStepProps } from "@/components/new-project/option-group";
import { ChoiceBadgeTag } from "@/components/new-project/option-card";
import { OptionPreview } from "@/components/new-project/option-preview";
import { SecurityStep } from "@/components/new-project/security-step";
import { UxStep } from "@/components/new-project/ux-step";
import { replaceQuestion, templateChangeAction } from "@/components/new-project/preset";
import { ThemePicker } from "@/components/new-project/theme-picker";
import { StepColumns } from "@/components/new-project/step-columns";
import { createProjectErrorText } from "@/components/new-project/create-error";
import { ThemePreview } from "@/components/new-project/theme-preview";
import { filterTypeCards, noMatchReason, typeSearchText } from "@/components/new-project/type-filter";
import { TypeSkeleton } from "@/components/new-project/type-skeleton";
import { CategoryIcon } from "@/components/site-art/category-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { csrfFetch } from "@/lib/csrf-client";
import { patErrorText } from "@/lib/github-connection";
import { fmt } from "@/lib/format";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { SHELF_ORDER, categoryForTemplate, type ShelfId } from "@/lib/site-categories";
import { templatesFor } from "@/lib/site-templates";
import { cn } from "@/lib/utils";
import { clearDraft, loadDraft, saveDraft, type WizardDraft } from "@/lib/wizard-draft";
import { infoContent, infoKey, type InfoItem } from "@/lib/wizard-info";
import {
  missingFields,
  overridesFromSaved,
  previewContext,
  resolveWizard,
  withOverride,
  type WizardOverrides,
  type WizardStep,
} from "@/lib/wizard-model";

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

/** Back and Next, with what concerns them; on phones a solid bar as wide as the frame that stays in view. */
const footerBar =
  "grid gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:-mx-6 max-sm:border-t max-sm:border-[var(--border-subtle)] max-sm:bg-[var(--surface-card)] max-sm:px-6 max-sm:py-2 max-sm:pb-[max(0.5rem,env(safe-area-inset-bottom))]";
/** With the notice about a reset it stays in view on every screen: the cards that cause it are far above. */
const pinnedBar =
  "sm:sticky sm:bottom-0 sm:z-10 sm:-mx-8 sm:border-t sm:border-[var(--border-subtle)] sm:bg-[var(--surface-card)] sm:px-8 sm:py-3";

const ALL_STEPS: WizardStep[] = [1, 2, 3, 4, 5, 6, 7];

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
function lastChoicesOverrides(last: LastChoices): WizardOverrides {
  const next = overridesFromSaved({ ...last, name: null, description: null, scopeRequirements: null, idea: null });
  if (next.design) next.design = { ...next.design, brand: { logo: next.design.brand?.logo } };
  if (next.security) {
    const controls = Object.fromEntries(Object.entries(next.security.controls ?? {}).filter(([, choice]) => choice !== "waived"));
    next.security = { ...next.security, controls, aiNotes: undefined };
  }
  return next;
}

const focusField = (path: string) => document.querySelector<HTMLElement>(`[data-field="${path}"]`)?.focus();

/** For its buttons that disappear once pressed: focus stays in the bar instead of falling to <body>. */
const focusFooter = () => document.querySelector<HTMLElement>("[data-wizard-footer]")?.focus();

const noopSubscribe = () => () => {};
const hydratedSnapshot = () => true;
const serverSnapshot = () => false;

export function NewProjectDialog({
  dict,
  help,
  lang,
  userId,
  lastChoices,
}: {
  dict: Dictionary;
  help: WizardHelp;
  lang: string;
  userId?: string;
  lastChoices?: LastChoices | null;
}) {
  const router = useRouter();
  const [step, setStep] = useState<WizardStep>(1);
  const [visited, setVisited] = useState<number[]>([1]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Only what the user chose; every value shown or sent comes from `resolved`. */
  const [overrides, setOverrides] = useState<WizardOverrides>({});
  const outputLanguage = lang === "id" ? "id" : "en";
  const resolved = useMemo(() => resolveWizard(overrides, dict, { outputLanguage }), [overrides, dict, outputLanguage]);
  const { template, category, payload } = resolved;
  /** Template code whose feature pop-up is open; the type only changes on Setuju. */
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  /** Site type waiting for the user to decide whether its preset replaces their edited text. */
  const [replaceAsk, setReplaceAsk] = useState<string | null>(null);
  /** The choices before another type reset steps 3 to 6, while that can be taken back. */
  const [beforeReset, setBeforeReset] = useState<WizardOverrides | null>(null);
  const [resetUndone, setResetUndone] = useState(false);
  const [githubWarned, setGithubWarned] = useState(false);
  const hydrated = useSyncExternalStore(noopSubscribe, hydratedSnapshot, serverSnapshot);
  const initialDraft = useMemo(() => (hydrated && userId ? loadDraft(userId) : null), [hydrated, userId]);
  const [draftDismissed, setDraftDismissed] = useState(false);
  const draftAvailable = draftDismissed ? null : initialDraft;
  const [pat, setPat] = useState("");
  const [githubStatus, setGithubStatus] = useState<{ connected: boolean; username: string | null } | null>(null);
  const [githubChoice, setGithubChoice] = useState<GithubChoiceValue>(GITHUB_CHOICE_DEFAULT);
  const [githubWarning, setGithubWarning] = useState<{ projectId: string; message: string } | null>(null);
  const [typeQuery, setTypeQuery] = useState("");
  const [typeShelf, setTypeShelf] = useState<ShelfId | null>(null);
  const typeSearchId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  /** The last click put something else on the page. */
  const swapped = useRef(false);
  const swappedAt = useRef(0);
  const submitting = useRef(false);
  const submitted = useRef(false);
  /** Item whose explanation popover is open. */
  const [info, setInfo] = useState<InfoItem | null>(null);
  const [infoAnchor, setInfoAnchor] = useState<HTMLElement | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const panelId = `${useId()}-info`;
  const openKey = info ? infoKey(info) : null;

  // Keyboard and screen-reader users land on the new step's heading, not on <body>.
  useEffect(() => {
    if (moved.current) headingRef.current?.focus();
  }, [step]);

  // Everything that puts other content in the place of what was pressed: another step, a draft that goes on or is thrown
  // away, the choices of the last project, an answer to the notice about a reset or to the question about the texts, and
  // the feature list, which opens and closes over the cards.
  useEffect(() => {
    swapped.current = true;
    swappedAt.current = performance.now();
  }, [step, draftDismissed, beforeReset, replaceAsk, pendingCode]);

  // The rest of a double click falls on whatever is there by then: it must not choose, create, or lead away. On the
  // window, because that can be anywhere on the page. A new click starts with the count 1, one with the keyboard has 0;
  // some browsers do not count taps, so there it is a second one at the same place, less than half a second after the change.
  useEffect(() => {
    let tap = false;
    let last = { x: 0, y: 0 };
    const onPointer = (e: PointerEvent) => {
      tap = e.pointerType === "touch" || e.pointerType === "pen";
    };
    const onMouse = (e: MouseEvent) => {
      const tappedAgain = tap && e.timeStamp - swappedAt.current < 500 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 24;
      if (swapped.current && (e.detail > 1 || tappedAgain)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      swapped.current = false;
      if (e.type === "click") last = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("mousedown", onMouse, true);
    window.addEventListener("click", onMouse, true);
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("mousedown", onMouse, true);
      window.removeEventListener("click", onMouse, true);
    };
  }, []);

  // On a wide screen the footer can be out of view when Enter submits.
  useEffect(() => {
    if (error || githubWarning) document.querySelector("[data-wizard-alert]")?.scrollIntoView({ block: "nearest" });
    // The button that was pressed is gone by now.
    if (githubWarning) focusFooter();
  }, [error, githubWarning]);

  // The GitHub box says whether a token is already stored, by the same rule as Settings.
  useEffect(() => {
    if (step !== 7 || githubStatus) return;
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

  const hasInput = Object.values(overrides).some((value) => value !== undefined);

  // Autosave the wizard (never the GitHub token) 500 ms after a change.
  useEffect(() => {
    if (!userId || !hydrated || draftAvailable || loading || !hasInput || submitted.current) return;
    const t = setTimeout(() => {
      if (submitted.current) return;
      saveDraft(userId, { step, overrides, visited });
    }, 500);
    return () => clearTimeout(t);
  }, [userId, hydrated, draftAvailable, loading, hasInput, step, overrides, visited]);

  // Warn before leaving with unsaved choices; released once the project exists.
  useEffect(() => {
    if (!hasInput) return;
    const handler = (e: BeforeUnloadEvent) => {
      if (submitted.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasInput]);

  function go(next: WizardStep, seen: readonly number[] = visited) {
    moved.current = true;
    setError(null);
    setReplaceAsk(null);
    setBeforeReset(null);
    setResetUndone(false);
    dismissInfo();
    setVisited([...new Set([...seen, step, next])].sort((a, b) => a - b));
    setStep(next);
    // The effect on `step` does not run when a draft reopens the step already shown.
    if (next === step) headingRef.current?.focus();
  }

  function goOn() {
    const [open] = missingFields(resolved, step, dict);
    if (open) focusField(open.path);
    else go((step + 1) as WizardStep);
  }

  function resumeDraft(d: WizardDraft) {
    setOverrides(d.overrides);
    setDraftDismissed(true);
    go(d.step as WizardStep, [1, ...(d.visited ?? [])]);
  }

  function discardDraft() {
    if (userId) clearDraft(userId);
    setDraftDismissed(true);
    headingRef.current?.focus();
  }

  function applyLastChoices() {
    if (!lastChoices) return;
    setOverrides(lastChoicesOverrides(lastChoices));
    go(7, ALL_STEPS);
  }

  function openInfo(item: InfoItem, el: HTMLElement) {
    trigger.current = el;
    // A replace question belongs to the type that raised it, not to the card opened now.
    if (item.kind === "type" && item.code !== replaceAsk) setReplaceAsk(null);
    setInfoAnchor(el);
    setInfo(item);
  }

  /** Where focus goes when the trigger itself is gone: the search box, the pressed option, or the question the option belongs to. */
  function infoFallback(): HTMLElement | null {
    switch (info?.kind) {
      case "type":
        return document.getElementById(typeSearchId);
      case "theme":
      case "layout":
        return document.querySelector(`[data-info-fallback="${info.kind}"] [aria-pressed="true"]`);
      case "palette":
        return document.querySelector('[data-info-fallback="theme"] [aria-pressed="true"]');
      case "option":
        return document.querySelector(`[data-preview^="${info.group}:"]`)?.closest<HTMLElement>("[data-field]") ?? null;
      case "stackPreset":
        return document.querySelector('[data-field="needs.stack.mode"]');
      case "control":
        return document.querySelector('[data-field="security.controls"]');
      default:
        return null;
    }
  }

  function closeInfo() {
    // A filter may have remounted the trigger: its new copy is marked expanded.
    const el = trigger.current?.isConnected
      ? trigger.current
      : (document.querySelector<HTMLElement>(`[aria-controls="${panelId}"][aria-expanded="true"]`) ?? infoFallback());
    setInfo(null);
    setInfoAnchor(null);
    el?.focus();
  }

  function dismissInfo() {
    setInfo(null);
    setInfoAnchor(null);
  }

  const infoControl: InfoControl = {
    openKey,
    panelId,
    label: (name) => fmt(help.ui.infoFor, { name }),
    open: openInfo,
    close: closeInfo,
  };

  function presetFor(code: string | null) {
    const preset = TEMPLATES.find((t) => t.code === code);
    return {
      description: preset?.desc ? dict.dashboard[preset.desc] : "",
      requirements: preset?.req ? dict.dashboard[preset.req] : "",
    };
  }

  /** Hands both texts back to the site type. */
  function applyPreset() {
    setOverrides((prev) => ({ ...prev, description: undefined, requirements: undefined }));
  }

  function chooseTemplate(code: string, picked: string[] | null) {
    // Re-picking the same type keeps what the user already typed.
    const preset = presetFor(template);
    const action = templateChangeAction(
      template,
      code,
      { description: overrides.description ?? preset.description, requirements: overrides.requirements ?? preset.requirements },
      preset,
    );
    // Other features of the same type reset nothing: the resolver leaves out what no longer fits and says so.
    const retyped = template !== code;
    const chosen = Object.entries(resolved.meta).some(([path, { source }]) => source !== "auto" && /^(design|ux|needs|security)\./.test(path));
    if (retyped && chosen) setBeforeReset(overrides);
    setResetUndone(false);
    setOverrides((prev) => ({
      ...prev,
      template: code,
      features: picked ?? undefined,
      ...(retyped ? { design: undefined, ux: undefined, needs: undefined, security: undefined } : {}),
    }));
    if (action === "ask") {
      // Never overwrite typed text silently: stay on step 1 and ask inline.
      setReplaceAsk(code);
      return;
    }
    if (action === "apply") applyPreset();
  }

  /** Goes on once the replace question is answered, unless the platform or the reset still needs a look. */
  function answerReplace(replace: boolean) {
    if (replace) applyPreset();
    setReplaceAsk(null);
    if (beforeReset && resolved.missingByStep[1].length === 0) focusFooter();
    else goOn();
  }

  function undoReset() {
    // The platform is the only other choice on this step, and may have been made since.
    if (beforeReset) setOverrides((prev) => ({ ...beforeReset, targets: prev.targets }));
    setBeforeReset(null);
    setResetUndone(true);
    setReplaceAsk(null);
    focusFooter();
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Enter in a field of steps 1-6 does not create a project.
    if (step !== 7 || submitting.current || submitted.current) return;
    if (!payload) {
      focusField("details.missing");
      return;
    }
    if (shouldWarnGithubEmpty(githubChoice, githubWarned)) {
      setGithubWarned(true);
      document.getElementById("githubExistingRepo")?.focus();
      return;
    }
    submitting.current = true;
    setLoading(true);
    setError(null);
    const stop = () => {
      submitting.current = false;
      setLoading(false);
    };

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
          stop();
          return;
        }
      } catch {
        setError(dict.settings.githubPatUnreachable);
        stop();
        return;
      }
    }

    try {
      const res = await csrfFetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { project?: { id: string }; code?: string };
      if (data.code === "PROMPT_REJECTED") {
        setError(dict.studio.promptRejected);
        stop();
        return;
      }
      if (!res.ok || !data.project) {
        setError(createProjectErrorText(res.status, dict));
        stop();
        return;
      }
      submitted.current = true;
      if (userId) clearDraft(userId);
      // The project already exists here: a GitHub failure only warns, it never undoes the project.
      if (wantsGithubConnect(githubChoice)) {
        const githubError = await connectProjectRepo(data.project.id, githubChoice, dict);
        if (githubError) {
          setGithubWarning({
            projectId: data.project.id,
            message: dict.dashboard.githubRepoFailed.replace("{error}", githubError),
          });
          stop();
          return;
        }
      }
      // Still busy: the page stays here until the studio has loaded.
      router.push(`/${lang}/studio/${data.project.id}/analysis`);
    } catch {
      setError(dict.dashboard.failedCreateProject);
      stop();
    }
  }

  const stepNames = [
    dict.wizard.stepType,
    dict.wizard.stepTheme,
    dict.wizard.stepDesign,
    dict.wizard.stepUx,
    dict.wizard.stepNeeds,
    dict.wizard.stepSecurity,
    dict.wizard.stepDetails,
  ];
  const headings = [
    dict.wizard.typeTitle,
    dict.wizard.themeTitle,
    dict.wizard.designTitle,
    dict.wizard.uxTitle,
    dict.wizard.needsTitle,
    dict.wizard.securityTitle,
    dict.wizard.stepDetails,
  ];
  const pendingCategory = categoryForTemplate(pendingCode)?.id ?? null;
  const typeText = (t: (typeof TEMPLATES)[number]) => typeSearchText(t.code, dict.dashboard[t.label], t.desc ? dict.dashboard[t.desc] : "", dict);
  const visibleTypes = filterTypeCards(TEMPLATES, typeShelf, typeQuery, typeText);
  const typeMatches = visibleTypes.filter((t) => t.code !== "custom").length;
  const missReason = noMatchReason(TEMPLATES, typeShelf, typeQuery, typeText);
  // The selected card: the one whose explanation is open, else the agreed type.
  const picked = info?.kind === "type" ? info.code : template;
  const question = replaceQuestion(replaceAsk, picked, template);
  const hiddenPick = picked && !visibleTypes.some((t) => t.code === picked) ? TEMPLATES.find((t) => t.code === picked) : undefined;
  const clearTypeFilter = () => {
    setTypeQuery("");
    setTypeShelf(null);
    // The clear button unmounts; keep focus in the search box instead of dropping it on <body>.
    document.getElementById(typeSearchId)?.focus();
  };
  const context = previewContext(resolved);
  const content = info && infoContent(info, dict, help, lang, context);
  const chooseType = (code: string) => {
    // Hand focus back to the type card before the popover unmounts, so the feature dialog can return it there.
    const card = document.querySelector<HTMLElement>(`[data-type-card="${code}"]`);
    card?.focus();
    setInfo(null);
    setInfoAnchor(null);
    if (categoryForTemplate(code)) setPendingCode(code);
    else chooseTemplate("custom", null);
  };
  const typeAction = info?.kind === "type" && (
    <Button type="button" className="justify-self-start" onClick={() => chooseType(info.code)}>
      {categoryForTemplate(info.code) ? help.ui.chooseFeatures : help.ui.customNext} <ArrowRight className="size-4" aria-hidden="true" />
    </Button>
  );

  const stepProps: WizardStepProps = { dict, help, info: infoControl, resolved, overrides, onChange: setOverrides };
  const missingText = (steps: readonly WizardStep[], title = dict.wizard.choice.missingTitle) => {
    const labels = steps.flatMap((n) => missingFields(resolved, n, dict)).map((field) => field.label);
    return labels.length > 0 ? `${title}: ${labels.join(", ")}` : "";
  };
  const missing = step === 7 ? missingText(ALL_STEPS, dict.wizard.details.missingTitle) : missingText([step]);
  // Not `disabled`: the keyboard would skip the button, and the reason with it. Pressed, it leads to what is missing.
  const gate = { "aria-disabled": missing !== "", "aria-describedby": "wizard-missing" };
  const gateClass =
    "aria-disabled:cursor-not-allowed aria-disabled:border-[var(--border-strong)] aria-disabled:bg-secondary aria-disabled:text-muted-foreground aria-disabled:shadow-none aria-disabled:hover:bg-secondary";

  const bar = (children: ReactNode) => (
    <div
      data-wizard-footer={beforeReset ? "pinned" : ""}
      role="group"
      aria-label={dict.wizard.footerLabel}
      tabIndex={-1}
      className={cn(footerBar, beforeReset && pinnedBar)}
    >
      {step === 1 && (
        <div className={beforeReset ? "flex items-center gap-2 rounded-lg border border-[var(--accent-ring)] bg-[var(--accent-soft)] py-1 pl-3 pr-1 text-xs" : "sr-only"}>
          <p id="type-reset" role="status" className="min-w-0 flex-1 leading-snug">{beforeReset ? dict.wizard.typeReset : resetUndone ? dict.wizard.typeRestored : ""}</p>
          {beforeReset && (
            <>
              <Button type="button" id="type-reset-undo" variant="outline" size="sm" onClick={undoReset}>
                {dict.wizard.typeResetUndo}
              </Button>
              <Button
                type="button"
                id="type-reset-dismiss"
                variant="ghost"
                size="sm"
                className="px-2"
                aria-label={`${help.ui.close}: ${dict.wizard.typeReset}`}
                onClick={() => {
                  setBeforeReset(null);
                  focusFooter();
                }}
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </>
          )}
        </div>
      )}
      {error && (
        <p role="alert" data-wizard-alert className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive wrap-anywhere">
          {error}
        </p>
      )}
      {children}
    </div>
  );
  const footer = (forward: ReactNode) =>
    bar(
      githubWarning ? (
        <>
          <p role="alert" data-wizard-alert className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning wrap-anywhere">
            {githubWarning.message}
          </p>
          <Button type="button" size="lg" className="w-full" onClick={() => router.push(`/${lang}/studio/${githubWarning.projectId}/analysis`)}>
            {dict.dashboard.githubRepoContinue}
          </Button>
        </>
      ) : (
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          {step > 1 && (
            <Button type="button" variant="ghost" onClick={() => go((step - 1) as WizardStep)} disabled={loading}>
              <ArrowLeft className="size-4" aria-hidden="true" /> {dict.wizard.back}
            </Button>
          )}
          <div className="flex min-w-0 flex-col gap-2 sm:ml-auto sm:flex-row sm:items-center sm:justify-end sm:gap-3">
            <p id="wizard-missing" role="status" className={missing ? "text-xs font-medium leading-snug text-foreground sm:max-w-md sm:text-right" : "sr-only"}>
              {missing}
            </p>
            {forward}
          </div>
        </div>
      ),
    );
  const continueFooter = () =>
    footer(
      <Button type="button" data-wizard-next onClick={goOn} {...gate} className={cn("shrink-0", gateClass)}>
        {fmt(dict.wizard.nextTo, { step: stepNames[step] })} <ArrowRight className="size-4" aria-hidden="true" />
      </Button>,
    );

  const themePreview = (
    <ThemePreview
      dict={dict}
      category={category}
      themeId={context.themeDetail.theme.id}
      paletteId={context.themeDetail.palette.id}
      layoutId={resolved.layoutId}
      design={resolved.design}
      ux={resolved.ux}
      targets={resolved.targets}
      outputLanguage={resolved.outputLanguage}
    />
  );
  const adjustedAt = (...roots: string[]) => (
    <StepAdjustments dict={dict} resolved={resolved} adjustments={resolved.adjustments.filter(({ path }) => roots.includes(path.split(".")[0]))} />
  );

  return (
    <div data-wizard-step={step} className="fuse-framed-shell">
      <div className="fuse-framed-inner p-6 sm:p-8">
        {draftAvailable && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-sub)]/60 px-3 py-2 text-sm" role="status">
            <span className="grid min-w-0 gap-0.5 sm:max-w-xl">
              <span>{fmt(dict.wizard.draft.resume, { time: new Date(draftAvailable.savedAt).toLocaleString(lang === "id" ? "id-ID" : "en-US") })}</span>
              <span className="text-xs leading-relaxed text-muted-foreground">{dict.wizard.draft.unsaved}</span>
            </span>
            <div className="flex gap-2">
              <Button type="button" size="sm" onClick={() => resumeDraft(draftAvailable)}>
                {dict.wizard.draft.resumeButton}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={discardDraft}>
                {dict.wizard.draft.startNew}
              </Button>
            </div>
          </div>
        )}
        <form onSubmit={onSubmit} className="flex flex-col gap-6">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs" aria-label={fmt(dict.wizard.steps, { n: step })}>
            {stepNames.map((label, i) => {
              const n = (i + 1) as WizardStep;
              const current = n === step;
              const canVisit = !current && visited.includes(n);
              const open = missingText([n]);
              return (
                <li key={label} className="flex items-center gap-2" aria-current={current ? "step" : undefined}>
                  {i > 0 && <span aria-hidden="true" className="text-muted-foreground">·</span>}
                  {canVisit ? (
                    <button
                      type="button"
                      aria-label={[fmt(dict.wizard.backToStep, { n, name: label }), open].filter(Boolean).join(". ")}
                      onClick={() => go(n)}
                      className="flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-muted-foreground hover:bg-[var(--surface-sub)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {open ? <CircleAlert className="size-3 text-warning" aria-hidden="true" /> : <Check className="size-3" aria-hidden="true" />}
                      <span className="font-mono tabular-nums">{n}</span> {label}
                    </button>
                  ) : (
                    <span
                      className={cn(
                        "flex items-center gap-1.5 rounded-md px-2 py-1 font-medium",
                        current ? "bg-[var(--accent-soft)] text-foreground ring-1 ring-inset ring-[var(--accent-ring)]" : "text-muted-foreground",
                      )}
                    >
                      <span className="font-mono tabular-nums">{n}</span> {label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold leading-snug focus:outline-none max-sm:scroll-mt-20">
            {headings[step - 1]}
            {step === 1 && (
              <>
                {" "}
                <span className="inline-flex align-middle leading-normal">
                  <ChoiceBadgeTag dict={dict} badge="required" id="type-required" />
                </span>
              </>
            )}
          </h2>
          <p aria-live="polite" className="sr-only">{info ? content?.title : ""}</p>

          {step === 1 && (
            <>
              {lastChoices && !question && (
                <div className="flex justify-end">
                  <Button type="button" variant="outline" onClick={applyLastChoices}>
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
              {adjustedAt("template", "features", "targets")}
              <div
                data-field="template"
                role="group"
                aria-label={dict.wizard.typeTitle}
                tabIndex={-1}
                className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4", "rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}
              >
                {visibleTypes.map((t) => {
                  const active = picked === t.code;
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
                  );
                })}
              </div>
              {/* Always mounted so the question is announced when it appears. */}
              <p role="status" className="sr-only">{question ? dict.wizard.replaceDescConfirm : ""}</p>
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
          )}

          {step === 2 && (
            <>
              {adjustedAt("theme", "layoutId")}
              <StepColumns aside={themePreview}>
                <FieldGroup dict={dict} path="theme" label={dict.wizard.stepTheme} badge="required" describedBy="theme-missing" emphasis>
                  <p id="theme-missing" role="status" className={resolved.keyChoices.theme ? "sr-only" : "text-xs font-medium text-warning"}>
                    {resolved.keyChoices.theme ? "" : fmt(dict.wizard.themeNotChosen, { theme: dict.wizard.themes[context.themeDetail.theme.id].name })}
                  </p>
                  <ThemePicker
                    dict={dict}
                    category={category}
                    value={resolved.keyChoices.theme ? resolved.theme : null}
                    onChange={(theme) => {
                      setOverrides((prev) => ({ ...prev, theme }));
                      setInfo(null);
                    }}
                    info={infoControl}
                  />
                </FieldGroup>
                <LayoutPicker
                  dict={dict}
                  category={category}
                  value={resolved.layoutId}
                  onChange={(layoutId) => setOverrides((prev) => withOverride(prev, "layoutId", layoutId === "auto" ? undefined : layoutId))}
                  info={infoControl}
                  context={context}
                />
              </StepColumns>
              {continueFooter()}
            </>
          )}

          {step === 3 && (
            <>
              <StepColumns aside={themePreview}>
                <DesignStep {...stepProps} />
              </StepColumns>
              {continueFooter()}
            </>
          )}

          {step === 4 && (
            <>
              <UxStep {...stepProps} />
              {continueFooter()}
            </>
          )}

          {step === 5 && (
            <>
              <NeedsStep {...stepProps} />
              {continueFooter()}
            </>
          )}

          {step === 6 && (
            <>
              <SecurityStep {...stepProps} />
              {continueFooter()}
            </>
          )}

          {step === 7 && (
            <>
              <DetailStep step={stepProps} stepNames={stepNames} onGo={go} onFeatures={() => setPendingCode(template)} />

              <div className="grid gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-sub)]/60 p-4">
                <p className="text-xs font-semibold">{dict.dashboard.githubConnectTitle}</p>
                {githubStatus?.connected ? (
                  <p className="text-[11px] text-muted-foreground wrap-anywhere">
                    {dict.deliverables.githubConnectedAs.replace("{username}", githubStatus.username ?? "")}
                  </p>
                ) : githubStatus?.username ? (
                  <p className="text-[11px] text-warning wrap-anywhere">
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

              {footer(
                <Button type="submit" {...gate} aria-disabled={missing !== "" || loading} aria-busy={loading} size="lg" className={cn("sm:min-w-48", gateClass)}>
                  {loading ? <Loader2 className="animate-spin" /> : <Rocket className="size-4" aria-hidden="true" />}
                  {dict.wizard.createProject}
                </Button>,
              )}
            </>
          )}
        </form>
      </div>

      <FeaturePickerDialog
        dict={dict}
        help={help}
        category={pendingCategory}
        context={context}
        initial={pendingCode === template ? resolved.features : null}
        open={pendingCode !== null}
        onOpenChange={(open) => {
          if (!open) setPendingCode(null);
        }}
        onAgree={(ids) => {
          if (pendingCode) chooseTemplate(pendingCode, ids);
          setPendingCode(null);
        }}
        returnFocus={() => document.querySelector<HTMLElement>("[data-replace-keep]")}
      />

      {info && content && infoAnchor && (
        <InfoPopover
          id={panelId}
          content={content}
          closeLabel={help.ui.close}
          onClose={closeInfo}
          onDismiss={dismissInfo}
          action={typeAction || undefined}
          preview={content.preview && <OptionPreview spec={content.preview} dict={dict} />}
          anchor={infoAnchor}
        />
      )}
    </div>
  );
}
