"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import type Lenis from "lenis";

/**
 * Lenis on the app scroller, so a wheel flick keeps gliding instead of stopping
 * dead. The corridor runs its own Lenis (station snap, 6 s walks) and opts out.
 */
export function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    const main = document.getElementById("main");
    if (!main || main.querySelector(".lorong-page")) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let lenis: Lenis | null = null;
    let cancelled = false;

    void import("lenis").then(({ default: Lenis }) => {
      if (cancelled) return;
      lenis = new Lenis({
        wrapper: main,
        content: (main.querySelector("#main-content") as HTMLElement | null) ?? undefined,
        autoRaf: true,
        anchors: true,
        // A wheel over the studio's own panes (chat, code, run) stays native.
        allowNestedScroll: true,
      });
    });

    return () => {
      cancelled = true;
      lenis?.destroy();
      lenis = null;
    };
  }, [pathname]);

  return null;
}
