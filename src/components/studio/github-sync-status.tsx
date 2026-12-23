"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { csrfFetch } from "@/lib/csrf-client";
import { SYNC_ERROR_CODES, type SyncErrorCode } from "@/lib/github-push-error";
import type { GithubSync } from "@/lib/github-sync";
import type { Dictionary } from "@/lib/i18n";
import { stageBlockedText } from "@/lib/stage-locked";
import { cn } from "@/lib/utils";

/**
 * Auto-save in one place, rendered in every stage: the one-time offer while the project
 * never answered, then the on/off switch with the outcome of the last save. `compact`
 * (studio action bar) shows only failures; the handover panel shows everything.
 */
export function GithubSyncStatus({
  projectId,
  repo,
  sync,
  stageLabel,
  dict,
  compact,
  className,
  onChange,
}: {
  projectId: string;
  repo: string;
  sync: GithubSync;
  /** Told after a stored toggle, so the owner's copy of the state follows. */
  onChange?: (sync: GithubSync) => void;
  stageLabel: (code: string) => string;
  dict: Dictionary;
  compact?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [auto, setAuto] = useState(sync.auto);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const d = dict.deliverables;
  const last = sync.last;
  const repoName = repo.replace(/^https:\/\/github\.com\//, "");

  async function setAutoSave(next: boolean) {
    setBusy(true);
    setError(null);
    try {
      const res = await csrfFetch(`/api/projects/${projectId}/github/sync`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ auto: next }),
      });
      if (res.ok) {
        setAuto(next);
        // The owner (handover panel) keeps its copy, and the server-rendered instance in the other stages refetches.
        onChange?.({ ...sync, auto: next });
        router.refresh();
      } else {
        const data = (await res.json().catch(() => null)) as { code?: string } | null;
        setError(data?.code === "REPO_CHANGED" ? d.syncRepoChanged : dict.studio.requestFailed);
      }
    } catch {
      setError(dict.studio.networkError);
    } finally {
      setBusy(false);
    }
  }

  async function retry() {
    setBusy(true);
    setError(null);
    try {
      const res = await csrfFetch(`/api/projects/${projectId}/github/sync`, { method: "POST" });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string; stage?: string; reason?: string } | null;
        setError(
          data?.reason === "STALE_SCAN"
            ? dict.workspace.scanStaleBlocked
            : data?.error === "STAGE_BLOCKED"
              ? stageBlockedText(dict.workspace.stageBlocked, dict.stages, dict.workspace.stageBlockedUnknown)(data.stage)
              : dict.studio.requestFailed,
        );
      }
      router.refresh();
    } catch {
      setError(dict.studio.networkError);
    } finally {
      setBusy(false);
    }
  }

  const errorLine = error && <p role="alert" className="text-[11px] text-destructive">{error}</p>;

  if (auto === undefined) {
    return (
      <div className={cn("grid gap-2 rounded-lg border border-[var(--accent-ring)] bg-[var(--accent-soft)] px-3 py-2 text-xs", className)}>
        <p className="font-medium text-foreground">{d.syncOfferTitle.replace("{repo}", repoName)}</p>
        {/* Phones: the public-repo warning stays in view, the rest folds away so the offer does not fill the screen. */}
        <p className="text-[11px] text-muted-foreground md:hidden">{d.syncOfferPublic}</p>
        <details className="text-[11px] text-muted-foreground md:hidden">
          <summary className="w-fit cursor-pointer py-1 font-medium text-foreground">{d.syncOfferWhat}</summary>
          <p className="mt-1">{d.syncOfferDesc}</p>
        </details>
        <p className="hidden text-[11px] text-muted-foreground md:block">{d.syncOfferDesc}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setAutoSave(true)} disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            {d.syncOfferYes}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setAutoSave(false)} disabled={busy}>
            {d.syncOfferNo}
          </Button>
        </div>
        {errorLine}
      </div>
    );
  }

  const stage = last ? stageLabel(last.stage) : "";
  const code = (SYNC_ERROR_CODES as readonly string[]).includes(last?.code ?? "") ? (last?.code as SyncErrorCode) : "FAILED";
  const failed = last && !last.ok;

  return (
    <div className={cn("grid gap-2", className)}>
      <label className="flex w-fit cursor-pointer items-center gap-2 text-xs font-medium">
        <input
          type="checkbox"
          checked={auto}
          onChange={() => setAutoSave(!auto)}
          disabled={busy}
          className="size-3.5 accent-primary"
        />
        {d.autoSaveLabel}
        {!compact && <span className="font-normal text-muted-foreground">({repoName})</span>}
        {busy && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
      </label>
      {!compact && <p className="text-[11px] text-muted-foreground">{d.autoSaveDesc}</p>}
      {errorLine}
      {failed ? (
        <div className="flex flex-wrap items-start gap-2 rounded-lg border border-warning/35 bg-[var(--warning-surface)] px-3 py-2 text-xs text-warning">
          <p className="min-w-0 flex-1">
            {(code === "PENDING" ? d.syncPending : d.syncFailed).replace("{stage}", stage)} {d.syncReasons[code]}
          </p>
          <Button size="sm" variant="outline" onClick={retry} disabled={busy} className="shrink-0">
            {busy ? <Loader2 className="animate-spin" /> : <RotateCcw className="size-3.5" />}
            {d.syncRetry}
          </Button>
        </div>
      ) : last && !compact ? (
        <p className="text-[11px] text-muted-foreground">
          {(last.commitUrl ? d.syncSaved : d.syncUnchanged).replace("{stage}", stage).replace("{branch}", sync.branch ?? "")}
          {last.commitUrl && (
            <>
              {" "}
              <a
                href={last.commitUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-foreground underline underline-offset-2 hover:no-underline"
              >
                {d.syncViewCommit} <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            </>
          )}
        </p>
      ) : null}
    </div>
  );
}
