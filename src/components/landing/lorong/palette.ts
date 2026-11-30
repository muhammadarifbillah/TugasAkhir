/** Steel temper colours in physical order, dark-theme variants from globals.css. */
export const TEMPER = [0xd9b45e, 0xd08a4e, 0xb394db, 0x86ace0, 0x9cadbd] as const;
/** The same five gates in °C, straight from the temper table. */
export const TEMPER_C = [205, 260, 282, 310, 371] as const;

/**
 * Ink for everything printed inside the corridor (wall titles, labels, cards, boards). Not the UI
 * snow: at the painted sizes the old #f3f5f8 read as a lamp rather than paper, so the print ink is
 * held back until a visitor facing an exhibit stops being dazzled by it.
 */
export const PRINT_INK = "#d3e0ec";
/** Card and page paper inside the corridor: warm off-white that still reads as paper, not as a lamp. */
export const PRINT_PAPER = "#e4ded2";

export const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

/** Colors Ideas palette (referensi/Warna) plus the four severity tones the scan panel needs. */
export const C = {
  navy: "#101820",
  deep: "#1a222c",
  steel: "#65798c",
  mist: "#9aa9b8",
  snow: "#f3f5f8",
  accent: "#a50018",
  ink: "#061221",
  critical: "#e5484d",
  high: "#f0883e",
  medium: "#d9b45e",
  low: "#86ace0",
  ok: "#5fbf8f",
} as const;
