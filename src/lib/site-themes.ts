/**
 * Visual styles for the site FUSE generates, not the FUSE UI, so these colours
 * are exempt from the FUSE palette. Names: wizard.themes.<id>.name|desc,
 * wizard.palettes.<paletteId> and wizard.themeGroups.<group>. Fonts are system
 * stacks (no font files); `googleFont` is only a suggestion passed to the AI
 * (each name checked against fonts.googleapis.com/css2). `var(--accent)` in a
 * token means the palette's accent; currentColor is the palette's ink. `recommendedFor` is FUSE's own design
 * judgement, not research.
 */
import type { CategoryId } from "./site-categories";

export type ThemeId =
  | "glass"
  | "smooth"
  | "minimal"
  | "neumorphic"
  | "aurora"
  | "corporate"
  | "editorial"
  | "swiss"
  | "academic"
  | "brutalist"
  | "clay"
  | "memphis"
  | "organic"
  | "riso"
  | "terminal"
  | "neon"
  | "luxury";
export type ThemeGroup = "modern" | "professional" | "expressive" | "dark";
export const THEME_GROUPS: readonly ThemeGroup[] = ["modern", "professional", "expressive", "dark"];
export type PaletteDef = { id: string; bg: string; surface: string; ink: string; muted: string; accent: string; accentInk: string };
export type SiteTheme = {
  id: ThemeId;
  group: ThemeGroup;
  recommendedFor: readonly CategoryId[];
  palettes: readonly [PaletteDef, PaletteDef, PaletteDef];
  tokens: { radius: string; shadow: string; border: string; blur: string; font: string; texture: string; motion: string };
  /** Display faces are for headings only; body text then stays in the token's font stack. */
  googleFont?: { family: string; role: "headings" | "headings and body" };
  /** Extra English rules for the AI brief. */
  note?: string;
};

