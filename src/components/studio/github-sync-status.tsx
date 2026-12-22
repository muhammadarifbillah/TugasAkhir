"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { csrfFetch } from "@/lib/csrf-client";
import { SYNC_ERROR_CODES, type SyncErrorCode } from "@/lib/github-push-error";
import type { GithubSync } from "@/lib/github-sync";
import type { Dictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** The outcome of the last auto-save; a failure says what to do and can run the same job again. */
export function GithubSyncStatus({
  projectId,
  sync,
  stageLabel,
  dict,
  onlyFailure,
  className,
}: {
  projectId: string;
  sync: GithubSync;
  stageLabel: (code: string) => string;
  dict: Dictionary;
  /** Near the stage confirmation only a failure is worth a line. */
  onlyFailure?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const d = dict.deliverables;
  const last = sync.last;
  if (!last || (last.ok && onlyFailure)) return null;
  const stage = stageLabel(last.stage);
  const branch = sync.branch ?? "";

  async function retry() {
    setBusy(true);
    setError(null);
    try {
      const res = await csrfFetch(`/api/projects/${projectId}/github/sync`, { method: "POST" });
      if (!res.ok) setError(dict.studio.requestFailed);
      router.refresh();
    } catch {
      setError(dict.studio.networkError);
    } finally {
      setBusy(false);
    }
  }

  if (last.ok) {
    return (
      <p className={cn("text-[11px] text-muted-foreground", className)}>
        {(last.commitUrl ? d.syncSaved : d.syncUnchanged).replace("{stage}", stage).replace("{branch}", branch)}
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
    );
  }

  const code = (SYNC_ERROR_CODES as readonly string[]).includes(last.code ?? "") ? (last.code as SyncErrorCode) : "FAILED";
  return (
    <div
      className={cn(
        "flex flex-wrap items-start gap-2 rounded-lg border border-warning/35 bg-[var(--warning-surface)] px-3 py-2 text-xs text-warning",
        className,
      )}
    >
      <p className="min-w-0 flex-1">
        {d.syncFailed.replace("{stage}", stage)} {d.syncReasons[code]}
        {error && <span className="block text-destructive">{error}</span>}
      </p>
      <Button size="sm" variant="outline" onClick={retry} disabled={busy} className="shrink-0">
        {busy ? <Loader2 className="animate-spin" /> : <RotateCcw className="size-3.5" />}
        {d.syncRetry}
      </Button>
    </div>
  );
}
