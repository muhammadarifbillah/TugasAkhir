"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DesignStep } from "@/components/new-project/design-step";
import { AutoText } from "@/components/new-project/detail-step";
import { FeaturePickerDialog } from "@/components/new-project/feature-picker-dialog";
import { InfoPopover } from "@/components/new-project/info-panel";
import { NeedsStep } from "@/components/new-project/needs-step";
import { OptionFieldset, smallButton, type WizardStepProps } from "@/components/new-project/option-group";
import { OptionPreview } from "@/components/new-project/option-preview";
import { SecurityStep } from "@/components/new-project/security-step";
import { UxStep } from "@/components/new-project/ux-step";
import { tabKeyNav } from "@/components/studio/tab-key-nav";
import { storedDraft } from "@/lib/brief-view";
import { csrfFetch } from "@/lib/csrf-client";
import { fmt } from "@/lib/format";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { validateProjectChoices } from "@/lib/project-brief";
import { IDEA_FIELDS } from "@/lib/project-idea";
import { parseNeeds } from "@/lib/project-needs";
import { safeParse } from "@/lib/safe-parse";
import { categoryForTemplate } from "@/lib/site-categories";
import { controlName, fieldLabel } from "@/lib/wizard-detail";
import { infoContent, infoKey, type InfoItem } from "@/lib/wizard-info";
import {
  adjustmentText,
  overridesFromSaved,
  previewContext,
  resolveWizard,
  withOverride,
  type ResolvedWizard,
  type WizardAdjustment,
  type WizardDefaults,
  type WizardOverrides,
} from "@/lib/wizard-model";
import { optionCopy } from "@/lib/wizard-options";

export interface EditBriefProject {
  template: string | null;
  features: string[];
  theme: unknown;
  targets: string[];
  needs: unknown;
  designPrefs: unknown;
  uxPrefs: unknown;
  security: unknown;
  idea: unknown;
  name: string;
  description: string;
  scopeRequirements: string;
  uiPreferences: string;
  outputLanguage: string;
}

/** The sections with choices, and the column each is stored in. */
const SECTIONS = { design: "designPrefs", ux: "uxPrefs", needs: "needs", security: "security" } as const;
type SectionId = keyof typeof SECTIONS;
type TabId = "details" | SectionId;
const SECTION_IDS = Object.keys(SECTIONS) as SectionId[];
const TAB_IDS: readonly TabId[] = ["details", ...SECTION_IDS];

/** The maximum of PATCH /api/projects/[id]; a new project may bring more. */
const MAX_REQUIREMENTS = 4000;

const sameItems = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((item) => b.includes(item));
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const inSection = (id: SectionId) => (a: WizardAdjustment) => a.path.startsWith(`${id}.`);

/** Hosting is no longer asked, but what an older project says about it stays. */
function storedHosting(needs: unknown): string | undefined {
  const stack = safeParse(() => parseNeeds(needs))?.stack;
  return stack?.mode === "custom" ? stack.hosting : undefined;
}

/**
 * What the tabs show and what the PATCH sends, from the same values. A section, text or list that nothing changed goes
 * back exactly as it was stored; one that was never stored, or that the server would refuse, is left out and stays as it is.
 */
