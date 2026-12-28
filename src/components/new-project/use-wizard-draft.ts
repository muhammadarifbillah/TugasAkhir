"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type RefObject } from "react";
import { loadDraft, saveDraft, type DraftInput, type WizardDraft } from "@/lib/wizard-draft";

const noopSubscribe = () => () => {};
const hydratedSnapshot = () => true;
const serverSnapshot = () => false;

/** The stored draft of this user, on offer until it goes on or is thrown away. */
export function useWizardDraft(userId: string | undefined) {
  const hydrated = useSyncExternalStore(noopSubscribe, hydratedSnapshot, serverSnapshot);
  const initialDraft = useMemo(() => (hydrated && userId ? loadDraft(userId) : null), [hydrated, userId]);
  const [draftDismissed, setDraftDismissed] = useState(false);
  const draftAvailable = draftDismissed ? null : initialDraft;
  return { hydrated, draftAvailable, draftDismissed, setDraftDismissed };
}

/** Keeps the choices until the project exists. Apart from useWizardDraft(), so its effects still run after the dialog's own. */
export function useDraftAutosave({
  userId,
  hydrated,
  draftAvailable,
  loading,
  submitted,
  step,
  overrides,
  visited,
}: Omit<DraftInput, "visited"> & {
  userId: string | undefined;
  hydrated: boolean;
  draftAvailable: WizardDraft | null;
  loading: boolean;
  /** True once the project exists. */
  submitted: RefObject<boolean>;
  visited: number[];
}) {
  const hasInput = Object.values(overrides).some((value) => value !== undefined);

  // Autosave the wizard (never the GitHub token) 500 ms after a change.
  useEffect(() => {
    if (!userId || !hydrated || draftAvailable || loading || !hasInput || submitted.current) return;
    const t = setTimeout(() => {
      if (submitted.current) return;
      saveDraft(userId, { step, overrides, visited });
    }, 500);
    return () => clearTimeout(t);
  }, [userId, hydrated, draftAvailable, loading, hasInput, step, overrides, visited, submitted]);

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
  }, [hasInput, submitted]);
}
