import { z } from "zod";
import type { Dictionary } from "@/lib/i18n";
import { DEFAULT_TARGETS } from "./platform";
import type { CategoryId } from "./site-categories";
import { findTheme } from "./site-themes";
import { safeFreeText } from "./sanitize";

export const COLOR_MODES = ["light", "dark", "system", "device"] as const;
export const NAVIGATIONS = ["topbar", "megaMenu", "topTabs", "sidebar", "bottomNav", "hamburger"] as const;
export const IMAGERY = ["photo", "illustration", "iconic", "minimal", "video", "threeD", "pattern"] as const;
export const ICON_STYLES = ["outline", "filled", "duotone", "rounded", "none"] as const;
export const DENSITIES = ["spacious", "comfortable", "standard", "compact"] as const;
export const TEXT_SCALES = ["standard", "large", "xlarge"] as const;
export const MOTION_LEVELS = ["none", "subtle", "scroll", "expressive"] as const;
export const LOGO_MODES = ["text", "monogram", "symbol", "later"] as const;
export const CONTENT_SOURCES = ["mine", "aiSample", "mixed", "import"] as const;

export type ColorMode = (typeof COLOR_MODES)[number];
export type Navigation = (typeof NAVIGATIONS)[number];
export type Imagery = (typeof IMAGERY)[number];
export type IconStyle = (typeof ICON_STYLES)[number];
export type Density = (typeof DENSITIES)[number];
export type TextScale = (typeof TEXT_SCALES)[number];
export type MotionLevel = (typeof MOTION_LEVELS)[number];

export interface DesignContent {
  source: (typeof CONTENT_SOURCES)[number];
  initialItems?: number;
  references: string[];
}

export interface DesignPrefs {
  colorMode: ColorMode;
  navigation: Navigation;
  imagery: Imagery;
  iconStyle: IconStyle;
  density: Density;
  textScale: TextScale;
  motionLevel: MotionLevel;
  brand: { name: string; tagline: string; logo: (typeof LOGO_MODES)[number] };
  content?: DesignContent;
}

const NAV_CATEGORIES: readonly CategoryId[] = ["saas", "lms", "docs"];
const BOTTOM_NAV_CATEGORIES: readonly CategoryId[] = ["ecommerce", "marketplace", "community"];
const PHOTO_CATEGORIES: readonly CategoryId[] = ["portfolio", "restaurant", "hotel", "event", "ecommerce", "marketplace", "clinic", "news"];

/** Smart defaults for the Design step; theme/target-aware, never mutates the theme itself. */
export function defaultDesignPrefs(
  category: CategoryId | null,
  theme: { themeId?: string; paletteId?: string } | null | undefined,
  targets: readonly string[] = DEFAULT_TARGETS,
): DesignPrefs {
  const hasMobile = targets.includes("mobile");
  // On a phone alone there is no room for a bar with links or a column of them.
  const navigation: Navigation = hasMobile && (!targets.includes("web") || (category && BOTTOM_NAV_CATEGORIES.includes(category)))
    ? "bottomNav"
    : category && NAV_CATEGORIES.includes(category)
      ? "sidebar"
      : "topbar";
  // The pages of an API are only its documentation.
  const imagery: Imagery = category === "docs" || category === "api"
    ? "minimal"
    : category && PHOTO_CATEGORIES.includes(category)
      ? "photo"
      : "illustration";
  const palette = theme?.themeId ? findTheme(theme.themeId, theme.paletteId ?? "")?.palette : undefined;
  return {
    colorMode: palette && isDarkColor(palette.bg) ? "dark" : "light",
    navigation,
    imagery,
    iconStyle: "outline",
    density: category && NAV_CATEGORIES.includes(category) ? "compact" : "standard",
    textScale: "standard",
    motionLevel: "subtle",
    brand: { name: "", tagline: "", logo: "text" },
  };
}

export function normalizeNavigation(navigation: Navigation, targets: readonly string[]): Navigation {
  return navigation === "bottomNav" && !targets.includes("mobile") ? "hamburger" : navigation;
}

const refSchema = z
  .string()
  .trim()
  .max(200)
  .refine((v) => {
    try {
      return new URL(v).protocol === "https:";
    } catch {
      return false;
    }
  });

/** Keeps up to three unique valid https reference URLs from the textarea text. */
export function parseReferenceLines(raw: string): string[] {
  const out: string[] = [];
  for (const token of raw.split(/\s+/)) {
    if (out.length >= 3) break;
    const value = token.trim();
    if (!value || value.length > 200 || out.includes(value)) continue;
    try {
      if (new URL(value).protocol !== "https:") continue;
    } catch {
      continue;
    }
    out.push(value);
  }
  return out;
}

