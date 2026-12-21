import type { CSSProperties } from "react";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import type { CategoryId } from "@/lib/site-categories";
import { SITE_THEMES, findTheme, type PaletteDef, type SiteTheme } from "@/lib/site-themes";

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

/** A first-page skeleton of the user's site drawn from the theme tokens and palette (no image). */
export function ThemePreview({
  category,
  themeId,
  paletteId,
  dict,
}: {
  category: CategoryId | null;
  themeId: string;
  paletteId: string;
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
  const bar = (width: string, color = p.muted, height = 6): CSSProperties => ({
    width,
    height,
    background: color,
    borderRadius: t.radius === "0" ? 0 : 999,
    opacity: color === p.muted ? 0.6 : 1,
  });
  const button: CSSProperties = {
    background: p.accent,
    color: p.accentInk,
    borderRadius: t.radius,
    boxShadow: t.shadow,
    border: t.border,
    padding: "4px 12px",
    fontSize: 10,
    fontWeight: 600,
  };
  // Shops show product images on their cards; an API site shows code.
  const media = category === "ecommerce" || category === "marketplace" || category === "news" || category === "lms";

  return (
    <figure className="grid gap-2">
      <div
        aria-hidden="true"
        className="overflow-hidden rounded-xl border border-[var(--border-subtle)]"
        style={{ background: p.bg, color: p.ink, fontFamily: t.font, ...textureOf(theme, p) }}
      >
        <div className="flex flex-col gap-3 p-3">
          <div className="flex items-center justify-between px-3 py-2 motion-reduce:transition-none!" style={panel}>
            <span style={bar("22%", p.ink, 8)} />
            <span className="flex gap-2">
              <span style={bar("28px")} />
              <span style={bar("28px")} />
              <span style={bar("28px")} />
            </span>
          </div>

          <div className="flex items-center gap-3 p-4 motion-reduce:transition-none!" style={panel}>
            <div className="flex flex-1 flex-col gap-2">
              <span style={bar("80%", p.ink, 10)} />
              <span style={bar("60%", p.ink, 10)} />
              <span style={bar("90%")} />
              <span className="mt-1 self-start" style={button}>
                {"→"}
              </span>
            </div>
            {category === "api" ? (
              <div className="flex w-2/5 flex-col gap-1.5 p-2" style={{ background: p.bg, borderRadius: t.radius, border: t.border }}>
                <span style={bar("70%", p.accent, 4)} />
                <span style={bar("90%", p.muted, 4)} />
                <span style={bar("50%", p.muted, 4)} />
                <span style={bar("80%", p.accent, 4)} />
              </div>
            ) : (
              <div className="aspect-[4/3] w-2/5" style={{ background: p.accent, opacity: 0.35, borderRadius: t.radius }} />
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex flex-col gap-1.5 p-2 motion-reduce:transition-none!" style={panel}>
                {media && <div className="aspect-[4/3] w-full" style={{ background: p.muted, opacity: 0.3, borderRadius: t.radius }} />}
                <span style={bar("80%", p.ink)} />
                <span style={bar("55%")} />
              </div>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="text-xs text-muted-foreground">
        {fmt(dict.wizard.previewLabel, {
          theme: dict.wizard.themes[theme.id].name,
          palette: (dict.wizard.palettes as Record<string, string>)[p.id],
        })}
      </figcaption>
    </figure>
  );
}
