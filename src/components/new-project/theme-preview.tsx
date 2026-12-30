import type { CSSProperties, ReactNode } from "react";
import { Heart, House, ImagePlus, Menu, Search, UserRound } from "lucide-react";
import { contrastRatio } from "@/lib/contrast";
import { defaultDesignPrefs, hasBothModes, isDarkColor, normalizeNavigation, type DesignPrefs } from "@/lib/design-prefs";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { patternKey, patternText, type LayoutId } from "@/lib/layout-styles";
import { hasFlexiblePages, previewRoles, type PageRole } from "@/lib/page-roles";
import { DEFAULT_TARGETS, type Target } from "@/lib/platform";
import type { CategoryId } from "@/lib/site-categories";
import { SITE_THEMES, findTheme, type PaletteDef, type SiteTheme } from "@/lib/site-themes";
import { cn } from "@/lib/utils";
import { defaultUxPrefs, type DevicePriority, type UxPrefs } from "@/lib/ux-prefs";
import { PagePattern, StyledIcon, type Paint } from "./page-pattern";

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
export function themeLook(theme: SiteTheme, p: PaletteDef): { root: CSSProperties; panel: CSSProperties } {
  const t = theme.tokens;
  return {
    root: { backgroundColor: p.bg, color: p.ink, fontFamily: t.font, "--accent": p.accent, ...textureOf(theme, p) } as CSSProperties,
    panel: {
      background: t.blur !== "0" ? `${p.surface}cc` : p.surface,
      borderRadius: t.radius,
      // The white half of an embossed shadow would glow on a dark page.
      boxShadow: isDarkColor(p.bg) ? t.shadow.replace(/rgba\(255, 255, 255, [\d.]+\)/g, "rgba(255, 255, 255, 0.08)") : t.shadow,
      border: t.border,
      backdropFilter: t.blur !== "0" ? `blur(${t.blur})` : undefined,
      transition: `all ${t.motion}`,
    },
  };
}

/** What PagePattern draws with; a design adds the user's choices. */
export function themePaint(theme: SiteTheme, p: PaletteDef, traits?: DesignPrefs): Paint {
  // Miniature pages: a 16-20px radius would turn small tiles into circles.
  const small = `min(${theme.tokens.radius}, 6px)`;
  return {
    panel: { ...themeLook(theme, p).panel, borderRadius: small },
    ink: p.ink,
    muted: p.muted,
    accent: p.accent,
    media: { background: p.accent, opacity: 0.35, borderRadius: small },
    pill: theme.tokens.radius !== "0",
    // A see-through line is made for the edge of a panel; around an empty field there is nothing else to see.
    field: theme.tokens.border.includes("rgba(") ? `1px solid ${p.muted}` : undefined,
    traits,
  };
}

