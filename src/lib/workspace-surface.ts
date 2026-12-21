export const SURFACE_COOKIE = "FUSE_SURFACE";
export const SURFACE_STORAGE_KEY = "fuse-workspace-surface";
export const SURFACE_EVENT = "fuse-workspace-surface-change";

export type WorkspaceSurfacePref = "dark" | "light" | "system";
export type ResolvedWorkspaceSurface = "dark" | "light";

/** Parses cookie/storage values, falling back safely to light Porcelain Citadel. */
export function parseWorkspaceSurfacePref(
  raw: string | null | undefined,
): WorkspaceSurfacePref {
  return raw === "light" || raw === "dark" || raw === "system" ? raw : "light";
}

/** Resolves a stored preference against the OS light preference. */
export function resolveWorkspaceSurface(
  pref: WorkspaceSurfacePref,
  systemPrefersLight: boolean,
): ResolvedWorkspaceSurface {
  if (pref === "light" || pref === "dark") return pref;
  return systemPrefersLight ? "light" : "dark";
}

/** Reads the OS light-mode media query safely in client environments. */
export function getSystemPrefersLight(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: light)").matches;
}

/** Applies the resolved surface attribute onto `<html>` for app-wide styling. */
export function applyWorkspaceSurface(
  pref: WorkspaceSurfacePref,
): ResolvedWorkspaceSurface {
  const resolved = resolveWorkspaceSurface(pref, getSystemPrefersLight());
  if (typeof document !== "undefined") {
    document.documentElement.dataset.workspaceSurface = resolved;
  }
  return resolved;
}

/** Reads the current workspace surface preference from localStorage. */
export function readWorkspaceSurfacePref(): WorkspaceSurfacePref {
  if (typeof window === "undefined") return "light";
  try {
    return parseWorkspaceSurfacePref(window.localStorage.getItem(SURFACE_STORAGE_KEY));
  } catch {
    return "light";
  }
}

/** Persists the user's surface choice in localStorage + SSR cookie and notifies listeners. */
export function setWorkspaceSurfacePref(pref: WorkspaceSurfacePref): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SURFACE_STORAGE_KEY, pref);
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.dataset.surfaceSwitching = "true";
    document.cookie = `${SURFACE_COOKIE}=${pref}; path=/; max-age=31536000; samesite=lax`;
    applyWorkspaceSurface(pref);
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          delete root.dataset.surfaceSwitching;
        });
      });
    } else {
      delete root.dataset.surfaceSwitching;
    }
  }
  window.dispatchEvent(new Event(SURFACE_EVENT));
}