/** For the original themes whose faint panel border stays as saved. */
const controlNote = (name: string) =>
  `${name}: the panel border is decorative; buttons, inputs and other controls need their own boundary with at least 3:1 contrast against their background (WCAG 1.4.11).`;

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export const SITE_THEMES: readonly SiteTheme[] = [
  {
    id: "glass",
    group: "modern",
    recommendedFor: ["saas", "event"],
    tokens: {
      radius: "16px",
      shadow: "0 8px 32px rgba(0, 0, 0, 0.25)",
      border: "1px solid rgba(255, 255, 255, 0.18)",
      blur: "12px",
      font: SANS,
      texture: "frosted",
      motion: "200ms ease-out",
    },
    note: controlNote("Glass"),
    palettes: [
      { id: "glass-ocean", bg: "#0B1E2D", surface: "#13304A", ink: "#EAF4FB", muted: "#9DB8CC", accent: "#5CC8E8", accentInk: "#06222E" },
      { id: "glass-dusk", bg: "#1C1630", surface: "#2A2145", ink: "#F3EEFF", muted: "#B7A9D6", accent: "#F2A65A", accentInk: "#2B1606" },
      { id: "glass-midnight", bg: "#0A0F1F", surface: "#161E36", ink: "#EEF2FF", muted: "#A5B0D0", accent: "#8B9CFF", accentInk: "#0A0F1F" },
    ],
  },
  {
    id: "smooth",
    group: "modern",
    recommendedFor: ["marketplace", "ecommerce", "lms", "clinic", "hotel", "nonprofit", "community"],
    tokens: {
      radius: "20px",
      shadow: "0 12px 40px rgba(0, 0, 0, 0.12)",
      border: "1px solid rgba(0, 0, 0, 0.04)",
      blur: "0",
      font: SANS,
      texture: "soft-gradient",
      motion: "320ms cubic-bezier(0.22, 1, 0.36, 1)",
    },
    note: controlNote("Smooth"),
    palettes: [
      { id: "smooth-peach", bg: "#FFF6F0", surface: "#FFFFFF", ink: "#2A1F1A", muted: "#6E5D54", accent: "#C2410C", accentInk: "#FFFFFF" },
      { id: "smooth-sage", bg: "#F2F6F1", surface: "#FFFFFF", ink: "#1E2A22", muted: "#56655B", accent: "#2F6B4F", accentInk: "#FFFFFF" },
      { id: "smooth-sky", bg: "#F0F6FF", surface: "#FFFFFF", ink: "#16233A", muted: "#4E5D75", accent: "#2459C9", accentInk: "#FFFFFF" },
    ],
  },
  {
    id: "minimal",
    group: "modern",
    recommendedFor: ["marketplace", "ecommerce", "company", "portfolio", "blog", "jobs", "docs"],
    tokens: {
      radius: "4px",
      shadow: "none",
      border: "1px solid rgba(128, 128, 128, 0.3)",
      blur: "0",
      font: '"Helvetica Neue", Arial, system-ui, sans-serif',
      texture: "none",
      motion: "150ms linear",
    },
    note: controlNote("Minimal"),
    palettes: [
      { id: "minimal-paper", bg: "#FAFAFA", surface: "#FFFFFF", ink: "#111111", muted: "#5C5C5C", accent: "#1F4FD8", accentInk: "#FFFFFF" },
      { id: "minimal-ink", bg: "#121212", surface: "#1C1C1C", ink: "#F2F2F2", muted: "#A3A3A3", accent: "#E8E8E8", accentInk: "#121212" },
      { id: "minimal-sand", bg: "#F7F3EC", surface: "#FFFFFF", ink: "#1C1A17", muted: "#5C564C", accent: "#8C3B1A", accentInk: "#FFFFFF" },
    ],
  },
  {
    id: "neumorphic",
    group: "modern",
    recommendedFor: ["saas", "lms"],
    tokens: {
      radius: "18px",
      shadow: "6px 6px 14px rgba(0, 0, 0, 0.16), -6px -6px 14px rgba(255, 255, 255, 0.85)",
      border: "1px solid rgba(0, 0, 0, 0.45)",
      blur: "0",
      font: SANS,
      texture: "none",
      motion: "240ms ease",
    },
    note: "Neumorphic: buttons, inputs and other controls keep a visible border with at least 3:1 contrast against their background (WCAG 1.4.11); never rely on the soft shadow alone.",
    palettes: [
      { id: "neumorphic-cloud", bg: "#E4E8EE", surface: "#E4E8EE", ink: "#1F2937", muted: "#4B5563", accent: "#3B5BDB", accentInk: "#FFFFFF" },
      { id: "neumorphic-sand", bg: "#EFE9E1", surface: "#EFE9E1", ink: "#2D2620", muted: "#5E544A", accent: "#9A4A1C", accentInk: "#FFFFFF" },
      { id: "neumorphic-mint", bg: "#E3EEEA", surface: "#E3EEEA", ink: "#1C2B27", muted: "#4A5E58", accent: "#1F6E5A", accentInk: "#FFFFFF" },
    ],
  },
  {
    id: "aurora",
    group: "modern",
    recommendedFor: ["saas", "event"],
    tokens: {
      radius: "24px",
      shadow: "0 20px 50px rgba(0, 0, 0, 0.18)",
      border: "1px solid color-mix(in srgb, currentColor 60%, transparent)",
      blur: "8px",
      font: SANS,
      texture: "aurora",
      motion: "400ms cubic-bezier(0.22, 1, 0.36, 1)",
    },
    note: "Aurora: a soft gradient of the accent and muted colours sits behind the page; keep body text on solid surfaces, never directly on the gradient.",
    palettes: [
      { id: "aurora-borealis", bg: "#0E1525", surface: "#17213A", ink: "#F1F5FF", muted: "#A9B6D3", accent: "#6EE7B7", accentInk: "#052E1F" },
      { id: "aurora-pastel", bg: "#F6F3FF", surface: "#FFFFFF", ink: "#231942", muted: "#5B5279", accent: "#7C3AED", accentInk: "#FFFFFF" },
      { id: "aurora-sunrise", bg: "#FFF4EE", surface: "#FFFFFF", ink: "#2B1A14", muted: "#6B4F43", accent: "#C2185B", accentInk: "#FFFFFF" },
    ],
  },
  {
    id: "corporate",
    group: "professional",
    recommendedFor: ["marketplace", "clinic", "company", "jobs", "school"],
    tokens: {
      radius: "6px",
      shadow: "0 1px 3px rgba(0, 0, 0, 0.12)",
      border: "1px solid color-mix(in srgb, currentColor 60%, transparent)",
      blur: "0",
      font: SANS,
      texture: "none",
      motion: "150ms ease",
    },
    palettes: [
      { id: "corporate-navy", bg: "#F5F7FA", surface: "#FFFFFF", ink: "#0F1E33", muted: "#4A5568", accent: "#1E4E8C", accentInk: "#FFFFFF" },
      { id: "corporate-slate", bg: "#F3F4F6", surface: "#FFFFFF", ink: "#111827", muted: "#4B5563", accent: "#0F6CBD", accentInk: "#FFFFFF" },
      { id: "corporate-night", bg: "#0F172A", surface: "#1E293B", ink: "#E2E8F0", muted: "#94A3B8", accent: "#60A5FA", accentInk: "#0B1A33" },
    ],
  },
  {
    id: "editorial",
    group: "professional",
    recommendedFor: ["news", "blog", "nonprofit"],
    tokens: {
      radius: "0",
      shadow: "none",
      border: "1px solid currentColor",
      blur: "0",
      font: 'Georgia, "Times New Roman", Times, serif',
      texture: "none",
      motion: "200ms ease",
    },
    googleFont: { family: "Playfair Display", role: "headings" },
    note: "Magazine: large serif headings, thin rules between sections, square corners.",
    palettes: [
      { id: "editorial-newsprint", bg: "#F7F4EC", surface: "#FFFDF7", ink: "#1A1A1A", muted: "#555049", accent: "#B3261E", accentInk: "#FFFFFF" },
      { id: "editorial-noir", bg: "#141414", surface: "#1E1E1E", ink: "#F2EFE8", muted: "#ADA79C", accent: "#E8C547", accentInk: "#141414" },
      { id: "editorial-indigo", bg: "#F4F6FB", surface: "#FFFFFF", ink: "#101828", muted: "#4A5468", accent: "#1D3FAF", accentInk: "#FFFFFF" },
    ],
  },
  {
    id: "swiss",
    group: "professional",
    recommendedFor: ["company", "news", "portfolio", "jobs"],
    tokens: {
      radius: "0",
      shadow: "none",
      border: "1px solid currentColor",
      blur: "0",
      font: '"Helvetica Neue", Helvetica, Arial, sans-serif',
      texture: "grid",
      motion: "120ms linear",
    },
    googleFont: { family: "Inter", role: "headings and body" },
    note: "Swiss: bold sans-serif headings on a strict column grid, no decoration.",
    palettes: [
      { id: "swiss-red", bg: "#FFFFFF", surface: "#EDEDED", ink: "#111111", muted: "#4D4D4D", accent: "#D20A11", accentInk: "#FFFFFF" },
      { id: "swiss-mono", bg: "#111111", surface: "#262626", ink: "#FFFFFF", muted: "#B3B3B3", accent: "#FF3B30", accentInk: "#111111" },
      { id: "swiss-yellow", bg: "#FFFFFF", surface: "#FFE14D", ink: "#111111", muted: "#3D3A2E", accent: "#111111", accentInk: "#FFE14D" },
    ],
  },
  {
    id: "academic",
    group: "professional",
    recommendedFor: ["lms", "school", "docs"],
    tokens: {
      radius: "3px",
      shadow: "0 1px 2px rgba(0, 0, 0, 0.08)",
      border: "1px solid color-mix(in srgb, currentColor 60%, transparent)",
      blur: "0",
      font: '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif',
      texture: "none",
      motion: "200ms ease",
    },
    googleFont: { family: "Source Serif 4", role: "headings and body" },
    palettes: [
      { id: "academic-ivory", bg: "#FAF7F0", surface: "#FFFFFF", ink: "#1F1B16", muted: "#5A5246", accent: "#7A1F2B", accentInk: "#FFFFFF" },
      { id: "academic-navy", bg: "#F3F5F8", surface: "#FFFFFF", ink: "#14213D", muted: "#4A5568", accent: "#1F3A68", accentInk: "#FFFFFF" },
      { id: "academic-forest", bg: "#F2F4EF", surface: "#FFFFFF", ink: "#1B2A1F", muted: "#4F5D50", accent: "#2E5E3E", accentInk: "#FFFFFF" },
    ],
  },
  {
    id: "brutalist",
    group: "expressive",
    recommendedFor: ["portfolio", "blog"],
    tokens: {
      radius: "0",
      shadow: "6px 6px 0 currentColor",
      border: "3px solid currentColor",
      blur: "0",
      font: '"Arial Black", "Helvetica Neue", Arial, sans-serif',
      texture: "none",
      motion: "80ms linear",
    },
    googleFont: { family: "Space Grotesk", role: "headings" },
    palettes: [
      { id: "brutalist-concrete", bg: "#EDEDED", surface: "#FFFFFF", ink: "#000000", muted: "#3D3D3D", accent: "#FF5A1F", accentInk: "#000000" },
      { id: "brutalist-acid", bg: "#F4FF5E", surface: "#FFFFFF", ink: "#000000", muted: "#333333", accent: "#0000FF", accentInk: "#FFFFFF" },
      { id: "brutalist-pink", bg: "#FFC8E1", surface: "#FFFFFF", ink: "#000000", muted: "#3B2230", accent: "#000000", accentInk: "#FFFFFF" },
    ],
  },
  {
    id: "clay",
    group: "expressive",
    recommendedFor: ["ecommerce", "lms", "community"],
    tokens: {
      radius: "28px",
      shadow: "8px 8px 16px rgba(0, 0, 0, 0.14), inset -4px -4px 8px rgba(0, 0, 0, 0.08), inset 4px 4px 8px rgba(255, 255, 255, 0.7)",
      border: "2px solid color-mix(in srgb, currentColor 60%, transparent)",
      blur: "0",
      font: 'ui-rounded, "SF Pro Rounded", "Segoe UI", system-ui, sans-serif',
      texture: "none",
      motion: "260ms cubic-bezier(0.34, 1.56, 0.64, 1)",
    },
    googleFont: { family: "Nunito", role: "headings and body" },
    palettes: [
      { id: "clay-bubblegum", bg: "#FCEEF5", surface: "#FFFFFF", ink: "#3A1D2E", muted: "#6E4A5E", accent: "#B8326F", accentInk: "#FFFFFF" },
      { id: "clay-sky", bg: "#EAF3FF", surface: "#FFFFFF", ink: "#13294B", muted: "#4A5F80", accent: "#2D5BD7", accentInk: "#FFFFFF" },
      { id: "clay-lemon", bg: "#FFF8DC", surface: "#FFFFFF", ink: "#3A2E05", muted: "#6B5A1E", accent: "#8A5A00", accentInk: "#FFFFFF" },
    ],
  },
  {
    id: "memphis",
    group: "expressive",
    recommendedFor: ["event", "community", "school"],
    tokens: {
      radius: "12px",
      shadow: "4px 4px 0 rgba(0, 0, 0, 0.85)",
      border: "2px solid currentColor",
      blur: "0",
      font: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif',
      texture: "confetti",
      motion: "220ms cubic-bezier(0.34, 1.56, 0.64, 1)",
    },
    googleFont: { family: "Poppins", role: "headings and body" },
    palettes: [
      { id: "memphis-pop", bg: "#FFF5E6", surface: "#FFFFFF", ink: "#1E1B4B", muted: "#4C4675", accent: "#E11D74", accentInk: "#FFFFFF" },
      { id: "memphis-mint", bg: "#E8FFF7", surface: "#FFFFFF", ink: "#0F2E2A", muted: "#3E5F59", accent: "#6D28D9", accentInk: "#FFFFFF" },
      { id: "memphis-night", bg: "#1B1535", surface: "#2A2150", ink: "#FFF7E8", muted: "#C9BFEA", accent: "#FFD166", accentInk: "#1B1535" },
    ],
  },
  {
    id: "organic",
    group: "expressive",
    recommendedFor: ["clinic", "restaurant", "hotel", "nonprofit"],
    tokens: {
      radius: "32px",
      shadow: "0 6px 20px rgba(60, 40, 20, 0.12)",
      border: "1px solid color-mix(in srgb, currentColor 60%, transparent)",
      blur: "0",
      font: '"Gill Sans", "Gill Sans MT", Calibri, "Trebuchet MS", sans-serif',
      texture: "blobs",
      motion: "360ms ease-in-out",
    },
    googleFont: { family: "Quicksand", role: "headings" },
    palettes: [
      { id: "organic-forest", bg: "#F1EFE6", surface: "#FBFAF5", ink: "#22301F", muted: "#55614F", accent: "#3F6B3A", accentInk: "#FFFFFF" },
      { id: "organic-terracotta", bg: "#F6EDE4", surface: "#FFFBF7", ink: "#3A2318", muted: "#6E5244", accent: "#A4462A", accentInk: "#FFFFFF" },
      { id: "organic-river", bg: "#EAF1EF", surface: "#F9FBFA", ink: "#1D2F2D", muted: "#4E625F", accent: "#2F6461", accentInk: "#FFFFFF" },
    ],
  },
  {
    id: "riso",
    group: "expressive",
    recommendedFor: ["community", "portfolio", "blog"],
    tokens: {
      radius: "0",
      shadow: "6px 6px 0 rgba(0, 0, 0, 0.9)",
      border: "2px solid currentColor",
      blur: "0",
      font: '"Arial Narrow", "Helvetica Neue", Arial, sans-serif',
      texture: "halftone",
      motion: "160ms ease-out",
    },
    note: "Riso: two-ink risograph print look, with bold ink outlines, halftone dots and hard offset shadows.",
    palettes: [
      { id: "riso-fluorescent", bg: "#F4EFE3", surface: "#FFFDF7", ink: "#1C1A17", muted: "#4B4540", accent: "#FF4D8D", accentInk: "#1F0711" },
      { id: "riso-federal", bg: "#EEF1F4", surface: "#FCFDFE", ink: "#121B2B", muted: "#3E4A5C", accent: "#1F4FD8", accentInk: "#FFFFFF" },
      { id: "riso-midnight", bg: "#14131A", surface: "#201E29", ink: "#F6F1E6", muted: "#B9B2C4", accent: "#FFB000", accentInk: "#1A1200" },
    ],
  },
  {
    id: "terminal",
    group: "dark",
    recommendedFor: ["api", "docs"],
    tokens: {
      radius: "0",
      shadow: "none",
      border: "1px dashed currentColor",
      blur: "0",
      font: 'ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace',
      texture: "scanlines",
      motion: "100ms steps(2)",
    },
    googleFont: { family: "JetBrains Mono", role: "headings and body" },
    note: "Terminal: keep the scan-line texture on the page background only, never behind body text or code.",
    palettes: [
      { id: "terminal-green", bg: "#0C0F0A", surface: "#141A12", ink: "#C8F7C5", muted: "#8FBF8A", accent: "#39FF14", accentInk: "#0C0F0A" },
      { id: "terminal-amber", bg: "#110D05", surface: "#1B150A", ink: "#FFD89A", muted: "#C9A86A", accent: "#FFB000", accentInk: "#110D05" },
      { id: "terminal-ice", bg: "#0B1622", surface: "#13202F", ink: "#D6ECFF", muted: "#8FB3D1", accent: "#4FC3F7", accentInk: "#04121C" },
    ],
  },
  {
    id: "neon",
    group: "dark",
    recommendedFor: ["saas", "event", "api"],
    tokens: {
      radius: "10px",
      shadow: "0 0 18px var(--accent)",
      border: "1px solid var(--accent)",
      blur: "0",
      font: SANS,
      texture: "glow",
      motion: "180ms ease-out",
    },
    googleFont: { family: "Orbitron", role: "headings" },
    palettes: [
      { id: "neon-cyber", bg: "#0A0A14", surface: "#14142A", ink: "#F0F0FF", muted: "#A6A6CC", accent: "#00E5FF", accentInk: "#001A1F" },
      { id: "neon-magenta", bg: "#12051A", surface: "#1F0B2C", ink: "#FCEBFF", muted: "#C9A3D9", accent: "#FF3EC8", accentInk: "#1A0014" },
      { id: "neon-lime", bg: "#07110A", surface: "#0F1F14", ink: "#EAFFEF", muted: "#9CC7A6", accent: "#B4FF39", accentInk: "#0B1A00" },
    ],
  },
  {
    id: "luxury",
    group: "dark",
    recommendedFor: ["ecommerce", "restaurant", "hotel"],
    tokens: {
      radius: "2px",
      shadow: "0 10px 30px rgba(0, 0, 0, 0.35)",
      border: "1px solid var(--accent)",
      blur: "0",
      font: 'Didot, "Bodoni MT", "Times New Roman", serif',
      texture: "satin",
      motion: "400ms ease",
    },
    googleFont: { family: "Cormorant Garamond", role: "headings" },
    palettes: [
      { id: "luxury-gold", bg: "#0D0D0D", surface: "#1A1814", ink: "#F5EFE0", muted: "#B9AE95", accent: "#D4AF37", accentInk: "#1A1408" },
      { id: "luxury-burgundy", bg: "#1A0B10", surface: "#2A1219", ink: "#F8ECEF", muted: "#C9A9B2", accent: "#E0B872", accentInk: "#2A1408" },
      { id: "luxury-navy", bg: "#0B1020", surface: "#151B30", ink: "#F2EEE4", muted: "#B5AE9C", accent: "#C9A86A", accentInk: "#1A1408" },
    ],
  },
];

