"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Loader2, Rocket } from "lucide-react";
import { DesignStep } from "@/components/new-project/design-step";
import { DetailStep } from "@/components/new-project/detail-step";
import { FeaturePickerDialog } from "@/components/new-project/feature-picker-dialog";
import { GithubChoice } from "@/components/new-project/github-choice";
import { InfoPopover } from "@/components/new-project/info-panel";
import { contentSwapped, useMultiClickGuard } from "@/components/new-project/multi-click-guard";
import { NeedsStep } from "@/components/new-project/needs-step";
import { ClearHint, focusField, startAtField, stepNamesOf, type WizardStepProps } from "@/components/new-project/option-group";
import { ChoiceBadgeTag } from "@/components/new-project/option-card";
import { OptionPreview } from "@/components/new-project/option-preview";
import { SecurityStep } from "@/components/new-project/security-step";
import { UxStep } from "@/components/new-project/ux-step";
import { templateChangeAction } from "@/components/new-project/preset";
import { StepColumns } from "@/components/new-project/step-columns";
import { StepList } from "@/components/new-project/step-list";
import { SuggestionBar } from "@/components/new-project/suggestion-bar";
import { ThemePreview } from "@/components/new-project/theme-preview";
import { ThemeStep } from "@/components/new-project/theme-step";
import { TypeChangeNotice } from "@/components/new-project/type-change-notice";
import { TEMPLATES, TypeStep, lastChoicesOverrides, type LastChoices } from "@/components/new-project/type-step";
import { useCreateProject } from "@/components/new-project/use-create-project";
import { useInfoPopover } from "@/components/new-project/use-info-popover";
import { useDraftAutosave, useWizardDraft } from "@/components/new-project/use-wizard-draft";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fmt } from "@/lib/format";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { categoryForTemplate, type ShelfId } from "@/lib/site-categories";
import type { Target } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { clearDraft, type WizardDraft } from "@/lib/wizard-draft";
import { infoContent } from "@/lib/wizard-info";
import {
  missingFields,
  previewContext,
  resolveWizard,
  type WizardOverrides,
  type WizardStep,
} from "@/lib/wizard-model";
import { openSuggestions } from "@/lib/wizard-suggest";
import { typeChange, withType } from "@/lib/wizard-type";

export { TEMPLATES, type LastChoices };

/** Back and Next, with what concerns them; on phones a solid bar as wide as the frame that stays in view. */
const footerBar =
  "grid gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:-mx-6 max-sm:border-t max-sm:border-[var(--border-subtle)] max-sm:bg-[var(--surface-card)] max-sm:px-6 max-sm:py-2 max-sm:pb-[max(0.5rem,env(safe-area-inset-bottom))]";
/** With the notice about a reset it stays in view on every screen: the cards that cause it are far above. */
const pinnedBar =
  "sm:sticky sm:bottom-0 sm:z-10 sm:-mx-8 sm:border-t sm:border-[var(--border-subtle)] sm:bg-[var(--surface-card)] sm:px-8 sm:py-3";

const ALL_STEPS: WizardStep[] = [1, 2, 3, 4, 5, 6, 7];

