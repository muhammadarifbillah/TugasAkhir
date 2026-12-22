"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { FileEditor, inferLanguage } from "@/components/studio/code-editor";
import { csrfFetch } from "@/lib/csrf-client";
import { apiErrorText, isStageLocked, stageBlockedText } from "@/lib/stage-locked";
import type { Dictionary } from "@/lib/i18n";

export interface FixTarget {
  kind: "finding" | "requirement";
  id: string;
  title: string;
}

interface Patch {
  file: string;
  content: string;
  explanation: string;
}

interface FixResponse {
  ok: boolean;
  data: {
    file?: string;
    content?: string;
    explanation?: string;
    error?: string;
    message?: string;
  };
}

/**
 * Generates one repair patch and lets the user edit it before applying. The
 * generation call writes nothing; "Apply" goes through /api/artifacts/apply so
 * the snapshot and the `implemented` link are created in the usual place.
 */
export function FixPatchDialog({
  projectId,
  projectStageId,
  target,
  dict,
  onClose,
  onApplied,
  onStageLocked,
}: {
  projectId: string;
  projectStageId: string;
  target: FixTarget;
  dict: Dictionary;
  onClose: () => void;
  onApplied: (file: string) => void;
  /** Called when the server answers STAGE_LOCKED (stale tab). */
  onStageLocked?: () => void;
}) {
  const [patch, setPatch] = useState<Patch | null>(null);
  const [content, setContent] = useState("");
  const [generating, setGenerating] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  // One AI call per target attempt: StrictMode re-runs the effect, and each run would
  // otherwise send (and bill) its own generation request.
  const request = useRef<{ key: string; promise: Promise<FixResponse | null> } | null>(null);
  const closeRef = useRef<(() => void) | null>(null);
  const onStageLockedRef = useRef(onStageLocked);
  useEffect(() => {
    onStageLockedRef.current = onStageLocked;
  });

  useEffect(() => {
    const key = `${projectStageId}:${target.kind}:${target.id}:${attempt}`;
    if (request.current?.key !== key) {
      request.current = {
        key,
        promise: csrfFetch(`/api/projects/${projectId}/fix`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ projectStageId, kind: target.kind, targetId: target.id }),
        })
          .then(async (res) => ({ ok: res.ok, data: (await res.json()) as FixResponse["data"] }))
          .catch(() => null),
      };
    }
    let cancelled = false;
    void request.current.promise.then((result) => {
      if (cancelled) return;
      setGenerating(false);
      if (!result) {
        setError(dict.studio.networkError);
        return;
      }
      const { ok, data } = result;
      if (!ok || !data.file || typeof data.content !== "string") {
        if (isStageLocked(data)) onStageLockedRef.current?.();
        setError(
          data.error === "NO_MODEL_CONFIGURED"
            ? dict.settings.noModels
            : apiErrorText(
                data,
                dict.workspace.stageReadOnly,
                dict.studio.fixNoPatch,
                stageBlockedText(dict.workspace.stageBlocked, dict.stages, dict.workspace.stageBlockedUnknown),
                dict.settings.reasons.AI_TIMEOUT,
              ),
        );
        return;
      }
      setPatch({ file: data.file, content: data.content, explanation: data.explanation ?? "" });
      setContent(data.content);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt, projectId, projectStageId, target.kind, target.id, dict.studio.fixNoPatch, dict.studio.networkError, dict.settings.noModels, dict.workspace.stageReadOnly, dict.workspace.stageBlocked, dict.workspace.stageBlockedUnknown, dict.stages, dict.settings.reasons.AI_TIMEOUT]);

  useEffect(() => {
    closeRef.current = applying ? null : onClose;
  });

  useEffect(() => {
    // Subscribed once and captured at window level: the dialog is the top layer,
    // so Escape closes it alone (not the panel behind it). Escape inside the
    // editor belongs to Monaco (e.g. closing autocomplete) and must not drop the draft.
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape" || !closeRef.current) return;
      if (e.target instanceof Element && e.target.closest(".monaco-editor")) return;
      e.stopPropagation();
      closeRef.current();
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  async function apply() {
    if (!patch || applying) return;
    setApplying(true);
    setError(null);
    try {
      const res = await csrfFetch("/api/artifacts/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectStageId, file: patch.file, content }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        if (isStageLocked(data)) onStageLockedRef.current?.();
        setError(
          apiErrorText(
            data,
            dict.workspace.stageReadOnly,
            dict.studio.requestFailed,
            stageBlockedText(dict.workspace.stageBlocked, dict.stages, dict.workspace.stageBlockedUnknown),
          ),
        );
        return;
      }
      onApplied(patch.file);
    } catch {
      setError(dict.studio.networkError);
    } finally {
      setApplying(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fix-dialog-title"
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[14px] border bg-card shadow-xl border-[var(--border-strong)]"
      >
        <div className="flex items-start gap-2 border-b px-4 py-3 border-[var(--border-subtle)]">
          <div className="min-w-0 flex-1">
            <h2 id="fix-dialog-title" className="text-sm font-semibold">
              {dict.studio.fixDialogTitle}
            </h2>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{target.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={dict.studio.fixCancel}
            className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          {generating && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              {dict.studio.fixGenerating}
            </p>
          )}
          {error && (
            <InlineAlert message={error} onDismiss={() => setError(null)} dismissLabel={dict.studio.cancelEdit} />
          )}
          {!generating && !patch && (
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setError(null);
                  setGenerating(true);
                  setAttempt((n) => n + 1);
                }}
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                {dict.studio.fixRetry}
              </Button>
            </div>
          )}
          {patch && (
            <>
              <p className="truncate font-mono text-[11px] text-muted-foreground">{patch.file}</p>
              {patch.explanation && (
                <p className="whitespace-pre-line text-xs text-muted-foreground">{patch.explanation}</p>
              )}
              <div className="h-[320px] overflow-hidden rounded-lg border border-[var(--border-subtle)]">
                <FileEditor
                  value={content}
                  onChange={setContent}
                  language={inferLanguage(patch.file)}
                  fontSize={12}
                />
              </div>
              <p className="text-[11px] text-muted-foreground">{dict.studio.fixApplyHint}</p>
            </>
          )}
        </div>

        {patch && (
          <div className="flex justify-end gap-2 border-t px-4 py-3 border-[var(--border-subtle)]">
            <Button size="sm" variant="outline" onClick={onClose} disabled={applying}>
              {dict.studio.fixCancel}
            </Button>
            <Button size="sm" onClick={apply} disabled={applying}>
              {applying && <Loader2 className="size-3 animate-spin" aria-hidden="true" />}
              {dict.studio.fixApply}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
