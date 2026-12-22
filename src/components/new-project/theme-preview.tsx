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
    case "frosted":
      return { backgroundImage: `radial-gradient(circle at 80% 10%, ${p.accent}55, transparent 55%)` };
    default:
      return {};
  }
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
  const panel: CSSProperties = {
    background: theme.tokens.texture === "frosted" ? `${p.surface}cc` : p.surface,
    borderRadius: t.radius,
    boxShadow: t.shadow,
    border: t.border,
    backdropFilter: t.blur !== "0" ? `blur(${t.blur})` : undefined,
    transition: `all ${t.motion}`,
  };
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

  return (
    <figure className="grid gap-2">
      <div
        aria-hidden="true"
        className="grid grid-cols-2 gap-2 overflow-hidden rounded-xl border border-[var(--border-subtle)] p-2"
        style={{ background: p.bg, color: p.ink, fontFamily: t.font, ...textureOf(theme, p) }}
      >
        {roles.map((role, i) => (
          <div key={i} className="flex min-h-40 flex-col gap-1.5">
            <div className="flex items-center justify-between px-1.5 py-1 motion-reduce:transition-none!" style={panel}>
              <span style={dot("30%", p.ink, 5)} />
              <span className="flex gap-1">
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
            theme: dict.wizard.themes[theme.id].name,
            palette: (dict.wizard.palettes as Record<string, string>)[p.id],
          })}
        </span>
        <span>
          {category && !hasFlexiblePages(category) ? `${pages}.` : fmt(dict.wizard.layoutPreviewLabel, { style: dict.wizard.layouts[layoutId].name, pages })}
        </span>
      </figcaption>
    </figure>
  );
}
