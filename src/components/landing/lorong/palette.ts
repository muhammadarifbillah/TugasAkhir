/** The five gate tones: Delft slate rising to vibrant Sky Cobalt, one step per gate. */
export const TEMPER = [0x3d5478, 0x5a76a3, 0x7ba7e8, 0x1d4ed8, 0x6aa8ff] as const;
/** The same five gates in °C, straight from the temper table. */
export const TEMPER_C = [205, 260, 282, 310, 371] as const;

/**
 * Ink for everything printed inside the corridor (wall titles, labels, cards, boards). Not pure
 * white: at the painted sizes it would read as a lamp rather than paper, so cool Alabaster Silver
 * stays comfortable in the dark corridor (luminance <= 0.78).
 */
export const PRINT_INK = "#D6DFEC";
/** Card and page paper inside the corridor: cool off-white that still reads as paper, not as a lamp. */
export const PRINT_PAPER = "#E6ECF5";

export const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

/** Corridor palette: the landing's graphite surfaces and emerald accent, plus scan severities. */
export const C = {
  navy: "#091122",
  deep: "#111C33",
  steel: "#3D5478",
  mist: "#9FB3D4",
  snow: "#F3F1EB",
  accent: "#6AA8FF",
  ink: "#091122",
  critical: "#e5484d",
  high: "#f0883e",
  medium: "#d9b45e",
  low: "#9FB3D4",
  ok: "#5fbf8f",
} as const;
