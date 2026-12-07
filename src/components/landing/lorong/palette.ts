/** Steel temper colours aligned with FUSE Heritage Architecture progression. */
export const TEMPER = [0xe0c58e, 0xf0dcad, 0x8ea4cc, 0x67779b, 0xe0c58e] as const;
/** The same five gates in °C, straight from the temper table. */
export const TEMPER_C = [205, 260, 282, 310, 371] as const;

/**
 * Ink for everything printed inside the corridor (wall titles, labels, cards, boards). Not pure
 * white: at the painted sizes it would read as a lamp rather than paper, so warm Creamy Pearl ink
 * stays comfortable in the dark corridor.
 */
export const PRINT_INK = "#E2DCD0";
/** Card and page paper inside the corridor: warm off-white that still reads as paper, not as a lamp. */
export const PRINT_PAPER = "#e4ded2";

export const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

/** FUSE Heritage Architecture corridor palette plus scan severities. */
export const C = {
  navy: "#0A1533",
  deep: "#112250",
  steel: "#3B507D",
  mist: "#B9C3D8",
  snow: "#F5F0EA",
  accent: "#E0C58E",
  ink: "#0A1533",
  critical: "#e5484d",
  high: "#f0883e",
  medium: "#d9b45e",
  low: "#86ace0",
  ok: "#5fbf8f",
} as const;
