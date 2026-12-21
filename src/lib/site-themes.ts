/**
 * Visual styles for the site FUSE generates, not the FUSE UI, so these colours
 * are exempt from the FUSE palette. Names: wizard.themes.<id>.name|desc and
 * wizard.palettes.<paletteId>. Fonts are system stacks (no font files).
 */
export type ThemeId = "glass" | "smooth" | "minimal" | "retro-pixel";
export type PaletteDef = { id: string; bg: string; surface: string; ink: string; muted: string; accent: string; accentInk: string };
export type SiteTheme = {
  id: ThemeId;
  palettes: readonly [PaletteDef, PaletteDef];
  tokens: { radius: string; shadow: string; border: string; blur: string; font: string; texture: string; motion: string };
};

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export const SITE_THEMES: readonly SiteTheme[] = [
  {
    id: "glass",
    tokens: {
      radius: "16px",
      shadow: "0 8px 32px rgba(0, 0, 0, 0.25)",
      border: "1px solid rgba(255, 255, 255, 0.18)",
      blur: "12px",
      font: SANS,
      texture: "frosted",
      motion: "200ms ease-out",
    },
    palettes: [
      { id: "glass-ocean", bg: "#0B1E2D", surface: "#13304A", ink: "#EAF4FB", muted: "#9DB8CC", accent: "#5CC8E8", accentInk: "#06222E" },
      { id: "glass-dusk", bg: "#1C1630", surface: "#2A2145", ink: "#F3EEFF", muted: "#B7A9D6", accent: "#F2A65A", accentInk: "#2B1606" },
    ],
  },
  {
    id: "smooth",
    tokens: {
      radius: "20px",
      shadow: "0 12px 40px rgba(0, 0, 0, 0.12)",
      border: "1px solid rgba(0, 0, 0, 0.04)",
      blur: "0",
      font: SANS,
      texture: "soft-gradient",
      motion: "320ms cubic-bezier(0.22, 1, 0.36, 1)",
    },
    palettes: [
      { id: "smooth-peach", bg: "#FFF6F0", surface: "#FFFFFF", ink: "#2A1F1A", muted: "#6E5D54", accent: "#C2410C", accentInk: "#FFFFFF" },
      { id: "smooth-sage", bg: "#F2F6F1", surface: "#FFFFFF", ink: "#1E2A22", muted: "#56655B", accent: "#2F6B4F", accentInk: "#FFFFFF" },
    ],
  },
  {
    id: "minimal",
    tokens: {
      radius: "4px",
      shadow: "none",
      border: "1px solid rgba(128, 128, 128, 0.3)",
      blur: "0",
      font: '"Helvetica Neue", Arial, system-ui, sans-serif',
      texture: "none",
      motion: "150ms linear",
    },
    palettes: [
      { id: "minimal-paper", bg: "#FAFAFA", surface: "#FFFFFF", ink: "#111111", muted: "#5C5C5C", accent: "#1F4FD8", accentInk: "#FFFFFF" },
      { id: "minimal-ink", bg: "#121212", surface: "#1C1C1C", ink: "#F2F2F2", muted: "#A3A3A3", accent: "#E8E8E8", accentInk: "#121212" },
    ],
  },
  {
    id: "retro-pixel",
    tokens: {
      radius: "0",
      shadow: "4px 4px 0 rgba(0, 0, 0, 0.9)",
      border: "2px solid currentColor",
      blur: "0",
      font: 'ui-monospace, "Cascadia Mono", "Courier New", monospace',
      texture: "pixel-grid",
      motion: "160ms steps(4)",
    },
    palettes: [
      { id: "retro-pixel-arcade", bg: "#1A1033", surface: "#2B1B52", ink: "#F8F4E3", muted: "#C2B8E0", accent: "#FFD23F", accentInk: "#1A1033" },
      { id: "retro-pixel-meadow", bg: "#E0F0C8", surface: "#C8DFA8", ink: "#1F3A1F", muted: "#3E5E2E", accent: "#306230", accentInk: "#E0F0C8" },
    ],
  },
];

export function findTheme(themeId: string, paletteId: string): { theme: SiteTheme; palette: PaletteDef } | null {
  const theme = SITE_THEMES.find((t) => t.id === themeId);
  const palette = theme?.palettes.find((p) => p.id === paletteId);
  return theme && palette ? { theme, palette } : null;
}