export function editBrief(brief: EditBriefProject, saved: WizardOverrides, overrides: WizardOverrides, dict: Dictionary) {
  // The project's own choices stay valid, even where its site type no longer calls for them.
  const own = { primaryGoal: saved.ux?.primaryGoal, roles: saved.needs?.roles, integrations: saved.needs?.integrations } as WizardDefaults["keep"];
  const status = new Map(resolveWizard(saved, dict, { keep: own }).profile.controls.map((c) => [c.id, c.status]));
  const controls = Object.entries(saved.security?.controls ?? {});
  const keep: WizardDefaults["keep"] = {
    ...own,
    // One that was only recommended comes on when a change makes it required.
    controlsOff: controls.filter(([id, choice]) => choice === false && status.get(id) === "required").map(([id]) => id),
  };
  // What today's rules would change stays as well, until the platforms, features or roles behind it change.
  const { navigation } = saved.design ?? {};
  const { devicePriority, flows } = saved.ux ?? {};
  const laterFeatures = saved.needs?.laterFeatures?.filter((f) => saved.features?.includes(f));
  const auth = saved.security?.auth;
  const controlsOn = controls.filter(([id, choice]) => choice === true && !status.has(id)).map(([id]) => id);
  const before = resolveWizard(saved, dict, { keep: { ...keep, navigation, devicePriority, flows, laterFeatures, auth, controlsOn } });

  const fitted = resolveWizard(overrides, dict, { keep });
  const sameTargets = sameItems(fitted.targets, before.targets);
  const sameFeatures = sameItems(fitted.features, before.features);
  const sameSite =
    sameFeatures && sameItems(fitted.needs.roles, before.needs.roles) && sameItems(fitted.needs.integrations, before.needs.integrations);
  const resolved = resolveWizard(overrides, dict, {
    keep: {
      ...keep,
      ...(sameTargets ? { navigation, devicePriority } : {}),
      ...(sameFeatures ? { flows, laterFeatures } : {}),
      ...(sameSite ? { controlsOn } : {}),
      auth,
    },
  });

  const adjustments = resolved.adjustments.filter((a) => SECTION_IDS.some((id) => inSection(id)(a)));
  /** Shown and sent as stored, although today's rules would give `to`. */
  const stale = fitted.adjustments.filter((a) => a.path === "features" || (SECTION_IDS.some((id) => inSection(id)(a)) && !adjustments.some((b) => b.path === a.path)));

  const hosting = storedHosting(brief.needs);
  const { content, ...design } = resolved.design;
  const edited: Record<SectionId, unknown> = {
    // A project stored without content choices does not get them by way of another design choice.
    design: saved.design && !overrides.design?.content ? design : { ...design, content },
    ux: resolved.ux,
    needs: resolved.needs.stack.mode === "custom" && hosting ? { ...resolved.needs, stack: { ...resolved.needs.stack, hosting } } : resolved.needs,
    security: resolved.security,
  };
  const section = (id: SectionId): unknown => {
    if (!overrides[id]) return undefined;
    const untouched = saved[id] && same(resolved[id], before[id]) && !adjustments.some(inSection(id));
    return untouched ? brief[SECTIONS[id]] : edited[id];
  };

  const featuresKept = sameItems(overrides.features ?? [], saved.features ?? []);
  const featuresValid = brief.features.length > 0 && validateProjectChoices(brief.template ?? "custom", brief.features, brief.theme).ok;
  const targetsKept = saved.targets ? sameTargets : !overrides.targets;
  const body = {
    name: resolved.name.trim(),
    description: overrides.description === saved.description ? brief.description || undefined : resolved.description,
    uiPreferences: overrides.uiPreferences === saved.uiPreferences ? brief.uiPreferences || undefined : resolved.uiPreferences,
    targets: !targetsKept ? resolved.targets : saved.targets?.length === brief.targets.length ? brief.targets : undefined,
    features: !featuresKept ? resolved.features : featuresValid ? brief.features : undefined,
    designPrefs: section("design"),
    uxPrefs: section("ux"),
    needs: section("needs"),
    security: section("security"),
    idea: !same(resolved.idea, before.idea) ? resolved.idea : saved.idea ? brief.idea : undefined,
  };
  // An automatic text describes what is stored after this save, as the server writes it.
  const requirements =
    overrides.requirements ??
    storedDraft(
      {
        template: brief.template,
        features: body.features ?? brief.features,
        targets: body.targets ?? brief.targets,
        needs: body.needs ?? brief.needs,
        designPrefs: body.designPrefs ?? brief.designPrefs,
        uxPrefs: body.uxPrefs ?? brief.uxPrefs,
        security: body.security ?? brief.security,
      },
      dict,
    );

  const view: ResolvedWizard = {
    ...resolved,
    requirements,
    adjustments,
    // The resolver does not know the stored hosting, which goes back with the stack: with it the stack is not empty.
    warnings: resolved.warnings.filter((w) => w.code !== "emptyStack" || !hosting),
  };
  const reported = (id: string) => adjustments.some((a) => a.path === `security.controls.${id}`);
  const gained = (now: readonly string[], then: readonly string[]) =>
    saved.security && !sameSite ? now.filter((id) => !then.includes(id) && !reported(id)) : [];
  return {
    view,
    stale,
    /** What the steps offer besides today's options. */
    keep,
    /** Automatic controls that came or went with a change on another tab. */
    followed: { on: gained(resolved.security.controls, before.security.controls), off: gained(before.security.controls, resolved.security.controls) },
    body: {
      ...body,
      // Untouched it is left to the server, which keeps an automatic text up to date itself.
      scopeRequirements: overrides.requirements === saved.requirements ? undefined : requirements,
    },
  };
}