/** Moves a #RRGGBB colour towards black (0) or white (255). */
function shade(hex: string, towards: 0 | 255, amount: number): string {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(c + (towards - c) * amount).toString(16).padStart(2, "0");
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

/** The palette in a colour mode: itself when it already suits, else derived as the AI is asked to, with the same hues and readable contrast. */
export function previewPalette(p: PaletteDef, mode: "light" | "dark"): PaletteDef {
  const dark = mode === "dark";
  if (isDarkColor(p.bg) === dark) return p;
  const bg = shade(p.ink, dark ? 0 : 255, 0.5);
  const surface = shade(bg, 255, dark ? 0.08 : 0.6);
  const readable = (color: string, min: number) => {
    let out = color;
    for (let step = 1; step <= 20 && [bg, surface].some((b) => contrastRatio(out, b) < min); step++) out = shade(color, dark ? 255 : 0, step / 20);
    return out;
  };
  // A black accent would only turn grey on a dark page; such a palette carries its colour in the surface.
  const accentChannels = [1, 3, 5].map((i) => parseInt(p.accent.slice(i, i + 2), 16));
  const blackAccent = Math.max(...accentChannels) < 48 && Math.max(...accentChannels) - Math.min(...accentChannels) < 16;
  const accent = readable(dark && blackAccent ? p.surface : p.accent, 3);
  const [black, white] = [shade(accent, 0, 1), shade(accent, 255, 1)];
  return {
    ...p,
    bg,
    surface,
    ink: readable(p.bg, 7),
    muted: readable(p.muted, 4.5),
    accent,
    accentInk: contrastRatio(black, accent) > contrastRatio(white, accent) ? black : white,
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

export type Device = "desktop" | "mobile";

/** The devices a preview shows, the one designed first in front. */
function devicesFor(targets: readonly Target[], priority: DevicePriority): Device[] {
  const order: Target[] = priority === "mobileFirst" ? ["mobile", "web"] : ["web", "mobile"];
  return order.filter((t) => targets.includes(t)).map((t) => (t === "web" ? "desktop" : "mobile"));
}

/** A browser window or a phone around a page, painted with the page's own background. */
export function DeviceFrame({
  device,
  theme,
  palette: p,
  mode,
  className,
  children,
}: {
  device: Device;
  theme: SiteTheme;
  palette: PaletteDef;
  mode?: "light" | "dark";
  className?: string;
  children: ReactNode;
}) {
  const phone = device === "mobile";
  return (
    <span
      data-device-frame={device}
      data-mode={mode}
      className={cn("flex min-h-0 min-w-0 flex-col gap-1 overflow-hidden p-1.5 pt-1", phone ? "mx-auto w-full max-w-32 rounded-xl border-2" : "rounded-md border", className)}
      style={{ ...themeLook(theme, p).root, borderColor: p.muted }}
    >
      <span className={cn("flex shrink-0 gap-0.5", phone && "justify-center")}>
        {(phone ? ["w-5"] : ["w-1", "w-1", "w-1"]).map((width, i) => (
          <span key={i} className={cn("block h-1 rounded-full", width)} style={{ background: p.muted }} />
        ))}
      </span>
      {children}
    </span>
  );
}

const NAV_ICONS = [House, Search, Heart, UserRound];

/** One page with its navigation, drawn from the design choices (spans only: it may sit in a label). A phone alone gets a bottom bar. */
export function SitePage({
  theme,
  palette: p,
  design,
  role,
  layout,
  device,
  brand,
  languages,
}: {
  theme: SiteTheme;
  palette: PaletteDef;
  design: DesignPrefs;
  role: PageRole;
  layout: LayoutId;
  device: Device;
  /** Site name set in the theme font; without it a bar stands in. */
  brand?: string;
  languages?: readonly string[];
}) {
  const paint = themePaint(theme, p, design);
  const navigation = design.navigation === "bottomNav" && device === "desktop" ? "topbar" : design.navigation;
  const panel = design.motionLevel === "none" ? { ...paint.panel, transition: undefined } : paint.panel;
  const bar = (width: string, color: string) => (
    <span className="block h-1 shrink-0" style={{ width, background: color, borderRadius: paint.pill ? 999 : 0 }} />
  );
  // A phone on a card, where only short bars fit beside each other.
  const tiny = device === "mobile" && !brand;
  // A bar beside an icon wraps out of sight where both do not fit, instead of running into what is next to it.
  const wrapAway = "h-2.5 flex-wrap overflow-hidden";
  const name = (
    <span data-site-name="" className={cn("flex min-w-0 items-center gap-1", !brand && design.brand.logo === "later" && wrapAway)}>
      {design.brand.logo === "later" && <ImagePlus aria-hidden="true" className="size-2.5 shrink-0" />}
      {brand ? (
        <span className={cn("min-w-0 truncate font-semibold leading-tight", design.textScale === "xlarge" ? "text-[15px]" : design.textScale === "large" ? "text-[13px]" : "text-[10px]")}>{brand}</span>
      ) : (
        // The logo icon alone already fills the small bar.
        !(tiny && design.brand.logo === "later") && bar(tiny ? "10px" : "18px", p.ink)
      )}
    </span>
  );
  const links = (stacked: boolean) =>
    // A card (no brand name) is too low for four links under each other.
    NAV_ICONS.slice(0, stacked && !brand ? 3 : 4).map((icon, i) => (
      <span key={i} className={cn("flex items-center gap-1", stacked && design.iconStyle !== "none" && wrapAway)} style={{ color: i ? p.muted : p.accent }}>
        <StyledIcon icon={icon} iconStyle={design.iconStyle} className="size-2.5" />
        {((stacked && !tiny) || design.iconStyle === "none") && bar(stacked && design.iconStyle !== "none" ? "50%" : "12px", i ? p.muted : p.accent)}
      </span>
    ));
  const chip = languages && <span className="shrink-0 text-[8px] font-semibold leading-none">{languages.join(" ").toUpperCase()}</span>;

  return (
    <span data-nav={navigation} className={cn("flex min-h-0 min-w-0 flex-1 gap-1.5", navigation !== "sidebar" && "flex-col")}>
      {navigation === "sidebar" ? (
        <span className="flex w-[32%] shrink-0 flex-col gap-1 p-1 motion-reduce:transition-none!" style={panel}>
          {name}
          {links(true)}
          {chip}
        </span>
      ) : (
        <span className="flex shrink-0 items-center justify-between gap-1 px-1.5 py-1 motion-reduce:transition-none!" style={panel}>
          {name}
          <span className="flex shrink-0 items-center gap-1">
            {chip}
            {(navigation === "topbar" || navigation === "megaMenu") && [p.muted, p.muted, p.accent].map((color, i) => <span key={i}>{bar(tiny ? "6px" : "10px", color)}</span>)}
            {navigation === "hamburger" && <Menu aria-hidden="true" className="size-3" />}
          </span>
        </span>
      )}
      {navigation === "megaMenu" && (
        <span className="grid shrink-0 grid-cols-3 gap-1.5 px-1.5 py-1 motion-reduce:transition-none!" style={{ ...panel, borderColor: p.accent }}>
          {[0, 1, 2].map((i) => (
            <span key={i} className="grid gap-1">
              {bar("70%", p.accent)}
              {bar("90%", p.muted)}
            </span>
          ))}
        </span>
      )}
      {navigation === "topTabs" && (
        <span className="flex shrink-0 gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="flex h-2.5 flex-1 items-center justify-center" style={{ background: i ? p.surface : p.accent, borderBottom: `2px solid ${i ? p.muted : p.accent}` }}>
              {bar("50%", i ? p.muted : p.accentInk)}
            </span>
          ))}
        </span>
      )}
      {/* Clipped so that a page longer than the phone ends at the bar instead of running under it. */}
      <span className={cn("flex min-h-0 min-w-0 flex-1 flex-col", brand && "@container", navigation === "bottomNav" && "overflow-hidden")}>
        <PagePattern role={role} layout={layout} paint={paint} />
      </span>
      {navigation === "bottomNav" && (
        <span className="flex shrink-0 items-center justify-around px-1 py-1 motion-reduce:transition-none!" style={panel}>{links(false)}</span>
      )}
    </span>
  );
}

