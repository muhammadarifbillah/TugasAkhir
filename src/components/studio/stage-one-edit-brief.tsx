"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DesignStep } from "@/components/new-project/design-step";
import { FeaturePickerDialog } from "@/components/new-project/feature-picker-dialog";
import { NeedsStep } from "@/components/new-project/needs-step";
import { SecurityStep } from "@/components/new-project/security-step";
import { UxStep } from "@/components/new-project/ux-step";
import { csrfFetch } from "@/lib/csrf-client";
import { defaultDesignPrefs, normalizeNavigation, parseDesignPrefs, type DesignPrefs } from "@/lib/design-prefs";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { safeParse } from "@/lib/safe-parse";
import { IDEA_FIELDS, parseIdea, type ProjectIdea } from "@/lib/project-idea";
import { defaultNeeds, parseNeeds, type ProjectNeeds } from "@/lib/project-needs";
import {
  defaultSecurity,
  parseSecurity,
  type ProjectSecurity,
} from "@/lib/security-controls";
import { categoryForTemplate } from "@/lib/site-categories";
import { defaultUxPrefs, parseUxPrefs, type UxPrefs } from "@/lib/ux-prefs";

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
  const theme = brief.theme as { themeId?: string; paletteId?: string } | null;
  const targets = brief.targets.length > 0 ? brief.targets : ["web", "mobile"];
  const [tab, setTab] = useState<TabId>("details");
  const [name, setName] = useState(brief.name);
  const [description, setDescription] = useState(brief.description);
  const [requirements, setRequirements] = useState(brief.scopeRequirements);
  const [uiPreferences, setUiPreferences] = useState(brief.uiPreferences);
  const [platforms, setPlatforms] = useState<string[]>(targets);
  const [features, setFeatures] = useState<string[]>(brief.features);
  const [needs, setNeeds] = useState<ProjectNeeds>(() => safeParse(() => parseNeeds(brief.needs)) ?? defaultNeeds(categoryId, brief.features));
  const [design, setDesign] = useState<DesignPrefs>(() => safeParse(() => parseDesignPrefs(brief.designPrefs)) ?? defaultDesignPrefs(categoryId, theme, targets));
  const [ux, setUx] = useState<UxPrefs>(() => safeParse(() => parseUxPrefs(brief.uxPrefs)) ?? defaultUxPrefs(categoryId, brief.features, brief.outputLanguage, targets));
  const [security, setSecurity] = useState<ProjectSecurity>(
    () => safeParse(() => parseSecurity(brief.security)) ?? defaultSecurity({ category: categoryId, features: brief.features, roles: needs.roles, integrations: needs.integrations }),
  );
  const [idea, setIdea] = useState<ProjectIdea>(() => safeParse(() => parseIdea(brief.idea)) ?? {});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function togglePlatform(value: string) {
    const next = platforms.includes(value)
      ? platforms.length === 1
        ? platforms
        : platforms.filter((p) => p !== value)
      : [...platforms, value];
    if (next === platforms) return;
    setPlatforms(next);
    setDesign((d) => ({ ...d, navigation: normalizeNavigation(d.navigation, next) }));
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
          needs,
          designPrefs: design,
          uxPrefs: ux,
          security,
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
      <DialogContent className="max-h-[88dvh] max-w-3xl overflow-y-auto" closeLabel={dict.common.close}>
        <DialogHeader>
          <DialogTitle>{dict.studio.editBriefTitle}</DialogTitle>
          <DialogDescription>{dict.studio.editBriefHint}</DialogDescription>
        </DialogHeader>
        <div className="mt-2 flex flex-col gap-4">
          <div role="tablist" aria-label={dict.studio.editBriefTitle} className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-2">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls={`edit-brief-${t.id}`}
                onClick={() => setTab(t.id)}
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
            <DesignStep dict={dict} value={design} onChange={setDesign} category={categoryId} theme={theme} targets={platforms} />
          </div>
          <div id="edit-brief-ux" role="tabpanel" hidden={tab !== "ux"}>
            <UxStep dict={dict} value={ux} onChange={setUx} category={categoryId} features={features} outputLanguage={brief.outputLanguage} />
          </div>
          <div id="edit-brief-needs" role="tabpanel" hidden={tab !== "needs"}>
            <NeedsStep dict={dict} value={needs} onChange={setNeeds} category={categoryId} features={features} />
          </div>
          <div id="edit-brief-security" role="tabpanel" hidden={tab !== "security"}>
            <SecurityStep
              dict={dict}
              value={security}
              onChange={setSecurity}
              category={categoryId}
              features={features}
              roles={needs.roles}
              integrations={needs.integrations}
            />
          </div>

          {error && <p role="alert" className="text-xs text-danger">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              {dict.studio.cancelEdit}
            </Button>
            <Button type="button" onClick={() => void save()} disabled={saving || !name.trim()}>
              {saving && <Loader2 className="size-3.5 animate-spin" />}
              {dict.studio.saveEdit}
            </Button>
          </DialogFooter>
        </div>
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
          setNeeds((prev) => {
            const allowed = new Set(ids);
            return { ...prev, laterFeatures: prev.laterFeatures.filter((f) => allowed.has(f)) };
          });
          setPickerOpen(false);
        }}
      />
    </Dialog>
  );
}
