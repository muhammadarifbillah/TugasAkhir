/** The five gate tones: graphite rising to the landing's emerald, one step per gate. */
export const TEMPER = [0x5e6b64, 0xa3b0a8, 0x8de0b4, 0x2ac66a, 0x02d564] as const;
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
  navy: "#070709",
  deep: "#16151A",
  steel: "#45554C",
  mist: "#A3B0A8",
  snow: "#F3F1EB",
  accent: "#2AC66A",
  ink: "#070709",
  critical: "#e5484d",
  high: "#f0883e",
  medium: "#d9b45e",
  low: "#A3B0A8",
  ok: "#5fbf8f",
} as const;