/** The overrides with the suggestion taken for a stored choice that no longer fits. */
function withSuggestion(overrides: WizardOverrides, { path, to }: WizardAdjustment): WizardOverrides {
  const id = path.startsWith("security.controls.") && path.slice("security.controls.".length);
  if (id) {
    const controls = Object.entries(overrides.security?.controls ?? {}).filter(([key]) => key !== id);
    return withOverride(overrides, "security.controls", Object.fromEntries(controls));
  }
  const list = !["design.navigation", "ux.devicePriority"].includes(path);
  return withOverride(overrides, path, list ? to.split(",").filter(Boolean) : to);
}

/** One line above the buttons, with a way to every tab it is about. Always mounted, so that it is announced. */
function FooterNotice({ id, text, links, className }: { id: string; text: string; links: { key: string; label: string; name: string; go: () => void }[]; className?: string }) {
  return (
    <div id={id} role="status" className={links.length > 0 ? `flex flex-wrap items-center gap-1.5 text-xs ${className ?? ""}` : "sr-only"}>
      {links.length > 0 && <span className="font-medium">{text}:</span>}
      {links.map(({ key, label, name, go }) => (
        <button key={key} type="button" aria-label={name} onClick={go} className={smallButton}>
          {label}
        </button>
      ))}
    </div>
  );
}

const noteBox = "grid gap-2 rounded-xl border border-[var(--accent-ring)] bg-[var(--accent-soft)] p-3 text-xs leading-relaxed";