/** For its buttons that disappear once pressed: focus stays in the bar instead of falling to <body>. */
const focusFooter = () => document.querySelector<HTMLElement>("[data-wizard-footer]")?.focus();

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
  /** Only what the user chose; every value shown or sent comes from `resolved`. */
  const [overrides, setChoices] = useState<WizardOverrides>({});
  /** Says that a group was emptied, until the next change, so that the same is said again when it happens again. */
  const [cleared, setCleared] = useState("");
  const setOverrides: typeof setChoices = (next) => {
    setChoices(next);
    setCleared("");
  };
  const outputLanguage = lang === "id" ? "id" : "en";
  const resolved = useMemo(() => resolveWizard(overrides, dict, { outputLanguage, fillsIdea: true }), [overrides, dict, outputLanguage]);
  const { template, category, payload } = resolved;
  /** Template code whose feature pop-up is open; the type only changes on Setuju. */
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  /** Site type waiting for the user to decide whether its preset replaces their edited text. */
  const [replaceAsk, setReplaceAsk] = useState<string | null>(null);
  /** The choices before another type took some of them, while that can be taken back. */
  const [beforeReset, setBeforeReset] = useState<WizardOverrides | null>(null);
  /** Platforms ticked only because one of those types had none of the user's. */
  const [forcedTargets, setForcedTargets] = useState<readonly Target[]>([]);
  const change = useMemo(() => beforeReset && typeChange(resolveWizard(beforeReset, dict, { outputLanguage, fillsIdea: true }), resolved), [beforeReset, resolved, dict, outputLanguage]);
  const [resetUndone, setResetUndone] = useState(false);
  const { hydrated, draftAvailable, draftDismissed, setDraftDismissed } = useWizardDraft(userId);
  const [githubStatus, setGithubStatus] = useState<{ connected: boolean; username: string | null } | null>(null);
  const { loading, error, setError, githubWarned, pat, setPat, githubChoice, setGithubChoice, githubWarning, submitted, onSubmit } =
    useCreateProject({ dict, lang, userId, step, payload });
  const [typeQuery, setTypeQuery] = useState("");
  const [typeShelf, setTypeShelf] = useState<ShelfId | null>(null);
  const typeSearchId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  /** The question to start at on the next step, by its path. */
  const question = useRef<string | null>(null);
  const { info, setInfo, infoAnchor, setInfoAnchor, panelId, closeInfo, dismissInfo, infoControl } =
    useInfoPopover({ help, typeSearchId, replaceAsk, setReplaceAsk });

  // Keyboard and screen-reader users land on the new step's heading, or on the question they asked for, not on <body>.
  useEffect(() => {
    if (!moved.current) return;
    if (question.current) startAtField(question.current);
    else headingRef.current?.focus();
    question.current = null;
  }, [step]);

  // Everything that puts other content in the place of what was pressed: another step, a draft that goes on or is thrown
  // away, the choices of the last project, and an answer to the notice about a reset or to the question about the texts. Any
  // choice too: a line or a button that comes or goes with it moves the cards, and the second press would hit another one.
  useEffect(contentSwapped, [step, draftDismissed, beforeReset, replaceAsk, overrides]);
  useMultiClickGuard();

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

  useDraftAutosave({ userId, hydrated, draftAvailable, loading, submitted, step, overrides, visited });

  function go(next: WizardStep, seen: readonly number[] = visited) {
    moved.current = true;
    setError(null);
    setReplaceAsk(null);
    setBeforeReset(null);
    setResetUndone(false);
    setCleared("");
    dismissInfo();
    setVisited([...new Set([...seen, step, next])].sort((a, b) => a - b));
    setStep(next);
    // The effect on `step` does not run when a draft reopens the step already shown.
    if (next === step) headingRef.current?.focus();
  }

  function goTo(next: WizardStep, path?: string) {
    question.current = path ?? null;
    go(next);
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
    const next = withType(overrides, code, picked);
    // Over several types the way back leads to the first one.
    const from = beforeReset ?? overrides;
    const changed = template !== code && typeChange(resolveWizard(from, dict, { outputLanguage, fillsIdea: true }), resolveWizard(next, dict, { outputLanguage, fillsIdea: true }));
    if (template !== code) {
      setBeforeReset(changed ? from : null);
      setForcedTargets(changed ? forcedNow() : []);
    }
    setResetUndone(false);
    setOverrides(next);
    if (action === "ask") {
      // Never overwrite typed text silently: stay on step 1 and ask inline.
      setReplaceAsk(code);
      return;
    }
    if (action === "apply") applyPreset();
  }

  /** Its notice says what went along, with the same way back as after another type. */
  function releaseType() {
    dismissInfo();
    // The way back of a first type leads to having none: then it is this one that comes back, with the platforms as they are.
    const hadType = Boolean(beforeReset?.template);
    setBeforeReset(hadType ? beforeReset : overrides);
    setForcedTargets(hadType ? forcedNow() : []);
    setResetUndone(false);
    setReplaceAsk(null);
    setOverrides(withType(overrides, undefined, null));
    focusField("template", { preventScroll: true });
  }

  /** Goes on once the replace question is answered, unless the platform or the reset still needs a look. */
  function answerReplace(replace: boolean) {
    if (replace) applyPreset();
    setReplaceAsk(null);
    if (beforeReset && resolved.missingByStep[1].length === 0) focusFooter();
    else goOn();
  }

  /** The platforms that were forced so far, with those ticked while the type on screen takes one away. */
  function forcedNow(): readonly Target[] {
    if (!beforeReset) return [];
    if (!change?.dropped.some(({ path }) => path === "targets")) return forcedTargets;
    return [...forcedTargets, ...(overrides.targets ?? []).filter((target) => !beforeReset.targets?.includes(target))];
  }

  function undoReset() {
    // The platform is the only other choice on this step. What a type took is still among the choices, unless the user
    // unticked it since; only what was ticked in its place goes.
    const forced = forcedNow();
    const own = overrides.targets?.filter((target) => !forced.includes(target));
    if (beforeReset) setOverrides({ ...beforeReset, targets: own?.length ? own : overrides.targets });
    setBeforeReset(null);
    setResetUndone(true);
    setReplaceAsk(null);
    focusFooter();
  }

  const stepNames = stepNamesOf(dict);
  /** The feature list is no question of a step: it opens over the first one. */
  function lead(next: WizardStep, path: string) {
    if (next === step) return focusField(path);
    goTo(next, path === "features" ? undefined : path);
    if (path === "features") setPendingCode(template);
  }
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
  const context = previewContext(resolved);
  const content = info && infoContent(info, dict, help, lang, context);
  const chooseType = (code: string) => {
    // Hand focus back to the type card before the popover unmounts, so the feature dialog can return it there.
    const card = document.querySelector<HTMLElement>(`[data-type-card="${code}"]`);
    card?.focus();
    setInfo(null);
    setInfoAnchor(null);
    if (categoryForTemplate(code)) setPendingCode(code);
    else {
      chooseTemplate("custom", null);
      // No feature list opens here, so the cards under the explanation are bare at once.
      contentSwapped();
    }
  };
  const typeAction = info?.kind === "type" && (
    <Button type="button" className="justify-self-start" onClick={() => chooseType(info.code)}>
      {categoryForTemplate(info.code) ? help.ui.chooseFeatures : help.ui.customNext} <ArrowRight className="size-4" aria-hidden="true" />
    </Button>
  );

  const onCleared = (path: string, label: string) => {
    focusField(path, { preventScroll: true });
    setCleared(fmt(dict.wizard.choice.cleared, { group: label }));
  };
  const stepProps: WizardStepProps = { dict, help, info: infoControl, resolved, overrides, onChange: setOverrides, onCleared, onGo: lead };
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
      data-wizard-footer={change ? "pinned" : ""}
      role="group"
      aria-label={dict.wizard.footerLabel}
      tabIndex={-1}
      className={cn(footerBar, change && pinnedBar)}
    >
      {step === 1 && (
        <TypeChangeNotice
          dict={dict}
          closeLabel={help.ui.close}
          resolved={resolved}
          change={change}
          undone={resetUndone}
          onUndo={undoReset}
          onDismiss={() => {
            setBeforeReset(null);
            focusFooter();
          }}
        />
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
            {/* Of a group that was just emptied the group itself says that it is needed, and of the type the notice does. */}
            <p id="wizard-missing" role="status" aria-live={cleared || change?.featuresCleared !== undefined ? "off" : undefined} className={missing ? "text-xs font-medium leading-snug text-foreground sm:max-w-md sm:text-right" : "sr-only"}>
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
    <>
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
      {openSuggestions(resolved, step).length > 0 && <p className="mt-2 text-xs font-medium leading-snug text-foreground">{dict.wizard.previewSuggested}</p>}
    </>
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
          <StepList dict={dict} step={step} names={stepNames} visited={visited} missingAt={(n) => missingText([n])} onGo={go} />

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
          <p className="-mt-5 text-sm leading-relaxed text-muted-foreground">{dict.wizard.purpose[step - 1]}</p>
          <p aria-live="polite" className="sr-only">{info ? content?.title : ""}</p>
          <p role="status" className="sr-only">{cleared}</p>
          {step < 7 && <SuggestionBar key={step} step={stepProps} n={step} />}
          {(step === 1 ? template !== null || resolved.keyChoices.targets : step < 7) && <ClearHint dict={dict} />}

          {step === 1 && (
            <TypeStep
              step={stepProps}
              info={info}
              typeSearchId={typeSearchId}
              typeQuery={typeQuery}
              setTypeQuery={setTypeQuery}
              typeShelf={typeShelf}
              setTypeShelf={setTypeShelf}
              lastChoices={lastChoices}
              applyLastChoices={applyLastChoices}
              onFeatures={() => setPendingCode(template)}
              onReleaseType={releaseType}
              replaceAsk={replaceAsk}
              answerReplace={answerReplace}
              bar={bar}
              continueFooter={continueFooter}
            />
          )}

          {step === 2 && (
            <>
              <StepColumns aside={themePreview}>
                <ThemeStep step={stepProps} dropInfo={dismissInfo} />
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
              <DetailStep step={stepProps} stepNames={stepNames} onGo={goTo} onFeatures={() => setPendingCode(template)} />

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
        initial={pendingCode === template && resolved.keyChoices.features ? resolved.features : null}
        canRelease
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
