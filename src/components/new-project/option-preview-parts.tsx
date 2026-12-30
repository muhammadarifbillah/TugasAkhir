import type { CSSProperties, ReactNode } from "react";
import { CircleHelp, type LucideIcon } from "lucide-react";
import { hasBothModes, type DesignPrefs } from "@/lib/design-prefs";
import type { Dictionary } from "@/lib/i18n";
import type { PaletteDef, SiteTheme } from "@/lib/site-themes";
import { cn } from "@/lib/utils";
import type { InfoPreviewContext, OptionPreviewSpec } from "@/lib/wizard-info";
import { previewPalette, themeLook } from "./theme-preview";

/** Draws one option of a group. Spans and svg only, as it sits in a label; a word that tells something also stands on the card or in its explanation. */
export type Drawing = (props: { value: string; context: InfoPreviewContext; dict: Dictionary }) => ReactNode;
export type Drawings<G extends OptionPreviewSpec["group"]> = Record<G, Drawing>;

/** The colours the parts below draw with: FUSE's own, until a SiteStage puts the user's palette there. */
export const NEUTRAL_COLOURS = {
  "--pv-ink": "var(--foreground)",
  "--pv-muted": "var(--muted-foreground)",
  "--pv-surface": "var(--surface-card)",
  "--pv-accent": "var(--accent-mid)",
  "--pv-on-accent": "var(--primary-foreground)",
} as CSSProperties;

/** The user's theme, palette and design for a drawing. Dozens show at once, so shadows and blur are left to the big preview. */
export function siteLook(context: InfoPreviewContext, over: Partial<DesignPrefs> = {}): { theme: SiteTheme; palette: PaletteDef; design: DesignPrefs } {
  const { theme, palette } = context.themeDetail;
  const design = { ...context.design, ...over };
  return {
    theme: { ...theme, tokens: { ...theme.tokens, shadow: "none", blur: "0", border: theme.tokens.border.replace(/^\d+px/, "1px") } },
    palette: hasBothModes(design.colorMode) ? palette : previewPalette(palette, design.colorMode as "light" | "dark"),
    design,
  };
}

/** An area painted as a page of the user's site. */
export function SiteStage({ look, className, children }: { look: ReturnType<typeof siteLook>; className?: string; children: ReactNode }) {
  const p = look.palette;
  const colours = { "--pv-ink": p.ink, "--pv-muted": p.muted, "--pv-surface": p.surface, "--pv-accent": p.accent, "--pv-on-accent": p.accentInk };
  return (
    <span className={cn("flex h-full min-w-0 items-center justify-center gap-3 p-2", className)} style={{ ...themeLook(look.theme, p).root, ...colours } as CSSProperties}>
      {children}
    </span>
  );
}

/** An area in FUSE's own colours, for choices that do not show on the site's pages. */
export function Stage({ className, children }: { className?: string; children: ReactNode }) {
  return <span className={cn("flex h-full min-w-0 items-center justify-center gap-3 px-3 py-2", className)}>{children}</span>;
}

/** A line of text. */
export function Line({ className }: { className?: string }) {
  return <span className={cn("block h-1 shrink-0 rounded-full bg-[var(--pv-muted)] opacity-60", className)} />;
}
export const INK_LINE = "bg-[var(--pv-ink)] opacity-100";
export const ACCENT_LINE = "bg-[var(--pv-accent)] opacity-100";

export const BOX = "rounded-md border border-[color-mix(in_srgb,var(--pv-muted)_55%,transparent)] bg-[var(--pv-surface)] text-[var(--pv-ink)]";
const ON = "border-transparent bg-[var(--pv-accent)] text-[var(--pv-on-accent)]";

/** An icon in a square; `on` fills it with the accent, `crossed` strikes it out. */
export function Tile({ icon: Icon, on, crossed, className }: { icon: LucideIcon; on?: boolean; crossed?: boolean; className?: string }) {
  return (
    <span className={cn("relative flex size-8 shrink-0 items-center justify-center", BOX, on && ON, className)}>
      <Icon className="size-1/2" />
      {crossed && (
        <span
          data-crossed=""
          className={cn("absolute h-0.5 w-3/4 rotate-45 rounded-full bg-current ring-2", on ? "ring-[var(--pv-accent)]" : "ring-[var(--pv-surface)]")}
        />
      )}
    </span>
  );
}

/** The entry for an option; anything unknown, such as an option of an older version, gets the fallback. */
export function pick<T>(entries: Partial<Record<string, T>>, value: string, fallback: T): T {
  return (Object.hasOwn(entries, value) ? entries[value] : undefined) ?? fallback;
}
export const icon = (icons: Partial<Record<string, LucideIcon>>, value: string, fallback: LucideIcon = CircleHelp) => pick(icons, value, fallback);