const designSchema = z.object({
  colorMode: z.enum(COLOR_MODES),
  navigation: z.enum(NAVIGATIONS),
  imagery: z.enum(IMAGERY),
  iconStyle: z.enum(ICON_STYLES),
  density: z.enum(DENSITIES),
  textScale: z.enum(TEXT_SCALES),
  motionLevel: z.enum(MOTION_LEVELS),
  brand: z.object({
    name: z.string().max(60).optional().default(""),
    tagline: z.string().max(120).optional().default(""),
    logo: z.enum(LOGO_MODES).optional().default("text"),
  }),
  content: z
    .object({
      source: z.enum(CONTENT_SOURCES),
      initialItems: z.number().int().min(0).max(500).optional(),
      references: z.array(refSchema).max(3).optional().default([]),
    })
    .optional(),
});

export function parseDesignPrefs(raw: unknown): DesignPrefs | null {
  if (raw === null || raw === undefined) return null;
  const parsed = designSchema.parse(raw);
  return {
    ...parsed,
    brand: {
      name: safeFreeText(parsed.brand.name),
      tagline: safeFreeText(parsed.brand.tagline),
      logo: parsed.brand.logo,
    },
    ...(parsed.content
      ? {
          content: {
            ...parsed.content,
            references: parsed.content.references.map((r) => safeFreeText(r)),
          },
        }
      : {}),
  };
}

export function isDarkColor(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.45;
}

/** Both colour modes are drawn and built. */
export const hasBothModes = (mode: ColorMode): boolean => mode === "system" || mode === "device";

const LOGO_BRIEF: Record<DesignPrefs["brand"]["logo"], string> = {
  text: "Logo: text wordmark.",
  monogram: "Logo: a monogram of the brand's initials, drawn as SVG, beside the brand name.",
  symbol: "Logo: a simple abstract symbol drawn as SVG, beside the brand name.",
  later: "Logo: a text wordmark for now; the user will supply a logo later.",
};
const CONTENT_BRIEF: Partial<Record<DesignContent["source"], string>> = {
  import: "import (the user moves the content over from an existing site; keep the content models easy to import into)",
};

/** English prompt lines for the Design step; "" for null. */
export function designBrief(
  prefs: DesignPrefs | null | undefined,
  dictEn: Dictionary,
  theme?: { themeId?: string; paletteId?: string } | null,
): string {
  if (!prefs) return "";
  const d = (dictEn.wizard as unknown as { design: Record<string, { items?: Record<string, { name?: string }> }> }).design;
  const label = (group: string, value: string) => d?.[group]?.items?.[value]?.name ?? value;
  const lines: string[] = [];
  const palette = theme?.themeId ? findTheme(theme.themeId, theme.paletteId ?? "") : null;
  const darkPalette = palette ? isDarkColor(palette.palette.bg) : false;

  if (prefs.colorMode === "system") {
    lines.push("Color mode: support light and dark with a toggle, respect prefers-color-scheme.");
  } else if (prefs.colorMode === "device") {
    lines.push("Color mode: support light and dark by prefers-color-scheme only, without a toggle.");
  } else {
    lines.push(`Color mode: ${prefs.colorMode}`);
  }
  if (palette) {
    if ((prefs.colorMode === "dark" || hasBothModes(prefs.colorMode)) && !darkPalette) {
      lines.push("Derive a dark variant of the palette keeping text contrast ≥ 4.5:1 and accent ≥ 3:1.");
    } else if ((prefs.colorMode === "light" || hasBothModes(prefs.colorMode)) && darkPalette) {
      lines.push("Derive a light variant of the palette keeping text contrast ≥ 4.5:1 and accent ≥ 3:1.");
    }
  }
  lines.push(`Navigation pattern: ${label("navigation", prefs.navigation)}.`);
  lines.push(`Imagery style: ${label("imagery", prefs.imagery)}.`);
  lines.push(`Icon style: ${label("iconStyle", prefs.iconStyle)}.`);
  lines.push(
    `Density: ${label("density", prefs.density)}; text scale: ${label("textScale", prefs.textScale)}.`,
  );
  lines.push(
    `Motion level: ${label("motionLevel", prefs.motionLevel)}; always respect prefers-reduced-motion.`,
  );
  if (prefs.brand.name) lines.push(`Brand name: ${prefs.brand.name}.`);
  if (prefs.brand.tagline) lines.push(`Brand tagline: ${prefs.brand.tagline}.`);
  lines.push(LOGO_BRIEF[prefs.brand.logo]);
  if (prefs.content) {
    lines.push(`Content source: ${CONTENT_BRIEF[prefs.content.source] ?? prefs.content.source}${prefs.content.initialItems !== undefined ? ` (${prefs.content.initialItems} initial items)` : ""}.`);
    if (prefs.content.references.length > 0) {
      lines.push(
        `Style references (for visual tone only; do not copy content or brands): ${prefs.content.references.join(", ")}.`,
      );
    }
  }
  return lines.join("\n");
}