/** The two pages with every design choice drawn, each in a device of the chosen platforms; both colour modes get a page each. */
function ChosenPages({
  theme,
  palette,
  design,
  ux: { devicePriority, contentLanguages },
  targets,
  roles,
  layout,
  name,
}: {
  theme: SiteTheme;
  palette: PaletteDef;
  design: DesignPrefs;
  ux: UxPrefs;
  targets: readonly Target[];
  roles: readonly PageRole[];
  layout: LayoutId;
  name: string;
}) {
  const d = { ...design, navigation: normalizeNavigation(design.navigation, targets) };
  const devices = devicesFor(targets, devicePriority);
  const both = hasBothModes(d.colorMode);
  const mode = d.colorMode === "dark" ? "dark" : "light";
  const modes = both ? (["light", "dark"] as const) : ([mode, mode] as const);
  const [first, second] = modes.map((mode) => previewPalette(palette, mode));
  const wideFirst = devices.length === 2 && devicePriority === "desktopFirst";
  // Two browser windows are drawn at the full width, one above the other.
  const stacked = !devices.includes("mobile");
  const split = stacked ? "180deg" : "90deg";
  const cut = wideFirst ? "62%" : "50%";
  return (
    <div
      aria-hidden="true"
      data-color-mode={d.colorMode}
      data-navigation={d.navigation}
      data-imagery={d.imagery}
      data-icon-style={d.iconStyle}
      data-density={d.density}
      data-text-scale={d.textScale}
      data-motion={d.motionLevel}
      data-devices={devices.join(" ")}
      className={cn(
        "grid gap-2 overflow-hidden rounded-xl border border-[var(--border-subtle)] p-2",
        stacked ? "auto-rows-fr" : wideFirst ? "grid-cols-[5fr_3fr]" : "grid-cols-2",
      )}
      style={
        !both
          ? themeLook(theme, first).root
          : { backgroundImage: `linear-gradient(${split}, ${first.bg} ${cut}, ${second.bg} ${cut})`, backgroundOrigin: "border-box" }
      }
    >
      {roles.map((role, i) => {
        const device = devices[i] ?? devices[0];
        const page = i ? second : first;
        return (
          <DeviceFrame key={i} device={device} theme={theme} palette={page} mode={modes[i]}>
            <SitePage
              theme={theme}
              palette={page}
              design={d}
              role={role}
              layout={layout}
              device={device}
              brand={d.brand.name || name}
              languages={contentLanguages}
            />
          </DeviceFrame>
        );
      })}
    </div>
  );
}

/**
 * Two pages of the user's site (home and list, or other roles the type has) drawn from the theme tokens, palette and layout
 * style (no image). Any of the design, UX or platform choices adds navigation, device frames and the rest of the design.
 */
export function ThemePreview({
  category,
  themeId,
  paletteId,
  layoutId = "auto",
  dict,
  design,
  ux,
  targets,
  outputLanguage = "en",
}: {
  category: CategoryId | null;
  themeId: string;
  paletteId: string;
  layoutId?: LayoutId;
  dict: Dictionary;
  design?: DesignPrefs;
  ux?: UxPrefs;
  targets?: readonly Target[];
  outputLanguage?: string;
}) {
  const found = findTheme(themeId, paletteId) ?? { theme: SITE_THEMES[0], palette: SITE_THEMES[0].palettes[0] };
  const { theme, palette: p } = found;
  const { root, panel } = themeLook(theme, p);
  const paint = themePaint(theme, p);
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

  const platforms = targets?.length ? targets : DEFAULT_TARGETS;

  return (
    <figure className="grid gap-2">
      {design || ux || targets ? (
        <ChosenPages
          theme={theme}
          palette={p}
          design={design ?? defaultDesignPrefs(category, { themeId, paletteId }, platforms)}
          ux={ux ?? defaultUxPrefs(category, [], outputLanguage, platforms)}
          targets={platforms}
          roles={roles}
          layout={layoutId}
          name={name}
        />
      ) : (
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
      )}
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
