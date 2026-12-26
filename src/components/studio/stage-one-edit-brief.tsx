"use client";

import { useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DesignStep } from "@/components/new-project/design-step";
import { FeaturePickerDialog } from "@/components/new-project/feature-picker-dialog";
import { InfoPopover } from "@/components/new-project/info-panel";
import { NeedsStep } from "@/components/new-project/needs-step";
import type { WizardStepProps } from "@/components/new-project/option-group";
import { OptionPreview } from "@/components/new-project/option-preview";
import { SecurityStep } from "@/components/new-project/security-step";
import { UxStep } from "@/components/new-project/ux-step";
import { csrfFetch } from "@/lib/csrf-client";
import { fmt } from "@/lib/format";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { normalizeTargets } from "@/lib/platform";
import { safeParse } from "@/lib/safe-parse";
import { IDEA_FIELDS, parseIdea, type ProjectIdea } from "@/lib/project-idea";
import { parseNeeds } from "@/lib/project-needs";
import { categoryForTemplate } from "@/lib/site-categories";
import { infoContent, infoKey, type InfoItem } from "@/lib/wizard-info";
import { overridesFromSaved, previewContext, resolveWizard, type WizardDefaults, type WizardOverrides } from "@/lib/wizard-model";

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

type TabId = "details" | "design" | "ux" | "needs" | "security";

const sameItems = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((item) => b.includes(item));

/** The project's own choices stay valid, even where its site type no longer calls for them. */
const keepOf = ({ ux, needs, security }: WizardOverrides): WizardDefaults["keep"] => ({
  primaryGoal: ux?.primaryGoal,
  roles: needs?.roles,
  integrations: needs?.integrations,
  controlsOff: Object.entries(security?.controls ?? {}).filter(([, choice]) => choice === false).map(([id]) => id),
});

/** Hosting is no longer asked, but what an older project says about it stays. */
function storedHosting(needs: unknown): string | undefined {
  const stack = safeParse(() => parseNeeds(needs))?.stack;
  return stack?.mode === "custom" ? stack.hosting : undefined;
}

/** Both sections as the PATCH sends them: as stored while neither the user nor another choice changed them, else the effective values. */
export function needsAndSecurity(
  brief: Pick<EditBriefProject, "needs" | "security">,
  saved: WizardOverrides,
  overrides: WizardOverrides,
  dict: Dictionary,
): { needs: unknown; security: unknown } {
  const keep = keepOf(saved);
  const before = resolveWizard(saved, dict, { keep });
  const now = resolveWizard(overrides, dict, { keep });

  // The server refuses a later feature that is not chosen.
  const laterFits = saved.needs?.laterFeatures?.every((f) => overrides.features?.includes(f));
  const hosting = storedHosting(brief.needs);
  const edited = now.needs.stack.mode === "custom" && hosting ? { ...now.needs, stack: { ...now.needs.stack, hosting } } : now.needs;

  // The controls follow the features, roles and integrations; the server refuses an accepted risk on a control that is not required.
  const sameSite =
    sameItems(before.features, now.features) &&
    sameItems(before.needs.roles, now.needs.roles) &&
    sameItems(before.needs.integrations, now.needs.integrations);
  const staleWaiver = now.adjustments.some((a) => a.path.startsWith("security.controls.") && a.from === "waived");

  return {
    needs: saved.needs && overrides.needs === saved.needs && laterFits ? brief.needs : edited,
    security: saved.security && overrides.security === saved.security && sameSite && !staleWaiver ? brief.security : now.security,
  };
}

