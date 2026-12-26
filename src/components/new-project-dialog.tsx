"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2, Rocket } from "lucide-react";
import { DesignStep } from "@/components/new-project/design-step";
import { FeaturePickerDialog } from "@/components/new-project/feature-picker-dialog";
import {
  GITHUB_CHOICE_DEFAULT,
  GithubChoice,
  type GithubChoiceValue,
  connectProjectRepo,
  shouldWarnGithubEmpty,
  wantsGithubConnect,
} from "@/components/new-project/github-choice";
import { InfoButton, InfoPopover, type InfoControl } from "@/components/new-project/info-panel";
import { LayoutPicker } from "@/components/new-project/layout-picker";
import { NeedsStep } from "@/components/new-project/needs-step";
import { SecurityStep } from "@/components/new-project/security-step";
import { UxStep } from "@/components/new-project/ux-step";
import { replaceQuestion, templateChangeAction } from "@/components/new-project/preset";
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
import { briefCoverage, designUxWarnings, requirementsDraft } from "@/lib/brief-view";
import { csrfFetch } from "@/lib/csrf-client";
import { defaultDesignPrefs, normalizeNavigation, parseDesignPrefs, type DesignPrefs } from "@/lib/design-prefs";
import { patErrorText } from "@/lib/github-connection";
import { fmt } from "@/lib/format";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { submittedLayout, type LayoutId } from "@/lib/layout-styles";
import { hasFlexiblePages } from "@/lib/page-roles";
import { IDEA_FIELDS, parseIdea, type ProjectIdea } from "@/lib/project-idea";
import { defaultNeeds, needsWarnings, parseNeeds, type ProjectNeeds } from "@/lib/project-needs";
import { defaultSecurity, parseSecurity, securityProfile, type ProjectSecurity } from "@/lib/security-controls";
import { SHELF_ORDER, categoryForTemplate, type CategoryId, type ShelfId } from "@/lib/site-categories";
import { featuresFor } from "@/lib/site-features";
import { templatesFor } from "@/lib/site-templates";
import { SITE_THEMES, findTheme, themeForType } from "@/lib/site-themes";
import { defaultUxPrefs, parseUxPrefs, type UxPrefs } from "@/lib/ux-prefs";
import { cn } from "@/lib/utils";
import { clearDraft, loadDraft, saveDraft, type WizardDraft } from "@/lib/wizard-draft";
import { featureName, infoContent, infoKey, type InfoItem } from "@/lib/wizard-info";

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

type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7;
const ALL_STEPS: Step[] = [1, 2, 3, 4, 5, 6, 7];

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

interface Touched {
  design: boolean;
  ux: boolean;
  needs: boolean;
  security: boolean;
  requirements: boolean;
  uiPreferences: boolean;
  targets: boolean;
}

const NO_TOUCHED: Touched = {
  design: false,
  ux: false,
  needs: false,
  security: false,
  requirements: false,
  uiPreferences: false,
  targets: false,
};

/** Readable name of the layout choice, including the fixed-pattern case. */
export function layoutChoiceLabel(dict: Dictionary, category: CategoryId | null, layoutId: LayoutId) {
  if (category && !hasFlexiblePages(category)) return dict.wizard.layoutFixed;
  return dict.wizard.layouts[submittedLayout(category, layoutId)].name;
}

function safeParse<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}

const noopSubscribe = () => () => {};
const hydratedSnapshot = () => true;
const serverSnapshot = () => false;