/** Retired picker theme kept only so projects saved with it keep their look. */
const LEGACY_SITE_THEMES: readonly SiteTheme[] = [
  {
    // Not a picker id: only findTheme looks here, so saved projects keep their theme and tokens.
    id: "retro-pixel" as ThemeId,
    group: "expressive",
    recommendedFor: ["community"],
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
      { id: "retro-pixel-console", bg: "#0F1B2D", surface: "#1C2C47", ink: "#E8F1FF", muted: "#A8BCD9", accent: "#FF6B6B", accentInk: "#0F1B2D" },
    ],
  },
];

export function themeById(themeId: string): SiteTheme | undefined {
  return SITE_THEMES.find((t) => t.id === themeId) ?? LEGACY_SITE_THEMES.find((t) => t.id === themeId);
}

export function findTheme(themeId: string, paletteId: string): { theme: SiteTheme; palette: PaletteDef } | null {
  const theme = themeById(themeId);
  const palette = theme?.palettes.find((p) => p.id === paletteId);
  return theme && palette ? { theme, palette } : null;
}

/** Themes recommended for the type, in catalogue order; none for Custom. */
export function recommendedThemes(category: CategoryId | null): ThemeId[] {
  return category ? SITE_THEMES.filter((t) => t.recommendedFor.includes(category)).map((t) => t.id) : [];
}

/** The theme a type starts with: its first recommended theme, Glass for Custom. */
export function themeForType(category: CategoryId | null): { themeId: ThemeId; paletteId: string } {
  const theme = SITE_THEMES.find((t) => t.id === recommendedThemes(category)[0]) ?? SITE_THEMES[0];
  return { themeId: theme.id, paletteId: theme.palettes[0].id };
}
