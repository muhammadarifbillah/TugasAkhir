/**
 * Unified FUSE Porcelain Citadel & Starlight Cobalt palette:
 * Light Polarity: Porcelain White (#F4F7FC / #FCFDFF), Periwinkle Wash (#E4EEFC),
 * Heritage Ink-Navy (#12284C), Slate Cobalt (#3D5478), Royal Cobalt (#1D4ED8).
 * Dark Polarity: Midnight Ink-Navy (#091122), Starlight Navy (#111C33),
 * Harbor Cobalt (#1A2947), Porcelain Snow (#F4F7FC), Electric Sky-Cobalt (#6AA8FF).
 */
export const PALETTE = {
  ink: "#090C12",
  deep: "#111723",
  harbor: "#1A2334",
  steel: "#3B4C6B",
  steelMid: "#6E7C94",
  mist: "#B8C4D9",
  stone: "#ECEEF3",
  snow: "#F7F8FA",
  porcelain: "#FCFCFA",
  accent: "#6AA8FF",
  accentDeep: "#1D4ED8",
  accentGlow: "#BFDBFE",
  vaultInk: "#08111F",
  vaultDeep: "#0F1C32",
  vaultSurface: "#182947",
  vaultLine: "#64748E",
  vellum: "#F3F1EB",
  travertine: "#E7E3D9",
  paper: "#FAF8F4",
  slateInk: "#314566",
  silverMist: "#B9C5D9",
  brass: "#DFB664",
  bronze: "#85540C",
  champagne: "#F2DCAA",
  starlightBg: "#091122",
  starlightCard: "#111C33",
  starlightElevated: "#1A2947",
  delftBorder: "#5A76A3",
  cloudPeriwinkle: "#9FB3D4",
  porcelainPage: "#F4F7FC",
  porcelainWorkspace: "#EEF4FC",
  porcelainCard: "#FCFDFF",
  periwinkleWash: "#E4EEFC",
  porcelainIce: "#EDF3FC",
  icePeriwinkle: "#C9DCF8",
  delftBlossom: "#7BA7E8",
  heritageNavy: "#12284C",
  slateCobalt: "#3D5478",
  royalCobalt: "#1D4ED8",
  deepCobalt: "#163A82",
  cobaltStage: "#1E40AF",
  cobaltHaze: "#284A85",
  skyCobalt: "#6AA8FF",
  iceSky: "#93C0FF",
  softSkySurface: "#E6F6EF",
  warmWarnSurface: "#FDF4E3",
  softDangerSurface: "#FDECEB",
} as const;
export type PaletteName = keyof typeof PALETTE;

const HEX = new Set(Object.values(PALETTE).map((h) => h.slice(1).toLowerCase()));
const RGB = new Set(
  Object.values(PALETTE).map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(" ")),
);

const TW_HUES = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

/** CSS named colours (none/currentColor/transparent/inherit are keywords, not colours, so they pass). */
const NAMED = new Set(
  (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue " +
    "chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey " +
    "darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray " +
    "darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen " +
    "fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender " +
    "lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey " +
    "lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen " +
    "magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen " +
    "mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange " +
    "orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple " +
    "rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray " +
    "slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen"
  ).split(" "),
);

/** Each rule returns true when its match is off-palette. */
const RULES: [RegExp, (m: RegExpMatchArray) => boolean][] = [
  [
    // Not `\b`: in Tailwind arbitrary values a stop like `#12284A_0%` is followed by a word character.
    /(?<![\w&])#([0-9a-f]{3,8})(?![0-9a-f])/gi,
    (m) => {
      const hex = m[1].toLowerCase();
      if (hex.length === 5 || hex.length === 7) return false;
      if (hex.length <= 4) return true;
      return !HEX.has(hex.slice(0, 6));
    },
  ],
  [
    /rgba?\(([^)]*)\)/gi,
    (m) => {
      const parts = m[1].trim().split(/[\s,_/]+/).slice(0, 3);
      return !(parts.length === 3 && parts.every((p) => /^\d+$/.test(p)) && RGB.has(parts.map(Number).join(" ")));
    },
  ],
  [/\b(hsla?|oklch|oklab|lab|lch|hwb)\(/gi, () => true],
  [/color-mix\((?:[^()]|\([^()]*\))*\)/gi, (m) => !/transparent/i.test(m[0])],
  [
    new RegExp(
      `(?<![\\w-])(?:[a-z0-9-]+:)*(?:bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|shadow|divide|placeholder|caret|accent)-(?:${TW_HUES})-\\d{2,3}\\b`,
      "gi",
    ),
    () => true,
  ],
  [/(?<![\w-])(?:[a-z0-9-]+:)*(?:bg|text|border|ring|ring-offset|fill|stroke|from|via|to|outline|decoration|divide|shadow)-(?:white|black)\b/gi, () => true],
  [/(?:fill|stroke|stop-?color|color|background)\s*[=:]\s*\{?\s*["']?(?:white|black)\b/gi, () => true],
  // Tailwind's default shadow scale is black alpha; arbitrary shadow-[…] with palette rgb is the allowed form.
  [/(?<![\w-])(?:[a-z0-9-]+:)*shadow(?:-(?:2xs|xs|sm|md|lg|xl|2xl|inner))?(?![\w[/-])/gi, () => true],
  [/(?<![\w-])(?:[a-z0-9-]+:)*[a-z-]+-\[([a-z]+)\]/gi, (m) => NAMED.has(m[1].toLowerCase())],
  [/(?:fill|stroke|stop-?color|color|background)\s*[=:]\s*\{?\s*["']?([a-z]+)\b/gi, (m) => NAMED.has(m[1].toLowerCase())],
];

/** Every colour in `text` outside the palette (hex, rgb, other colour functions, opaque color-mix, Tailwind colours, white/black). */
export function findOffPalette(text: string): { index: number; match: string }[] {
  const out: { index: number; match: string }[] = [];
  for (const [re, off] of RULES) for (const m of text.matchAll(re)) if (off(m)) out.push({ index: m.index, match: m[0] });
  return out.sort((a, b) => a.index - b.index);
}