function sameFeatures(a: string[] | null, b: string[] | null): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((v) => b.includes(v));
}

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
  const [step, setStep] = useState<Step>(1);
  const [visited, setVisited] = useState<number[]>([1]);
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
  const [targets, setTargets] = useState<string[]>(["web"]);
  const [platformMsg, setPlatformMsg] = useState(false);
  const [designPrefs, setDesignPrefs] = useState<DesignPrefs | null>(null);
  const [uxPrefs, setUxPrefs] = useState<UxPrefs | null>(null);
  const [needs, setNeeds] = useState<ProjectNeeds | null>(null);
  const [security, setSecurity] = useState<ProjectSecurity | null>(null);
  const [idea, setIdea] = useState<ProjectIdea>({});
  const [name, setName] = useState("");
  const [outputLanguage, setOutputLanguage] = useState(lang === "id" ? "id" : "en");
  const [description, setDescription] = useState("");
  const [requirements, setRequirements] = useState("");
  const [uiPreferences, setUiPreferences] = useState("");
  const [touched, setTouched] = useState<Touched>(NO_TOUCHED);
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

  const hasInput = Boolean(
    template || name.trim() || description.trim() || uiPreferences.trim() || touched.requirements || Object.values(idea).some((v) => v && v.trim()),
  );

  // Autosave the wizard (never the GitHub token) 500 ms after a change.
  useEffect(() => {
    if (!userId || !hydrated || draftAvailable || loading || !hasInput || submitted.current) return;
    const t = setTimeout(() => {
      if (submitted.current) return;
      saveDraft(userId, {
        step,
        template,
        features,
        theme,
        layoutId,
        targets,
        ...(designPrefs ? { designPrefs } : {}),
        ...(uxPrefs ? { uxPrefs } : {}),
        ...(needs ? { needs } : {}),
        ...(security ? { security } : {}),
        ...(Object.keys(idea).length > 0 ? { idea } : {}),
        name,
        description,
        requirements,
        uiPreferences,
        outputLanguage,
        touched,
        themePicked,
        visited,
      });
    }, 500);
    return () => clearTimeout(t);
  }, [
    userId,
    hydrated,
    draftAvailable,
    loading,
    hasInput,
    step,
    template,
    features,
    theme,
    layoutId,
    targets,
    designPrefs,
    uxPrefs,
    needs,
    security,
    idea,
    name,
    description,
    requirements,
    uiPreferences,
    outputLanguage,
    touched,
    themePicked,
    visited,
  ]);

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

  function go(next: Step) {
    moved.current = true;
    setError(null);
    setReplaceAsk(null);
    setInfo(null);
    setInfoAnchor(null);
    setVisited((v) => Array.from(new Set([...v, step, next])).sort((a, b) => a - b));
    setStep(next);
  }

  function resumeDraft(d: WizardDraft) {
    const code = d.template && TEMPLATES.some((t) => t.code === d.template) ? d.template : null;
    const catId = code ? (categoryForTemplate(code)?.id ?? null) : null;
    setTemplate(code);
    setFeatures(d.features);
    if (d.theme && findTheme(d.theme.themeId, d.theme.paletteId)) setTheme(d.theme as ThemeValue);
    setLayoutId((d.layoutId as LayoutId) || "auto");
    setTargets(d.targets.length ? d.targets : ["web"]);
    setThemePicked(Boolean(d.themePicked));
    const design = safeParse(() => parseDesignPrefs(d.designPrefs ?? null));
    const ux = safeParse(() => parseUxPrefs(d.uxPrefs ?? null));
    const nd = safeParse(() => parseNeeds(d.needs ?? null));
    const sec = safeParse(() => parseSecurity(d.security ?? null));
    setDesignPrefs(d.touched?.design && design ? design : null);
    setUxPrefs(d.touched?.ux && ux ? ux : null);
    setNeeds(d.touched?.needs && nd ? nd : null);
    setSecurity(d.touched?.security && sec ? sec : null);
    setIdea(safeParse(() => parseIdea(d.idea ?? null)) ?? {});
    setTouched({
      design: Boolean(d.touched?.design),
      ux: Boolean(d.touched?.ux),
      needs: Boolean(d.touched?.needs),
      security: Boolean(d.touched?.security),
      requirements: Boolean(d.touched?.requirements),
      uiPreferences: Boolean(d.touched?.uiPreferences),
      targets: Boolean(d.touched?.targets),
    });
    setName(d.name ?? "");
    setDescription(d.description ?? "");
    setRequirements(d.requirements ?? "");
    setUiPreferences(d.uiPreferences ?? "");
    setOutputLanguage(d.outputLanguage ?? outputLanguage);
    const stepVal = Math.min(7, Math.max(1, d.step)) as Step;
    setVisited(Array.from(new Set([...(d.visited ?? []), 1, stepVal])).sort((a, b) => a - b));
    setDraftDismissed(true);
    moved.current = true;
    setStep(stepVal);
    // Keep category-derived theme fallback coherent for legacy drafts without a theme.
    if (!d.theme) setTheme(themeForType(catId));
  }

  function discardDraft() {
    if (userId) clearDraft(userId);
    setDraftDismissed(true);
  }

  function applyLastChoices() {
    if (!lastChoices) return;
    const code = TEMPLATES.some((t) => t.code === lastChoices.template) ? lastChoices.template : null;
    if (!code) return;
    const catId = categoryForTemplate(code)?.id ?? null;
    const design = safeParse(() => parseDesignPrefs(lastChoices.designPrefs ?? null));
    const ux = safeParse(() => parseUxPrefs(lastChoices.uxPrefs ?? null));
    const nd = safeParse(() => parseNeeds(lastChoices.needs ?? null));
    const rawSec = safeParse(() => parseSecurity(lastChoices.security ?? null));
    const sec = rawSec ? { ...rawSec, waived: [], aiNotes: [] } : null;
    setTemplate(code);
    setFeatures(lastChoices.features);
    if (lastChoices.theme && findTheme(lastChoices.theme.themeId, lastChoices.theme.paletteId)) {
      setTheme({ themeId: lastChoices.theme.themeId, paletteId: lastChoices.theme.paletteId } as ThemeValue);
      setThemePicked(true);
    } else {
      setTheme(themeForType(catId));
      setThemePicked(false);
    }
    setLayoutId((lastChoices.theme?.layoutId as LayoutId) || "auto");
    setTargets(lastChoices.targets.length ? lastChoices.targets : ["web"]);
    // Brand identity is not part of last-used choices.
    setDesignPrefs(design ? { ...design, brand: { ...design.brand, name: "", tagline: "" } } : null);
    setUxPrefs(ux);
    setNeeds(nd);
    setSecurity(sec);
    setTouched({
      design: Boolean(design),
      ux: Boolean(ux),
      needs: Boolean(nd),
      security: Boolean(sec),
      requirements: false,
      uiPreferences: false,
      targets: true,
    });
    setOutputLanguage(lastChoices.outputLanguage || outputLanguage);
    setIdea({});
    setName("");
    setDescription("");
    setRequirements("");
    setUiPreferences("");
    setVisited(ALL_STEPS);
    moved.current = true;
    setStep(7);
    setError(null);
  }

  function quickDefaults() {
    setDesignPrefs(null);
    setUxPrefs(null);
    setNeeds(null);
    setSecurity(null);
    setTouched((t) => ({ ...t, design: false, ux: false, needs: false, security: false, requirements: false }));
    setVisited((v) => Array.from(new Set([...v, ...ALL_STEPS])).sort((a, b) => a - b));
    moved.current = true;
    setError(null);
    setStep(7);
  }

  function openInfo(item: InfoItem, el: HTMLElement) {
    trigger.current = el;
    // A replace question belongs to the type that raised it, not to the card opened now.
    if (item.kind === "type" && item.code !== replaceAsk) setReplaceAsk(null);
    setInfoAnchor(el);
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
    setTouched((t) => ({ ...t, requirements: false }));
  }

  function chooseTemplate(code: string, picked: string[] | null) {
    // Re-picking the same type keeps what the user already typed.
    const action = templateChangeAction(
      template,
      code,
      { description, requirements: touched.requirements ? requirements : "" },
      template === null ? null : presetFor(template),
    );
    const changed = template !== code || !sameFeatures(features, picked);
    setTemplate(code);
    setFeatures(picked);
    // Follow the type until the user picks a theme; an explicit choice is never overridden.
    if (!themePicked) setTheme(themeForType(categoryForTemplate(code)?.id ?? null));
    if (changed) {
      setTouched((t) => ({ ...t, design: false, ux: false, needs: false, security: false }));
      setDesignPrefs(null);
      setUxPrefs(null);
      setNeeds(null);
      setSecurity(null);
    }
    if (action === "ask") {
      // Never overwrite typed text silently: stay on step 1 and ask inline.
      setReplaceAsk(code);
      return;
    }
    if (action === "apply") applyPreset(code);
  }

  function toggleTarget(t: "web" | "mobile", checked: boolean) {
    const next = checked ? [...new Set([...targets, t])] : targets.filter((x) => x !== t);
    if (next.length === 0) {
      setPlatformMsg(true);
      return;
    }
    setPlatformMsg(false);
    setTargets(next);
    setTouched((x) => ({ ...x, targets: true }));
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Enter in a field of steps 1-6 does not create a project.
    if (step !== 7 || !template) return;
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
      const cleanIdea = Object.fromEntries(Object.entries(effectiveIdea).filter(([, v]) => v && v.trim()));
      const res = await csrfFetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description: description.trim(),
          template,
          scopeRequirements: effectiveRequirements.trim(),
          uiPreferences: uiPreferences.trim(),
          outputLanguage,
          features: template === "custom" ? null : chosenFeatureIds,
          theme: { ...theme, layoutId: submittedLayout(category?.id ?? null, layoutId) },
          targets,
          designPrefs: effectiveDesign,
          uxPrefs: effectiveUx,
          needs: effectiveNeeds,
          security: effectiveSecurity,
          idea: Object.keys(cleanIdea).length > 0 ? cleanIdea : {},
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { project?: { id: string }; code?: string };
      if (data.code === "PROMPT_REJECTED") {
        setError(dict.studio.promptRejected);
        return;
      }
      if (!res.ok || !data.project) {
        setError(createProjectErrorText(res.status, dict));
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
  const category = categoryForTemplate(template);
  const categoryId = category?.id ?? null;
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
  const content = info && infoContent(info, dict, help, lang);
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
  const templateDef = TEMPLATES.find((t) => t.code === template);
  const typeName = templateDef ? dict.dashboard[templateDef.label] : "";
  const paletteName = (dict.wizard.palettes as Record<string, string>)[theme.paletteId] ?? theme.paletteId;
  const themeSummary = fmt(dict.wizard.summaryThemeValue, {
    theme: dict.wizard.themes[theme.themeId].name,
    palette: paletteName,
    layout: layoutChoiceLabel(dict, categoryId, layoutId),
  });
  const chosenFeatureIds = features ?? (category ? featuresFor(categoryId as CategoryId).filter((f) => f.core).map((f) => f.id) : []);
  const categoryFeatures = category ? featuresFor(category.id) : [];
  const chosenFeatureNames = chosenFeatureIds.map((id) => {
    const def = categoryFeatures.find((f) => f.id === id);
    return def && category ? featureName(dict, category.id, def) : id;
  });

  // L2: untouched sections use live defaults so changes in earlier steps flow through.
  const rawDesign = designPrefs ?? defaultDesignPrefs(categoryId, theme, targets);
  const effectiveDesign: DesignPrefs = {
    ...rawDesign,
    navigation: normalizeNavigation(rawDesign.navigation, targets),
  };
  const effectiveUx = uxPrefs ?? defaultUxPrefs(categoryId, chosenFeatureIds, outputLanguage, targets);
  const effectiveNeeds = needs ?? defaultNeeds(categoryId, chosenFeatureIds);
  const baseSecurity = security ?? defaultSecurity({ category: categoryId, features: chosenFeatureIds, roles: effectiveNeeds.roles, integrations: effectiveNeeds.integrations });
  const securityChoices = {
    category: categoryId,
    features: chosenFeatureIds,
    roles: effectiveNeeds.roles,
    integrations: effectiveNeeds.integrations,
    security: { level: baseSecurity.level, auth: baseSecurity.auth, data: baseSecurity.data, regulations: baseSecurity.regulations },
  };
  const secProfile = securityProfile(securityChoices);
  const visibleControls = new Set(secProfile.controls.map((c) => c.id));
  const effectiveSecurity: ProjectSecurity = {
    ...baseSecurity,
    controls: [...new Set(baseSecurity.controls.filter((id) => visibleControls.has(id)))],
    waived: [...new Set(baseSecurity.waived.filter((id) => visibleControls.has(id) && !baseSecurity.controls.includes(id)))],
  };
  const effectiveIdea = idea;
  const draftPoints = requirementsDraft(
    {
      template,
      features: chosenFeatureIds,
      laterFeatures: effectiveNeeds.laterFeatures,
      needs: effectiveNeeds,
      uxPrefs: effectiveUx,
      designPrefs: effectiveDesign,
      theme,
      targets,
      security: effectiveSecurity,
      outputLanguage,
    },
    dict,
  );
  const presetRequirements = template ? presetFor(template).requirements : "";
  const effectiveRequirements = touched.requirements
    ? requirements
    : template === "custom"
      ? requirements
      : draftPoints.length > 0
        ? draftPoints.join("\n")
        : presetRequirements;

  const designCopy = dict.wizard.design as unknown as Record<string, { label?: string; items?: Record<string, { name?: string }> }>;
  const uxCopy = dict.wizard.ux as unknown as Record<string, { label?: string; items?: Record<string, { name?: string }> }>;
  const needsCopy = dict.wizard.needs as unknown as Record<string, { label?: string; items?: Record<string, { name?: string }> }>;
  const securityCopy = dict.wizard.security as unknown as {
    level?: { items?: Record<string, { name?: string }> };
    waive?: { count?: string };
  };
  const labelOf = (copy: Record<string, { items?: Record<string, { name?: string }> }>, group: string, id: string) =>
    copy[group]?.items?.[id]?.name ?? id;
  const designSummary = [
    labelOf(designCopy, "colorMode", effectiveDesign.colorMode),
    labelOf(designCopy, "navigation", effectiveDesign.navigation),
    labelOf(designCopy, "imagery", effectiveDesign.imagery),
    labelOf(designCopy, "density", effectiveDesign.density),
  ].join(" · ");
  const uxSummary = [
    labelOf(uxCopy, "primaryGoal", effectiveUx.primaryGoal),
    labelOf(uxCopy, "devicePriority", effectiveUx.devicePriority),
    `WCAG ${effectiveUx.accessibility.level}`,
  ].join(" · ");
  const needsSummary = [
    effectiveNeeds.roles.map((r) => labelOf(needsCopy, "roles", r)).join(", "),
    effectiveNeeds.stack.mode === "custom"
      ? [effectiveNeeds.stack.language, effectiveNeeds.stack.framework, effectiveNeeds.stack.database, effectiveNeeds.stack.hosting]
          .filter(Boolean)
          .join(", ") || needsCopy.stack?.label || "Stack"
      : (needsCopy.stack?.items?.ai?.name ?? dict.wizard.needs.stack.modes.ai.name),
  ]
    .filter(Boolean)
    .join(" · ");
  const platformSummary = targets.map((t) => (t === "mobile" ? dict.wizard.platformMobile : dict.wizard.platformWeb)).join(", ");
  const securitySummary = [
    securityCopy.level?.items?.[effectiveSecurity.level]?.name ?? effectiveSecurity.level,
    fmt(securityCopy.waive?.count ?? "{n} active controls · {m} accepted risks", {
      n: effectiveSecurity.controls.length,
      m: effectiveSecurity.waived.length,
    }),
  ].join(" · ");

  const duWarnings = designUxWarnings(effectiveDesign, effectiveUx, targets);
  const nWarnings = needsWarnings(effectiveNeeds, chosenFeatureIds);
  const ideaDict = dict.wizard.idea as unknown as Record<string, { label?: string; placeholder?: string; placeholders?: Record<string, string> }>;
  const coverage = briefCoverage(
    {
      template,
      features: chosenFeatureIds,
      theme: category ? theme : null,
      targets,
      needs: effectiveNeeds,
      designPrefs: effectiveDesign,
      uxPrefs: effectiveUx,
      security: effectiveSecurity,
      idea: effectiveIdea,
      description,
      outputLanguage,
    },
    dict,
  );
  const coverageStep = (id: string): Step =>
    id === "scope" ? 7 : id === "stack" ? 5 : id === "security" || id === "data" ? 6 : 7;
  const coverageLabel = (id: string) =>
    (dict.wizard.coverage as unknown as Record<string, string>)[id] ?? id;

  const applyWarning = (id: string) => {
    if (id === "mobileFirstNoMobile") {
      setTargets((t) => (t.includes("mobile") ? t : [...t, "mobile"]));
      setTouched((x) => ({ ...x, targets: true }));
      return;
    }
    const next =
      id === "motionVsA11y"
        ? { ...effectiveDesign, motionLevel: "subtle" as const }
        : id === "largeTextCompact"
          ? { ...effectiveDesign, density: "standard" as const }
          : id === "heavyImagesSlow"
            ? { ...effectiveDesign, imagery: "illustration" as const }
            : null;
    if (next) {
      setDesignPrefs(next);
      setTouched((x) => ({ ...x, design: true }));
    }
  };

  const warningButtons: Record<string, boolean> = {
    motionVsA11y: true,
    largeTextCompact: true,
    mobileFirstNoMobile: true,
    heavyImagesSlow: true,
  };

  const stepFooter = (offerSkip: boolean) => (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:bg-background/95 max-sm:py-2 max-sm:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <Button type="button" variant="ghost" onClick={() => go((step - 1) as Step)}>
        <ArrowLeft className="size-4" aria-hidden="true" /> {dict.wizard.back}
      </Button>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {offerSkip && (
          <Button type="button" variant="outline" onClick={() => go(7)}>
            {dict.wizard.skipToDetails}
          </Button>
        )}
        <Button type="button" onClick={() => go((step + 1) as Step)}>
          {fmt(dict.wizard.nextTo, { step: stepNames[step] })} <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );

  return (
    <div className="fuse-framed-shell">
      <div className="fuse-framed-inner p-6 sm:p-8">
        {draftAvailable && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-sub)]/60 px-3 py-2 text-sm" role="status">
            <span>{fmt(dict.wizard.draft.resume, { time: new Date(draftAvailable.savedAt).toLocaleString(lang === "id" ? "id-ID" : "en-US") })}</span>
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
              const n = (i + 1) as Step;
              const current = n === step;
              const canVisit = !current && visited.includes(n);
              return (
                <li key={label} className="flex items-center gap-2" aria-current={current ? "step" : undefined}>
                  {i > 0 && <span aria-hidden="true" className="text-muted-foreground">·</span>}
                  {canVisit ? (
                    <button
                      type="button"
                      aria-label={fmt(dict.wizard.backToStep, { n, name: label })}
                      onClick={() => go(n)}
                      className="flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-muted-foreground hover:bg-[var(--surface-sub)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Check className="size-3" aria-hidden="true" />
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
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
              {question && (
                <div role="group" aria-label={dict.wizard.replaceDescConfirm} className="grid gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-sub)]/60 p-4">
                  <p className="text-sm leading-relaxed">{dict.wizard.replaceDescConfirm}</p>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      autoFocus
                      onClick={() => {
                        setReplaceAsk(null);
                        go(2);
                      }}
                    >
                      {dict.wizard.replaceDescKeep}
                    </Button>
                    <Button
                      type="button"
                      onClick={() => {
                        applyPreset(question);
                        setReplaceAsk(null);
                        go(2);
                      }}
                    >
                      {dict.wizard.replaceDescReplace}
                    </Button>
                  </div>
                </div>
              )}
              {template && !question && (
                <>
                  <fieldset className="grid gap-2 rounded-xl border border-[var(--border-subtle)] p-3">
                    <legend className="px-1 text-xs font-semibold text-foreground">{dict.wizard.platformLabel}</legend>
                    <p className="text-[11.5px] leading-relaxed text-muted-foreground">{dict.wizard.platformHint}</p>
                    <div className="flex flex-wrap gap-2">
                      {(["web", "mobile"] as const).map((t) => (
                        <label
                          key={t}
                          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-[var(--border-subtle)] px-3 text-xs has-[:checked]:border-[var(--accent-mid)] has-[:checked]:bg-[var(--accent-soft)]"
                        >
                          <input
                            type="checkbox"
                            checked={targets.includes(t)}
                            onChange={(e) => toggleTarget(t, e.target.checked)}
                            className="size-4 accent-primary"
                          />
                          {t === "mobile" ? dict.wizard.platformMobile : dict.wizard.platformWeb}
                        </label>
                      ))}
                    </div>
                    <p role="status" className="text-[11.5px] text-muted-foreground">{platformMsg ? dict.wizard.platformRequired : ""}</p>
                  </fieldset>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button type="button" variant="outline" onClick={quickDefaults}>
                      {dict.wizard.quickDefault}
                    </Button>
                    <Button type="button" onClick={() => go(2)}>
                      {fmt(dict.wizard.nextTo, { step: stepNames[1] })} <ArrowRight className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <StepColumns
                aside={
                  <ThemePreview
                    dict={dict}
                    category={categoryId}
                    themeId={theme.themeId}
                    paletteId={theme.paletteId}
                    layoutId={layoutId}
                  />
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
                />
                <LayoutPicker
                  dict={dict}
                  category={category?.id ?? null}
                  value={layoutId}
                  onChange={setLayoutId}
                  info={infoControl}
                />
              </StepColumns>
              {stepFooter(false)}
            </>
          )}

          {step === 3 && (
            <>
              <StepColumns
                aside={
                  <ThemePreview
                    dict={dict}
                    category={categoryId}
                    themeId={theme.themeId}
                    paletteId={theme.paletteId}
                    layoutId={layoutId}
                  />
                }
              >
                <DesignStep
                  dict={dict}
                  value={effectiveDesign}
                  onChange={(v) => {
                    setDesignPrefs(v);
                    setTouched((t) => ({ ...t, design: true }));
                  }}
                  category={categoryId}
                  theme={theme}
                  targets={targets}
                />
              </StepColumns>
              {duWarnings.length > 0 && (
                <div role="status" className="grid gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs">
                  {duWarnings.map((w) => (
                    <div key={w} className="flex flex-wrap items-center justify-between gap-2">
                      <span>{w === "translationEffort" ? null : dict.wizard.warnings[w]}</span>
                      {warningButtons[w] && (
                        <button
                          type="button"
                          className="rounded-md border border-[var(--border-strong)] px-2 py-0.5 text-[11px] font-medium"
                          onClick={() => applyWarning(w)}
                        >
                          {dict.wizard.warnings.apply}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {stepFooter(true)}
            </>
          )}

          {step === 4 && (
            <>
              <UxStep
                dict={dict}
                value={effectiveUx}
                onChange={(v) => {
                  setUxPrefs(v);
                  setTouched((t) => ({ ...t, ux: true }));
                }}
                category={categoryId}
                features={chosenFeatureIds}
                outputLanguage={outputLanguage}
              />
              {duWarnings.length > 0 && (
                <div role="status" className="grid gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs">
                  {duWarnings.map((w) => (
                    <div key={w} className="flex flex-wrap items-center justify-between gap-2">
                      <span>{dict.wizard.warnings[w]}</span>
                      {warningButtons[w] && (
                        <button
                          type="button"
                          className="rounded-md border border-[var(--border-strong)] px-2 py-0.5 text-[11px] font-medium"
                          onClick={() => applyWarning(w)}
                        >
                          {dict.wizard.warnings.apply}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {stepFooter(true)}
            </>
          )}

          {step === 5 && (
            <>
              <NeedsStep
                dict={dict}
                value={effectiveNeeds}
                onChange={(v) => {
                  setNeeds(v);
                  setTouched((t) => ({ ...t, needs: true }));
                }}
                category={categoryId}
                features={chosenFeatureIds}
              />
              {nWarnings.length > 0 && (
                <div role="status" className="grid gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs">
                  {nWarnings.map((w) => (
                    <p key={w}>{w === "bigScopeShortRelease" ? dict.wizard.warnings.bigScopeShortRelease : dict.wizard.warnings.emptyStack}</p>
                  ))}
                </div>
              )}
              {stepFooter(true)}
            </>
          )}

          {step === 6 && (
            <>
              <SecurityStep
                dict={dict}
                value={effectiveSecurity}
                onChange={(v) => {
                  setSecurity(v);
                  setTouched((t) => ({ ...t, security: true }));
                }}
                category={categoryId}
                features={chosenFeatureIds}
                roles={effectiveNeeds.roles}
                integrations={effectiveNeeds.integrations}
              />
              {stepFooter(true)}
            </>
          )}

          {step === 7 && (
            <>
              <div className="grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-sub)]/60 p-4">
                <p className="text-sm font-semibold">{dict.wizard.summaryTitle}</p>
                <dl className="grid gap-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="grid gap-0.5">
                      <dt className="text-muted-foreground">{dict.wizard.summaryType}</dt>
                      <dd className="font-medium text-foreground">{typeName}</dd>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-xs"
                      aria-label={`${dict.wizard.summaryEdit}: ${dict.wizard.summaryType}`}
                      onClick={() => go(1)}
                    >
                      {dict.wizard.summaryEdit}
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-start justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <div className="grid gap-1">
                      <dt className="text-muted-foreground">{dict.wizard.summaryFeatures}</dt>
                      <dd className="font-medium text-foreground">
                        {chosenFeatureNames.length > 0 ? (
                          <span className="flex flex-wrap gap-1.5">
                            {chosenFeatureNames.map((feature) => (
                              <span key={feature} className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-1.5 py-0.5 text-[11px] font-medium">
                                {feature}
                              </span>
                            ))}
                          </span>
                        ) : (
                          <span className="font-normal text-muted-foreground">{dict.wizard.summaryFeaturesNone}</span>
                        )}
                      </dd>
                    </div>
                    {template && template !== "custom" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-xs"
                        aria-label={`${dict.wizard.summaryEdit}: ${dict.wizard.summaryFeatures}`}
                        onClick={() => setPendingCode(template)}
                      >
                        {dict.wizard.summaryEdit}
                      </Button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-start justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <div className="grid gap-0.5">
                      <dt className="text-muted-foreground">{dict.wizard.summaryTheme}</dt>
                      <dd className="font-medium text-foreground">{themeSummary}</dd>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-xs"
                      aria-label={`${dict.wizard.summaryEdit}: ${dict.wizard.summaryTheme}`}
                      onClick={() => go(2)}
                    >
                      {dict.wizard.summaryEdit}
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-start justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <div className="grid gap-0.5">
                      <dt className="text-muted-foreground">{dict.wizard.summaryPlatform}</dt>
                      <dd className="font-medium text-foreground">{platformSummary}</dd>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-xs"
                      aria-label={`${dict.wizard.summaryEdit}: ${dict.wizard.summaryPlatform}`}
                      onClick={() => go(1)}
                    >
                      {dict.wizard.summaryEdit}
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-start justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <div className="grid gap-0.5">
                      <dt className="text-muted-foreground">{dict.wizard.summaryDesign}</dt>
                      <dd className="font-medium text-foreground">{designSummary}</dd>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-xs"
                      aria-label={`${dict.wizard.summaryEdit}: ${dict.wizard.summaryDesign}`}
                      onClick={() => go(3)}
                    >
                      {dict.wizard.summaryEdit}
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-start justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <div className="grid gap-0.5">
                      <dt className="text-muted-foreground">{dict.wizard.summaryUx}</dt>
                      <dd className="font-medium text-foreground">{uxSummary}</dd>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-xs"
                      aria-label={`${dict.wizard.summaryEdit}: ${dict.wizard.summaryUx}`}
                      onClick={() => go(4)}
                    >
                      {dict.wizard.summaryEdit}
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-start justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <div className="grid gap-0.5">
                      <dt className="text-muted-foreground">{dict.wizard.summaryNeeds}</dt>
                      <dd className="font-medium text-foreground">{needsSummary}</dd>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-xs"
                      aria-label={`${dict.wizard.summaryEdit}: ${dict.wizard.summaryNeeds}`}
                      onClick={() => go(5)}
                    >
                      {dict.wizard.summaryEdit}
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-start justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <div className="grid gap-0.5">
                      <dt className="text-muted-foreground">{dict.wizard.summarySecurity}</dt>
                      <dd className="font-medium text-foreground">{securitySummary}</dd>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-xs"
                      aria-label={`${dict.wizard.summaryEdit}: ${dict.wizard.summarySecurity}`}
                      onClick={() => go(6)}
                    >
                      {dict.wizard.summaryEdit}
                    </Button>
                  </div>
                </dl>
              </div>

              <div className="grid gap-2">
                <p className="text-xs font-semibold">{dict.wizard.coverage.title}</p>
                <ul className="grid gap-1.5 text-xs">
                  {coverage.rows.map((row) => (
                    <li key={row.step} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] px-2.5 py-1.5">
                      <span className="flex items-center gap-1.5">
                        {row.status === "ready" ? (
                          <Check className="size-3.5 text-[var(--accent-strong)]" aria-hidden="true" />
                        ) : (
                          <span aria-hidden="true">!</span>
                        )}
                        <span className="font-medium">{coverageLabel(row.step)}</span>
                        <span className="text-muted-foreground">— {row.detail}</span>
                      </span>
                      {row.status !== "ready" && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[11px]"
                          aria-label={`${dict.wizard.summaryEdit}: ${coverageLabel(row.step)}`}
                          onClick={() => go(coverageStep(row.step))}
                        >
                          {dict.wizard.summaryEdit}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
                {coverage.missing.length > 0 && (
                  <p className="text-[11.5px] text-muted-foreground">
                    {fmt(dict.wizard.coverage.missing, { items: coverage.missing.join(", ") })}
                  </p>
                )}
              </div>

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

              <fieldset className="grid gap-3 rounded-xl border border-[var(--border-subtle)] p-3">
                <legend className="px-1 text-xs font-semibold text-foreground">{dict.wizard.idea.label}</legend>
                <p className="text-[11.5px] leading-relaxed text-muted-foreground">{dict.wizard.idea.hint}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {IDEA_FIELDS.map((field) => {
                    const copy = ideaDict[field];
                    const placeholder = copy?.placeholders?.[categoryId ?? "default"] ?? copy?.placeholder ?? "";
                    return (
                      <label key={field} className={cn("grid gap-1 text-xs", field === "mvp" && "sm:col-span-2")}>
                        <span className="font-medium">{copy?.label ?? field}</span>
                        <Textarea
                          rows={2}
                          maxLength={500}
                          value={idea[field] ?? ""}
                          onChange={(e) => setIdea((prev) => ({ ...prev, [field]: e.target.value }))}
                          placeholder={placeholder}
                        />
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid gap-2">
                <Label htmlFor="uiPreferences">{dict.dashboard.additionalDisplayNotes}</Label>
                <Textarea
                  id="uiPreferences"
                  name="uiPreferences"
                  rows={2}
                  value={uiPreferences}
                  onChange={(e) => {
                    setUiPreferences(e.target.value);
                    setTouched((t) => ({ ...t, uiPreferences: true }));
                  }}
                  placeholder={dict.dashboard.phUiPreferences}
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="scopeRequirements">{dict.dashboard.requirements}</Label>
                <Textarea
                  id="scopeRequirements"
                  name="scopeRequirements"
                  rows={4}
                  value={effectiveRequirements}
                  onChange={(e) => {
                    setRequirements(e.target.value);
                    setTouched((t) => ({ ...t, requirements: true }));
                  }}
                  placeholder={dict.dashboard.phRequirements}
                />
              </div>

              <details className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs">
                <summary className="cursor-pointer font-semibold">{dict.wizard.previewAi}</summary>
                <p className="mt-1 text-[11.5px] text-muted-foreground">{dict.wizard.previewAiNote}</p>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-[11.5px] text-foreground">
                  {JSON.stringify(
                    { template, features: chosenFeatureIds, targets, needs: effectiveNeeds, designPrefs: effectiveDesign, uxPrefs: effectiveUx, security: effectiveSecurity, idea: effectiveIdea, requirements: effectiveRequirements },
                    null,
                    2,
                  )}
                </pre>
              </details>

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
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:bg-background/95 max-sm:py-2 max-sm:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                  <Button type="button" variant="ghost" size="lg" onClick={() => go(6)} disabled={loading}>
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
          if (pendingCode) {
            if (step === 7 && pendingCode === template) setFeatures(ids);
            else chooseTemplate(pendingCode, ids);
          }
          setPendingCode(null);
        }}
      />

      {info && content && infoAnchor && (
        <InfoPopover
          id={panelId}
          content={content}
          closeLabel={help.ui.close}
          onClose={closeInfo}
          onDismiss={dismissInfo}
          action={typeAction || undefined}
          anchor={infoAnchor}
        />
      )}
    </div>
  );
}
