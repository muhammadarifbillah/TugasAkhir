"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { csrfFetch } from "@/lib/csrf-client";
import { connectErrorText } from "@/lib/github-push-error";
import type { Dictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { InfoButton, type InfoControl } from "./info-panel";
import { tabKeyNav } from "@/components/studio/tab-key-nav";

export interface GithubChoiceValue {
  mode: "now" | "later";
  existingRepoUrl: string;
  repoName: string;
  visibility: "private" | "public";
  /** Auto-save after each completed stage; asked right below the notice that explains it. */
  autoSave: boolean;
}

export const GITHUB_CHOICE_DEFAULT: GithubChoiceValue = {
  mode: "later",
  existingRepoUrl: "",
  repoName: "",
  visibility: "private",
  autoSave: true,
};

/** True when "connect now" was picked and something to connect was filled in. */
export function wantsGithubConnect(value: GithubChoiceValue) {
  return value.mode === "now" && Boolean(value.existingRepoUrl.trim() || value.repoName.trim());
}

/** The first submit with "connect now" left empty only warns; a second one creates the project without a repo. */
export function shouldWarnGithubEmpty(value: GithubChoiceValue, alreadyWarned: boolean) {
  return value.mode === "now" && !wantsGithubConnect(value) && !alreadyWarned;
}

/** Connects the repo to a just-created project; returns the error message, or null on success. */
export async function connectProjectRepo(
  projectId: string,
  value: GithubChoiceValue,
  dict: Dictionary,
): Promise<string | null> {
  const existingRepoUrl = value.existingRepoUrl.trim();
  try {
    const res = await csrfFetch(`/api/projects/${projectId}/github`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        existingRepoUrl
          ? { existingRepoUrl, visibility: value.visibility, autoSave: value.autoSave }
          : { repoName: value.repoName.trim(), visibility: value.visibility, autoSave: value.autoSave },
      ),
    });
    if (res.ok) return null;
    const data = (await res.json().catch(() => null)) as { code?: string } | null;
    // Without a known code the server's sentence is English: say it by status instead.
    const reasons = dict.deliverables.syncReasons;
    const byCode = data?.code === "REPO_EMPTY" || data?.code === "AUTH" || data?.code === "FORBIDDEN" ? reasons[data.code] : null;
    return (
      connectErrorText(data?.code, dict) ??
      byCode ??
      (res.status === 429 ? dict.studio.rateLimited : res.status === 401 ? dict.studio.sessionExpired : dict.studio.requestFailed)
    );
  } catch {
    return dict.studio.networkError;
  }
}

export function GithubChoice({
  dict,
  value,
  onChange,
  emptyHint,
  info,
}: {
  dict: Dictionary;
  value: GithubChoiceValue;
  onChange: (value: GithubChoiceValue) => void;
  /** Set once a submit was held back for an empty repo; the hint never shows before that. */
  emptyHint: boolean;
  info: InfoControl;
}) {
  const set = (patch: Partial<GithubChoiceValue>) => onChange({ ...value, ...patch });
  const showEmptyHint = emptyHint && !wantsGithubConnect(value);
  const options = [
    { mode: "now" as const, label: dict.dashboard.githubRepoNow },
    { mode: "later" as const, label: dict.dashboard.githubRepoLater },
  ];

  return (
    <div className="grid gap-2.5">
      <div className="flex items-center gap-1.5">
        <Label id="github-repo-label" className="text-xs font-semibold">
          {dict.dashboard.githubRepoTitle}
        </Label>
        <InfoButton info={info} item={{ kind: "github" }} name={dict.dashboard.githubRepoTitle} />
      </div>
      <div
        role="radiogroup"
        onKeyDown={(e) => tabKeyNav(e, options.map((o) => o.mode), value.mode, (mode) => set({ mode }))}
        aria-labelledby="github-repo-label"
        className="flex flex-wrap gap-2"
      >
        {options.map((o) => {
          const active = value.mode === o.mode;
          return (
            <button
              key={o.mode}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              onClick={() => set({ mode: o.mode })}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-[var(--accent-mid)] bg-[var(--accent-soft)] text-foreground"
                  : "border-[var(--border-subtle)] bg-[var(--surface-inset)] text-muted-foreground hover:border-[var(--border-strong)] hover:text-foreground",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>

      {value.mode === "now" && (
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="githubExistingRepo" className="text-xs">{dict.dashboard.githubRepoExisting}</Label>
            <Input
              id="githubExistingRepo"
              value={value.existingRepoUrl}
              onChange={(e) => set({ existingRepoUrl: e.target.value })}
              placeholder={dict.deliverables.phExistingRepo}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <div className="grid gap-1.5">
              <Label htmlFor="githubNewRepo" className="text-xs">{dict.dashboard.githubRepoNew}</Label>
              <Input
                id="githubNewRepo"
                value={value.repoName}
                onChange={(e) => set({ repoName: e.target.value })}
                disabled={Boolean(value.existingRepoUrl.trim())}
                placeholder={dict.deliverables.phRepoName}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="githubVisibility" className="text-xs">{dict.dashboard.githubRepoVisibility}</Label>
              <Select
                value={value.visibility}
                onValueChange={(v) => set({ visibility: v as GithubChoiceValue["visibility"] })}
                disabled={Boolean(value.existingRepoUrl.trim())}
              >
                <SelectTrigger id="githubVisibility"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="private">{dict.dashboard.githubRepoPrivate}</SelectItem>
                  <SelectItem value="public">{dict.dashboard.githubRepoPublic}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">{dict.dashboard.githubRepoHint}</p>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              id="githubAutoSaveWizard"
              type="checkbox"
              checked={value.autoSave}
              onChange={(e) => set({ autoSave: e.target.checked })}
              className="size-3.5 accent-primary"
            />
            {dict.dashboard.githubAutoSave}
          </label>
          {/* Always mounted so screen readers announce the text once the first submit is held back. */}
          <p role="status" className={cn("text-[11px] font-medium text-warning", !showEmptyHint && "sr-only")}>
            {showEmptyHint ? dict.dashboard.githubRepoEmpty : ""}
          </p>
        </div>
      )}
    </div>
  );
}
