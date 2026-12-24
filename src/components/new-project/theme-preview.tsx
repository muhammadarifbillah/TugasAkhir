import type { CSSProperties } from "react";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { patternKey, patternText, type LayoutId } from "@/lib/layout-styles";
import { hasFlexiblePages, previewRoles } from "@/lib/page-roles";
import type { CategoryId } from "@/lib/site-categories";
import { SITE_THEMES, findTheme, type PaletteDef, type SiteTheme } from "@/lib/site-themes";
import { PagePattern, type Paint } from "./page-pattern";

function textureOf(theme: SiteTheme, p: PaletteDef): CSSProperties {
  switch (theme.tokens.texture) {
    case "soft-gradient":
      return { backgroundImage: `linear-gradient(160deg, ${p.bg}, ${p.surface})` };
    case "pixel-grid":
      return {
        backgroundImage: `linear-gradient(${p.muted}22 1px, transparent 1px), linear-gradient(90deg, ${p.muted}22 1px, transparent 1px)`,
        backgroundSize: "8px 8px",
      };
    case "halftone":
      return {
        backgroundImage: `radial-gradient(circle, ${p.muted}66 1px, transparent 1.4px)`,
        backgroundSize: "6px 6px",
      };
    case "frosted":
      return { backgroundImage: `radial-gradient(circle at 80% 10%, ${p.accent}55, transparent 55%)` };
    case "aurora":
      return {
        backgroundImage: `radial-gradient(ellipse at 10% 0%, ${p.accent}66, transparent 55%), radial-gradient(ellipse at 95% 35%, ${p.muted}55, transparent 50%), radial-gradient(ellipse at 45% 110%, ${p.accent}44, transparent 60%)`,
      };
    case "grid":
      return { backgroundImage: `linear-gradient(90deg, ${p.muted}2e 1px, transparent 1px)`, backgroundSize: "calc(100% / 12) 100%" };
    case "confetti":
      return {
        backgroundImage: `radial-gradient(circle, ${p.accent}99 2px, transparent 2.5px), linear-gradient(45deg, transparent 45%, ${p.muted}55 45%, ${p.muted}55 55%, transparent 55%)`,
        backgroundSize: "22px 22px, 34px 34px",
      };
    case "blobs":
      return {
        backgroundImage: `radial-gradient(circle at 0% 100%, ${p.accent}33 0 32%, transparent 33%), radial-gradient(circle at 100% 0%, ${p.muted}33 0 26%, transparent 27%)`,
      };
    case "scanlines":
      return { backgroundImage: `repeating-linear-gradient(0deg, ${p.muted}1f 0 1px, transparent 1px 3px)` };
    case "glow":
      return { backgroundImage: `radial-gradient(ellipse at 50% 115%, ${p.accent}55, transparent 60%)` };
    case "satin":
      return { backgroundImage: `linear-gradient(135deg, ${p.surface}, ${p.bg} 60%)` };
    default:
      return {};
  }
}

/** Page background and panel style drawn from the theme tokens and palette (var(--accent) resolves on the root). */
function themeLook(theme: SiteTheme, p: PaletteDef): { root: CSSProperties; panel: CSSProperties } {
  const t = theme.tokens;
  return {
    root: { backgroundColor: p.bg, color: p.ink, fontFamily: t.font, "--accent": p.accent, ...textureOf(theme, p) } as CSSProperties,
    panel: {
      background: t.blur !== "0" ? `${p.surface}cc` : p.surface,
      borderRadius: t.radius,
      boxShadow: t.shadow,
      border: t.border,
      backdropFilter: t.blur !== "0" ? `blur(${t.blur})` : undefined,
      transition: `all ${t.motion}`,
    },
  };
}