export function StageOneEditBrief({
  open,
  onOpenChange,
  lang,
  dict,
  help,
  projectId,
  brief,
  onSaved,
  onError,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lang: string;
  dict: Dictionary;
  help: WizardHelp;
  projectId: string;
  brief: EditBriefProject;
  onSaved: () => void;
  onError: (message: string | null) => void;
}) {
  const { wizard: w, studio: s, dashboard: d } = dict;
  const category = categoryForTemplate(brief.template)?.id ?? null;
  const [tab, setTab] = useState<TabId>("details");
  // Only the interface language: a draft in another one is left alone, or it would change language.
  const [saved] = useState(() => overridesFromSaved(brief, [dict]));
  const [overrides, setOverrides] = useState(saved);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<{ item: InfoItem; anchor: HTMLElement } | null>(null);
  const panelId = `${useId()}-info`;

  const { view, stale, keep, followed, body } = useMemo(() => editBrief(brief, saved, overrides, dict), [brief, saved, overrides, dict]);
  const content = info && infoContent(info.item, dict, help, lang, previewContext(view));

  const tabNames: Record<TabId, string> = { details: w.stepDetails, design: w.stepDesign, ux: w.stepUx, needs: w.stepNeeds, security: w.stepSecurity };
  const goName = (id: TabId) => fmt(w.details.missingLink, { step: tabNames[id] });
  // Only what is really empty: a choice the project never stored is no reason to hold the rest back.
  const missing = (
    [
      ["details", "name", !view.name.trim()],
      ["details", "targets", view.targets.length === 0],
      ["ux", "ux.contentLanguages", view.ux.contentLanguages.length === 0],
      ["needs", "needs.roles", view.needs.roles.length + view.needs.customRoles.length === 0],
      ["security", "security.auth", view.security.auth.length === 0],
    ] as [TabId, string, boolean][]
  )
    .filter(([, , empty]) => empty)
    .map(([id, path]) => ({ id, path, go: () => goTo(id, path === "name" ? "#editBriefName" : `[data-field="${path}"]`) }));
  const follows = SECTION_IDS.filter(
    (id) =>
      // Told beside the field while it is being typed.
      view.adjustments.some((a) => inSection(id)(a) && a.path !== "design.content.references") ||
      (id === "security" && followed.on.length + followed.off.length > 0),
  );

  function goTo(id: TabId, selector = `#edit-brief-${id}`) {
    // A hidden panel cannot take focus, so it has to be on screen first.
    flushSync(() => {
      setInfo(null);
      setTab(id);
    });
    const target = document.querySelector<HTMLElement>(selector);
    if (!target) return;
    // A question can be taller than the panel, and a panel may have been left scrolled down.
    target.focus({ preventScroll: true });
    target.scrollTop = 0;
    target.scrollIntoView({ block: "start" });
  }

  function closeInfo() {
    const anchor = info?.anchor;
    setInfo(null);
    if (anchor?.isConnected) anchor.focus();
  }

  const step: WizardStepProps = {
    dict,
    help,
    info: {
      openKey: info && infoKey(info.item),
      panelId,
      label: (name) => fmt(help.ui.infoFor, { name }),
      open: (item, anchor) => setInfo({ item, anchor }),
      close: closeInfo,
    },
    resolved: view,
    overrides,
    onChange: setOverrides,
    mode: "brief",
    keep,
  };
  const set = (path: string, value: string | undefined) => setOverrides((prev) => withOverride(prev, path, value));

  async function save() {
    if (saving) return;
    if (missing.length > 0) return missing[0].go();
    setSaving(true);
    setError(null);
    onError(null);
    try {
      const res = await csrfFetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => null)) as { code?: string; error?: string } | null;
      if (!res.ok) {
        setError(data?.code === "PROMPT_REJECTED" ? s.promptRejected : data?.error ?? s.requestFailed);
        return;
      }
      onOpenChange(false);
      onSaved();
    } catch {
      setError(s.networkError);
    } finally {
      setSaving(false);
    }
  }

  /** Stored choices under one of the paths that no longer fit, each with the suggestion to take instead. */
  const staleNote = (belongs: (a: WizardAdjustment) => boolean) => {
    const list = stale.filter(belongs);
    if (list.length === 0) return null;
    return (
      <div className={noteBox}>
        <div>
          <p className="font-semibold text-foreground">{s.editBriefStale}</p>
          <p className="text-muted-foreground">{s.editBriefStaleHint}</p>
        </div>
        <ul className="grid gap-1.5">
          {list.map((a) => (
            <li key={a.path} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span className="min-w-0 wrap-anywhere">{adjustmentText(a, view, dict)}</span>
              <button
                type="button"
                aria-label={`${w.warnings.apply}: ${a.path.startsWith("security.controls.") ? controlName(dict, a.path.slice("security.controls.".length)) : fieldLabel(dict, a.path)}`}
                onClick={(e) => {
                  // The button disappears once pressed.
                  e.currentTarget.closest<HTMLElement>('[role="tabpanel"]')?.focus();
                  setOverrides((prev) => withSuggestion(prev, a));
                }}
                className={smallButton}
              >
                {w.warnings.apply}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  /** Whether what a section shows is saved, for a project that never stored it. */
  const emptyNote = (id: SectionId) =>
    !saved[id] && (
      <div role="status" className={`${noteBox} justify-items-start`}>
        <p>{overrides[id] ? s.editBriefFirst : s.editBriefEmpty}</p>
        {!overrides[id] && (
          <button
            type="button"
            aria-label={`${s.editBriefEmptyUse}: ${tabNames[id]}`}
            onClick={(e) => {
              e.currentTarget.closest<HTMLElement>('[role="tabpanel"]')?.focus();
              setOverrides((prev) => ({ ...prev, [id]: {} }));
            }}
            className={smallButton}
          >
            {s.editBriefEmptyUse}
          </button>
        )}
      </div>
    );

  const panel = (id: TabId, children: ReactNode) => (
    <div
      key={id}
      id={`edit-brief-${id}`}
      role="tabpanel"
      aria-labelledby={`edit-brief-tab-${id}`}
      tabIndex={-1}
      hidden={tab !== id}
      className="-mx-1 grid min-h-0 flex-1 scroll-pb-24 content-start gap-4 overflow-y-auto rounded-md px-1 pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      {children}
    </div>
  );
  const choices = (id: SectionId, Step: (props: WizardStepProps) => ReactNode) =>
    panel(
      id,
      <>
        {emptyNote(id)}
        {staleNote(inSection(id))}
        {id === "security" && followed.on.length + followed.off.length > 0 && (
          <div className={noteBox}>
            {(["on", "off"] as const).map(
              (way) =>
                followed[way].length > 0 && (
                  <p key={way}>
                    {fmt(way === "on" ? s.editBriefControlsOn : s.editBriefControlsOff, { names: followed[way].map((c) => controlName(dict, c)).join(", ") })}
                  </p>
                ),
            )}
          </div>
        )}
        <Step {...step} />
      </>,
    );

  const requirementsOver = body.scopeRequirements === undefined ? 0 : view.requirements.length - MAX_REQUIREMENTS;
  // Features the site type no longer has stay stored, and so on screen, until the list is changed.
  const features = body.features ?? brief.features;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[88dvh] max-w-3xl flex-col"
        closeLabel={dict.common.close}
        onEscapeKeyDown={(e) => {
          if (info) {
            e.preventDefault();
            closeInfo();
          }
        }}
      >
        <DialogHeader className="shrink-0">
          <DialogTitle>{s.editBriefTitle}</DialogTitle>
          <DialogDescription className="short:sr-only">{dict.studio.editBriefHint}</DialogDescription>
        </DialogHeader>
        {/* Outside what scrolls: the dialog puts focus on the first tab without scrolling to it. */}
        <div
          role="tablist"
          aria-label={s.editBriefTitle}
          onKeyDown={(e) => tabKeyNav(e, TAB_IDS, tab, (id) => goTo(id, `#edit-brief-tab-${id}`))}
          className="flex shrink-0 flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-2"
        >
          {TAB_IDS.map((id) => (
            <button
              key={id}
              id={`edit-brief-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={tab === id}
              aria-controls={`edit-brief-${id}`}
              tabIndex={tab === id ? 0 : -1}
              onClick={() => {
                setInfo(null);
                setTab(id);
              }}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                tab === id
                  ? "border-[var(--accent-mid)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                  : "border-[var(--border-subtle)] text-muted-foreground hover:bg-muted/50"
              }`}
            >
              {tabNames[id]}
            </button>
          ))}
        </div>

        {/* Each panel scrolls by itself, not the dialog: the explanation floats over it, positioned from the dialog's own box. */}
        {panel(
          "details",
          <>
            <div className="grid gap-1.5">
              <Label htmlFor="editBriefName">{d.name}</Label>
              <Input id="editBriefName" value={overrides.name ?? ""} onChange={(e) => set("name", e.target.value)} required aria-invalid={!view.name.trim()} maxLength={120} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="editBriefDescription">{d.description}</Label>
              <Textarea id="editBriefDescription" value={view.description} onChange={(e) => set("description", e.target.value)} maxLength={2000} rows={3} />
            </div>
            <div className="grid gap-1.5">
              <AutoText step={step} path="requirements" id="editBriefRequirements" label={d.requirements} rows={6} maxLength={MAX_REQUIREMENTS} placeholder={d.phRequirements} />
              <p role="status" className={requirementsOver > 0 ? "text-xs font-medium text-warning" : "sr-only"}>
                {requirementsOver > 0 ? fmt(s.editBriefTooLong, { n: requirementsOver, max: MAX_REQUIREMENTS }) : ""}
              </p>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="editBriefUi">{d.additionalDisplayNotes}</Label>
              <Textarea id="editBriefUi" value={view.uiPreferences} onChange={(e) => set("uiPreferences", e.target.value)} maxLength={10000} rows={2} />
            </div>
            <OptionFieldset step={step} group="targets" path="targets" label={w.targets.label} hint={w.targets.hint} />
            {staleNote((a) => a.path === "features")}
            <div className="grid gap-2 rounded-xl border border-[var(--border-subtle)] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">{w.summaryFeatures}</span>
                {category && (
                  <Button type="button" size="sm" variant="outline" aria-label={`${w.summaryEdit}: ${w.summaryFeatures}`} onClick={() => setPickerOpen(true)}>
                    {w.summaryEdit}
                  </Button>
                )}
              </div>
              <p className="text-xs leading-relaxed text-foreground wrap-anywhere">
                {features.map((id) => optionCopy(dict, "laterFeatures", id, category).name).join(", ") || w.summaryFeaturesNone}
              </p>
            </div>
            <fieldset className="grid gap-2 rounded-xl border border-[var(--border-subtle)] p-3">
              <legend className="px-1 text-xs font-semibold text-foreground">{w.idea.label}</legend>
              <p className="text-[11.5px] text-muted-foreground">{w.idea.hint}</p>
              {IDEA_FIELDS.map((field) => (
                <div key={field} className="grid gap-1">
                  <Label htmlFor={`editBriefIdea-${field}`}>{w.idea[field].label}</Label>
                  <Textarea
                    id={`editBriefIdea-${field}`}
                    value={overrides.idea?.[field] ?? ""}
                    onChange={(e) => set(`idea.${field}`, e.target.value || undefined)}
                    placeholder={w.idea[field].placeholder}
                    maxLength={500}
                    rows={2}
                  />
                </div>
              ))}
            </fieldset>
          </>,
        )}
        {choices("design", DesignStep)}
        {choices("ux", UxStep)}
        {choices("needs", NeedsStep)}
        {choices("security", SecurityStep)}

        {content && info && (
          <InfoPopover
            id={panelId}
            content={content}
            closeLabel={help.ui.close}
            onClose={closeInfo}
            onDismiss={() => setInfo(null)}
            preview={content.preview && <OptionPreview spec={content.preview} dict={dict} />}
            anchor={info.anchor}
            portal={false}
          />
        )}
        <div className="grid shrink-0 gap-2">
          <FooterNotice id="edit-brief-follows" text={s.editBriefFollows} links={follows.map((id) => ({ key: id, label: tabNames[id], name: goName(id), go: () => goTo(id) }))} />
          <FooterNotice
            id="edit-brief-missing"
            text={s.editBriefMissing}
            className="text-warning"
            links={missing.map(({ id, path, go }) => ({ key: path, label: fieldLabel(dict, path), name: `${goName(id)}: ${fieldLabel(dict, path)}`, go }))}
          />
          {error && <p role="alert" className="text-xs text-danger wrap-anywhere">{error}</p>}
          {/* Side by side on a phone too: the choices need the height. */}
          <DialogFooter className="flex-row gap-2 max-sm:[&>button]:flex-1">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              {s.cancelEdit}
            </Button>
            {/* Not `disabled`: the keyboard would skip the button, and the reason with it. Pressed, it leads to what is missing. */}
            <Button
              type="button"
              onClick={() => void save()}
              aria-disabled={missing.length > 0 || saving}
              aria-busy={saving}
              aria-describedby="edit-brief-missing"
              className="aria-disabled:cursor-not-allowed aria-disabled:border-[var(--border-strong)] aria-disabled:bg-secondary aria-disabled:text-muted-foreground aria-disabled:shadow-none aria-disabled:hover:bg-secondary"
            >
              {saving && <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
              {s.saveEdit}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
      <FeaturePickerDialog
        dict={dict}
        help={help}
        category={category}
        initial={view.features}
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onAgree={(ids) => {
          // Agreeing to the list as it was changes nothing, not even its order.
          if (!sameItems(ids, view.features)) setOverrides((prev) => ({ ...prev, features: ids }));
          setPickerOpen(false);
        }}
      />
    </Dialog>
  );
}
