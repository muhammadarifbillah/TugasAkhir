"use client";

import { useId, useRef, useState } from "react";
import { fmt } from "@/lib/format";
import type { WizardHelp } from "@/lib/i18n";
import { infoKey, type InfoItem } from "@/lib/wizard-info";
import type { InfoControl } from "./info-panel";

/** Which explanation of the wizard is open, beside what, and where focus goes when it closes. */
export function useInfoPopover({
  help,
  typeSearchId,
  replaceAsk,
  setReplaceAsk,
}: {
  help: WizardHelp;
  typeSearchId: string;
  replaceAsk: string | null;
  setReplaceAsk: (code: string | null) => void;
}) {
  /** Item whose explanation popover is open. */
  const [info, setInfo] = useState<InfoItem | null>(null);
  const [infoAnchor, setInfoAnchor] = useState<HTMLElement | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const panelId = `${useId()}-info`;
  const openKey = info ? infoKey(info) : null;

  function openInfo(item: InfoItem, el: HTMLElement) {
    trigger.current = el;
    // A replace question belongs to the type that raised it, not to the card opened now.
    if (item.kind === "type" && item.code !== replaceAsk) setReplaceAsk(null);
    setInfoAnchor(el);
    setInfo(item);
  }

  /** Where focus goes when the trigger itself is gone: the search box, the pressed option, or the question the option belongs to. */
  function infoFallback(): HTMLElement | null {
    switch (info?.kind) {
      case "type":
        return document.getElementById(typeSearchId);
      case "theme":
      case "layout":
        return document.querySelector(`[data-info-fallback="${info.kind}"] [aria-pressed="true"]`);
      case "palette":
        return document.querySelector('[data-info-fallback="theme"] [aria-pressed="true"]');
      case "option":
        return document.querySelector(`[data-preview^="${info.group}:"]`)?.closest<HTMLElement>("[data-field]") ?? null;
      case "stackPreset":
        return document.querySelector('[data-field="needs.stack.mode"]');
      case "control":
        return document.querySelector('[data-field="security.controls"]');
      default:
        return null;
    }
  }

  function closeInfo() {
    // A filter may have remounted the trigger: its new copy is marked expanded.
    const el = trigger.current?.isConnected
      ? trigger.current
      : (document.querySelector<HTMLElement>(`[aria-controls="${panelId}"][aria-expanded="true"]`) ?? infoFallback());
    setInfo(null);
    setInfoAnchor(null);
    el?.focus();
  }

  function dismissInfo() {
    setInfo(null);
    setInfoAnchor(null);
  }

  const infoControl: InfoControl = {
    openKey,
    panelId,
    label: (name) => fmt(help.ui.infoFor, { name }),
    open: openInfo,
    close: closeInfo,
  };

  return { info, setInfo, infoAnchor, setInfoAnchor, panelId, closeInfo, dismissInfo, infoControl };
}