/** A small sample of the theme for its picker card: one panel with letters in the theme font (decorative). */
export function ThemeSwatch({ theme, palette: p }: { theme: SiteTheme; palette: PaletteDef }) {
  const { root, panel } = themeLook(theme, p);
  return (
    <span aria-hidden="true" data-theme-swatch className="flex h-12 overflow-hidden rounded-lg border border-[var(--border-subtle)] p-2" style={root}>
      <span
        className="flex flex-1 items-center justify-between gap-1 px-2 motion-reduce:transition-none!"
        style={{ ...panel, borderRadius: `min(${theme.tokens.radius}, 12px)` }}
      >
        <span className="text-[13px] font-semibold leading-none">Aa</span>
        <span className="block h-2 w-5" style={{ background: p.accent, borderRadius: theme.tokens.radius === "0" ? 0 : 999 }} />
      </span>
    </span>
  );
}

/** Two pages of the user's site (home and list, or other roles the type has) drawn from the theme tokens, palette and layout style (no image). */
export function ThemePreview({
  category,
  themeId,
  paletteId,
  layoutId = "auto",
  dict,
}: {
  category: CategoryId | null;
  themeId: string;
  paletteId: string;
  layoutId?: LayoutId;
  dict: Dictionary;
}) {
  const found = findTheme(themeId, paletteId) ?? { theme: SITE_THEMES[0], palette: SITE_THEMES[0].palettes[0] };
  const { theme, palette: p } = found;
  const t = theme.tokens;
  const { root, panel } = themeLook(theme, p);
  // Miniature pages: a 16-20px radius would turn small tiles into circles.
  const small = `min(${t.radius}, 6px)`;
  const paint: Paint = {
    panel: { ...panel, borderRadius: small },
    ink: p.ink,
    muted: p.muted,
    accent: p.accent,
    media: { background: p.accent, opacity: 0.35, borderRadius: small },
    pill: t.radius !== "0",
  };
  const dot = (width: string, color = p.muted, height = 4): CSSProperties => ({
    width,
    height,
    background: color,
    borderRadius: paint.pill ? 999 : 0,
    opacity: color === p.muted ? 0.6 : 1,
  });
  const roles = previewRoles(category);
  const pages = roles
    .map((role) => {
      const key = patternKey(role, layoutId);
      const pattern = key ? `${patternText(dict, key)}${key.startsWith("fixed.") ? ` ${dict.wizard.layoutFixed}` : ""}` : dict.wizard.layoutAiPick;
      return `${dict.wizard.pageRoles[role]}: ${pattern}`;
    })
    .join("; ");
  const name = dict.wizard.themes[theme.id].name;

  return (
    <figure className="grid gap-2">
      <div aria-hidden="true" className="grid grid-cols-2 gap-2 overflow-hidden rounded-xl border border-[var(--border-subtle)] p-2" style={root}>
        {roles.map((role, i) => (
          <div key={i} className="flex min-h-40 flex-col gap-1.5">
            <div className="flex items-center justify-between gap-1 px-1.5 py-1 motion-reduce:transition-none!" style={panel}>
              {/* The theme name in the theme font, so the typeface shows at the preview's real size. */}
              <span className="min-w-0 truncate text-[10px] font-semibold leading-tight">{name}</span>
              <span className="flex shrink-0 gap-1">
                <span style={dot("10px")} />
                <span style={dot("10px")} />
                <span style={dot("10px", p.accent)} />
              </span>
            </div>
            <PagePattern role={role} layout={layoutId} paint={paint} />
          </div>
        ))}
      </div>
      <figcaption className="grid gap-0.5 text-xs text-muted-foreground">
        <span>
          {fmt(dict.wizard.previewLabel, {
            theme: name,
            palette: (dict.wizard.palettes as Record<string, string>)[p.id],
          })}
        </span>
        <span>
          {category && !hasFlexiblePages(category)
            ? fmt(dict.wizard.layoutPreviewFixed, { pages })
            : fmt(dict.wizard.layoutPreviewLabel, { style: dict.wizard.layouts[layoutId].name, pages })}
        </span>
      </figcaption>
    </figure>
  );
}
