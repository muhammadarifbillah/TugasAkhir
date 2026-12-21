"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  SURFACE_COOKIE,
  SURFACE_EVENT,
  SURFACE_STORAGE_KEY,
  applyWorkspaceSurface,
  getSystemPrefersLight,
  parseWorkspaceSurfacePref,
  readWorkspaceSurfacePref,
  resolveWorkspaceSurface,
  type ResolvedWorkspaceSurface,
  type WorkspaceSurfacePref,
} from "@/lib/workspace-surface";

function subscribeSurface(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: light)")
      : null;
  window.addEventListener(SURFACE_EVENT, cb);
  window.addEventListener("storage", cb);
  mq?.addEventListener("change", cb);
  return () => {
    window.removeEventListener(SURFACE_EVENT, cb);
    window.removeEventListener("storage", cb);
    mq?.removeEventListener("change", cb);
  };
}

/** Subscribes to the user's stored workspace surface preference (`dark` | `light` | `system`). */
export function useWorkspaceSurfacePref(): WorkspaceSurfacePref {
  return useSyncExternalStore(
    subscribeSurface,
    readWorkspaceSurfacePref,
    () => "dark",
  );
}

/** Subscribes to the resolved workspace surface (`dark` | `light`). */
export function useResolvedWorkspaceSurface(): ResolvedWorkspaceSurface {
  return useSyncExternalStore(
    subscribeSurface,
    () => resolveWorkspaceSurface(readWorkspaceSurfacePref(), getSystemPrefersLight()),
    () => "dark",
  );
}

/** Keeps `html[data-workspace-surface]` and localStorage/cookie in sync after mount. */
export function WorkspaceSurfaceSync({ initialPref }: { initialPref: WorkspaceSurfacePref }) {
  const pref = useWorkspaceSurfacePref();

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(SURFACE_STORAGE_KEY);
      if (!stored && initialPref !== "dark") {
        window.localStorage.setItem(SURFACE_STORAGE_KEY, initialPref);
        window.dispatchEvent(new Event(SURFACE_EVENT));
        return;
      }
      if (stored && !document.cookie.includes(`${SURFACE_COOKIE}=`)) {
        const parsed = parseWorkspaceSurfacePref(stored);
        document.cookie = `${SURFACE_COOKIE}=${parsed}; path=/; max-age=31536000; samesite=lax`;
      }
    } catch {
      // Ignore storage access restrictions.
    }
    applyWorkspaceSurface(pref);
  }, [initialPref, pref]);

  return null;
}