export function StageOneEditBrief({
  open,
  onOpenChange,
  dict,
  help,
  projectId,
  brief,
  onSaved,
  onError,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dict: Dictionary;
  help: WizardHelp;
  projectId: string;
  brief: EditBriefProject;
  onSaved: () => void;
  onError: (message: string | null) => void;
}) {
  const w = dict.wizard;
  const category = categoryForTemplate(brief.template);
  const categoryId = category?.id ?? null;
  const targets = brief.targets.length > 0 ? brief.targets : ["web", "mobile"];
  const [tab, setTab] = useState<TabId>("details");
  const [name, setName] = useState(brief.name);
  const [description, setDescription] = useState(brief.description);
  const [requirements, setRequirements] = useState(brief.scopeRequirements);
  const [uiPreferences, setUiPreferences] = useState(brief.uiPreferences);
  const [platforms, setPlatforms] = useState<string[]>(targets);
  const [features, setFeatures] = useState<string[]>(brief.features);
  const [saved] = useState(() => overridesFromSaved(brief));
  const [design, setDesign] = useState(saved.design);
  const [ux, setUx] = useState(saved.ux);
  const [needs, setNeeds] = useState(saved.needs);
  const [security, setSecurity] = useState(saved.security);
  const [idea, setIdea] = useState<ProjectIdea>(() => safeParse(() => parseIdea(brief.idea)) ?? {});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<{ item: InfoItem; anchor: HTMLElement } | null>(null);
  const panelId = `${useId()}-info`;

  // Until the whole form keeps overrides, only the four choice tabs do; the rest of the state is read in.
  const overrides: WizardOverrides = { ...saved, targets: normalizeTargets(platforms), features, design, ux, needs, security };
  const keep = keepOf(saved);
  const effective = resolveWizard(overrides, dict, { keep });
  // The resolver does not know the stored hosting, which goes back with the stack: with it the stack is not empty.
  const resolved = storedHosting(brief.needs) ? { ...effective, warnings: effective.warnings.filter((w) => w.code !== "emptyStack") } : effective;
  const context = previewContext(resolved);
  const content = info && infoContent(info.item, dict, help, "", context);
  const samePlatforms = sameItems(platforms, targets);

  function changeOverrides(update: (prev: WizardOverrides) => WizardOverrides) {
    const next = update(overrides);
    setDesign(next.design);
    setUx(next.ux);
    setNeeds(next.needs);
    setSecurity(next.security);
  }

  function closeInfo() {
    const anchor = info?.anchor;
    setInfo(null);
    if (anchor?.isConnected) anchor.focus();
  }

  const stepProps: WizardStepProps = {
    dict,
    help,
    info: {
      openKey: info && infoKey(info.item),
      panelId,
      label: (name) => fmt(help.ui.infoFor, { name }),
      open: (item, anchor) => setInfo({ item, anchor }),
      close: closeInfo,
    },
    resolved,
    overrides,
    onChange: changeOverrides,
    mode: "brief",
    keep,
  };

  function togglePlatform(value: string) {
    const next = platforms.includes(value)
      ? platforms.length === 1
        ? platforms
        : platforms.filter((p) => p !== value)
      : [...platforms, value];
    if (next === platforms) return;
    setPlatforms(next);
  }

  async function save() {
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    onError(null);
    try {
      const res = await csrfFetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description,
          scopeRequirements: requirements,
          uiPreferences,
          targets: platforms,
          features,
          // An untouched section goes back exactly as it was stored.
          designPrefs: design && design === saved.design && samePlatforms ? design : resolved.design,
          uxPrefs: ux && ux === saved.ux && samePlatforms ? ux : resolved.ux,
          ...needsAndSecurity(brief, saved, overrides, dict),
          idea,
        }),
      });
      const data = (await res.json().catch(() => null)) as { code?: string; error?: string } | null;
      if (!res.ok) {
        setError(
          data?.code === "PROMPT_REJECTED"
            ? dict.studio.promptRejected
            : data?.error ?? dict.studio.requestFailed,
        );
        return;
      }
      onOpenChange(false);
      onSaved();
    } catch {
      setError(dict.studio.networkError);
    } finally {
      setSaving(false);
    }
  }

  const tabs: { id: TabId; label: string }[] = [
    { id: "details", label: w.stepDetails },
    { id: "design", label: w.stepDesign },
    { id: "ux", label: w.stepUx },
    { id: "needs", label: w.stepNeeds },
    { id: "security", label: w.stepSecurity },
  ];
  const platformLabels = w.needs.platform as Record<string, string>;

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
          <DialogTitle>{dict.studio.editBriefTitle}</DialogTitle>
          <DialogDescription>{dict.studio.editBriefHint}</DialogDescription>
        </DialogHeader>
        {/* The dialog itself does not scroll: the explanation floats over it, positioned from the dialog's own box. */}
        <div className="-mx-1 flex min-h-0 flex-1 scroll-pb-24 flex-col gap-4 overflow-y-auto px-1 pt-2">
          <div role="tablist" aria-label={dict.studio.editBriefTitle} className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-2">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls={`edit-brief-${t.id}`}
                onClick={() => {
                  setInfo(null);
                  setTab(t.id);
                }}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  tab === t.id
                    ? "border-[var(--accent-mid)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                    : "border-[var(--border-subtle)] text-muted-foreground hover:bg-muted/50"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div id="edit-brief-details" role="tabpanel" hidden={tab !== "details"} className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="editBriefName">{dict.dashboard.name}</Label>
              <Input id="editBriefName" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="editBriefDescription">{dict.dashboard.description}</Label>
              <Textarea id="editBriefDescription" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} rows={3} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="editBriefRequirements">{dict.dashboard.requirements}</Label>
              <Textarea id="editBriefRequirements" value={requirements} onChange={(e) => setRequirements(e.target.value)} maxLength={4000} rows={3} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="editBriefUi">{dict.dashboard.additionalDisplayNotes ?? dict.dashboard.uiPreferences}</Label>
              <Textarea id="editBriefUi" value={uiPreferences} onChange={(e) => setUiPreferences(e.target.value)} maxLength={10000} rows={2} />
            </div>
            <fieldset className="grid gap-2 rounded-xl border border-[var(--border-subtle)] p-3">
              <legend className="px-1 text-xs font-semibold text-foreground">{w.platformLabel}</legend>
              <p className="text-[11.5px] text-muted-foreground">{w.platformHint}</p>
              <div className="flex flex-wrap gap-2">
                {(["web", "mobile"] as const).map((value) => {
                  const active = platforms.includes(value);
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => togglePlatform(value)}
                      className={`min-h-9 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                        active
                          ? "border-[var(--accent-mid)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                          : "border-[var(--border-subtle)] bg-[var(--surface-inset)] text-muted-foreground hover:border-[var(--border-strong)]"
                      }`}
                    >
                      {platformLabels[value] ?? value}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <div className="grid gap-2 rounded-xl border border-[var(--border-subtle)] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">{w.featuresTitle}</span>
                <Button type="button" size="sm" variant="outline" onClick={() => setPickerOpen(true)}>
                  {w.summaryEdit}
                </Button>
              </div>
              <p className="text-[11.5px] text-muted-foreground">{features.join(", ") || w.summaryFeaturesNone}</p>
            </div>
            <fieldset className="grid gap-2 rounded-xl border border-[var(--border-subtle)] p-3">
              <legend className="px-1 text-xs font-semibold text-foreground">{w.idea.label}</legend>
              <p className="text-[11.5px] text-muted-foreground">{w.idea.hint}</p>
              {IDEA_FIELDS.map((field) => (
                <div key={field} className="grid gap-1">
                  <Label htmlFor={`editBriefIdea-${field}`}>{w.idea[field]?.label ?? field}</Label>
                  <Textarea
                    id={`editBriefIdea-${field}`}
                    value={idea[field] ?? ""}
                    onChange={(e) => setIdea((prev) => ({ ...prev, [field]: e.target.value }))}
                    placeholder={w.idea[field]?.placeholder}
                    rows={2}
                  />
                </div>
              ))}
            </fieldset>
          </div>

          <div id="edit-brief-design" role="tabpanel" hidden={tab !== "design"}>
            <DesignStep {...stepProps} />
          </div>
          <div id="edit-brief-ux" role="tabpanel" hidden={tab !== "ux"}>
            <UxStep {...stepProps} />
          </div>
          <div id="edit-brief-needs" role="tabpanel" hidden={tab !== "needs"}>
            <NeedsStep {...stepProps} />
          </div>
          <div id="edit-brief-security" role="tabpanel" hidden={tab !== "security"}>
            <SecurityStep {...stepProps} />
          </div>

        </div>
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
        {error && <p role="alert" className="shrink-0 text-xs text-danger">{error}</p>}
        <DialogFooter className="shrink-0 gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            {dict.studio.cancelEdit}
          </Button>
          <Button type="button" onClick={() => void save()} disabled={saving || !name.trim()}>
            {saving && <Loader2 className="size-3.5 animate-spin" />}
            {dict.studio.saveEdit}
          </Button>
        </DialogFooter>
      </DialogContent>
      <FeaturePickerDialog
        dict={dict}
        help={help}
        category={categoryId}
        initial={features}
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onAgree={(ids) => {
          setFeatures(ids);
          setPickerOpen(false);
        }}
      />
    </Dialog>
  );
}
