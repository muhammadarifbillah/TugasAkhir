"use client";

import { useRef, useState, useTransition } from "react";
import type { AnalysisStepId } from "@/lib/analysis-coverage";
import { csrfFetch } from "@/lib/csrf-client";
import type { Dictionary } from "@/lib/i18n";
import { type ApiError, aiErrorText, stageOneReasons } from "@/lib/stage-locked";

export interface CheckOutcome {
  kind: "done" | "incomplete" | "cancelled" | "failed";
  /** The one part that was checked; the whole brief without it. */
  step?: AnalysisStepId;
  /** For "failed", in the user's language. */
  error?: string;
}

export type StageOneCheck = ReturnType<typeof useStageOneCheck>;

/** The AI check of the brief: one at a time for the whole page, started from its card or from the bar above it. */
export function useStageOneCheck({ projectId, dict, onRefresh }: { projectId: string; dict: Dictionary; onRefresh: () => void }) {
  const [job, setJob] = useState<{ part: AnalysisStepId | "all"; asking: boolean } | null>(null);
  const [outcome, setOutcome] = useState<CheckOutcome | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const request = useRef<AbortController | null>(null);

  async function run(step?: AnalysisStepId) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const part = step ?? "all";
    setJob({ part, asking: true });
    setOutcome(null);
    try {
      const res = await csrfFetch(`/api/projects/${projectId}/analysis`, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(step ? { step } : {}),
      });
      const data = (await res.json().catch(() => null)) as (ApiError & { incomplete?: boolean }) | null;
      if (controller.signal.aborted) setOutcome({ kind: "cancelled", step });
      else if (!res.ok) setOutcome({ kind: "failed", step, error: aiErrorText(data ?? {}, stageOneReasons(dict), dict.studio.findings.failed) });
      else setOutcome({ kind: data?.incomplete ? "incomplete" : "done", step });
      if (res.ok || res.status === 409) startRefresh(onRefresh);
    } catch {
      setOutcome(controller.signal.aborted ? { kind: "cancelled", step } : { kind: "failed", step, error: dict.studio.networkError });
      // The server may have saved an answer before the connection ended.
      startRefresh(onRefresh);
    } finally {
      request.current = null;
      setJob({ part, asking: false });
    }
  }

  return {
    /** What is being checked, until its result is on the page. */
    running: job && (job.asking || refreshing) ? job.part : null,
    outcome,
    run,
    /** Null once there is nothing left to stop. */
    cancel: job?.asking ? () => request.current?.abort() : null,
    clear: () => setOutcome(null),
  };
}
