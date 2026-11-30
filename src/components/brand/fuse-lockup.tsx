import { useId } from "react";
import { cn } from "@/lib/utils";

const MARK_TOP =
  "M 0,26.8 A 26.8,26.8 0 0 1 26.8,0 L 102.1,0 A 2.5,2.5 0 0 1 104.6,2.5 L 104.6,12.6 A 19.2,19.2 0 0 1 85.4,31.8 L 17,31.8 A 21,21 0 0 0 0,40.47 Z";
const MARK_BOTTOM =
  "M 26.8,39 L 80.3,39 A 2.5,2.5 0 0 1 82.8,41.5 L 82.8,51.6 A 16.7,16.7 0 0 1 66.1,68.3 L 40.2,68.3 A 10.9,10.9 0 0 0 29.3,79.2 L 29.3,81.6 A 18.4,18.4 0 0 1 10.9,100 L 2.5,100 A 2.5,2.5 0 0 1 0,97.5 L 0,65.8 A 26.8,26.8 0 0 1 26.8,39 Z";

// Slate Crimson: both blades run out of steel blue gray into the crimson stem,
// and the lower tail cools off into charcoal.
const TOP_STOPS: Array<[number, string]> = [
  [0, "#65798C"],
  [0.45, "#586A79"],
  [1, "#A50018"],
];
const BOTTOM_STOPS: Array<[number, string]> = [
  [0, "#A50018"],
  [0.5, "#586A79"],
  [0.86, "#101820"],
];

// "USE" drawn as 100-tall round-capped strokes, so the letters share the mark's
// cap height, blade weight and rounded ends instead of a borrowed font's.
const WORD_U = "M 7,7 L 7,61 A 32,32 0 0 0 71,61 L 71,7";
const WORD_S =
  "M 60,20 C 59,11 50,7 40,7 C 27,7 17,14 17,25 C 17,34 24,39 33,42 C 46,46 56,51 56,62 C 56,76 48,93 36,93 C 25,93 15,88 15,79";
const WORD_E = "M 7,7 L 63,7 M 7,50 L 55,50 M 7,93 L 63,93 M 7,7 L 7,93";

const CAP = 100;
const MARK_W = 104.6;
const PAD = 4; // room for the glow outside the mark
const WORD_X = 118; // mark + one letter gap
const WORD_RIGHT = 350; // end of the E's arm

/** FUSE lockup: Slate Crimson mark with a soft glow, and USE as matching geometric strokes. */
export function FuseLockup({ label, className, markOnly }: { label: string; className?: string; markOnly?: boolean }) {
  const id = useId();
  const top = `${id}-top`;
  const bottom = `${id}-bottom`;
  const glow = `${id}-glow`;
  const width = markOnly ? MARK_W + PAD * 2 : WORD_RIGHT + PAD * 2;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`${-PAD} ${-PAD} ${width} ${CAP + PAD * 2}`}
      fill="none"
      className={cn("fuse-lockup", className)}
    >
      <defs>
        <linearGradient id={top} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={MARK_W} y2="40">
          {TOP_STOPS.map(([offset, color]) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
        <linearGradient id={bottom} gradientUnits="userSpaceOnUse" x1="82.8" y1="39" x2="0" y2="100">
          {BOTTOM_STOPS.map(([offset, color]) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
        <filter id={glow} x="-15%" y="-15%" width="130%" height="130%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="1.8" />
        </filter>
      </defs>
      <g filter={`url(#${glow})`} opacity="0.32" fill="#A50018" aria-hidden="true">
        <path d={MARK_TOP} />
        <path d={MARK_BOTTOM} />
      </g>
      <path className="fuse-blade" d={MARK_TOP} fill={`url(#${top})`} />
      <path className="fuse-blade" d={MARK_BOTTOM} fill={`url(#${bottom})`} />
      {!markOnly && (
        <g
          className="fuse-word"
          transform={`translate(${WORD_X} 0)`}
          stroke="#A50018"
          strokeWidth="14"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d={WORD_U} />
          <path d={WORD_S} transform="translate(82 0)" />
          <path d={WORD_E} transform="translate(162 0)" />
        </g>
      )}
    </svg>
  );
}
