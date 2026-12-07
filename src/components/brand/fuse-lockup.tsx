import { useId } from "react";
import { cn } from "@/lib/utils";

/** Top and bottom ISO/SDLC lock bars forming the scanner reticle boundary. */
const BAR_TOP = "26,9 74,9 80,15 74,21 26,21 20,15";
const BAR_BOTTOM = "26,79 74,79 80,85 74,91 26,91 20,85";

/** Symmetrical web code brackets (< >) integrated into the left and right scanner walls. */
const CHEVRON_LEFT = "M 28.5,24 L 6,46.5 L 6,53.5 L 28.5,76 L 36.8,67.7 L 19.1,50 L 36.8,32.3 Z";
const CHEVRON_RIGHT = "M 71.5,24 L 94,46.5 L 94,53.5 L 71.5,76 L 63.2,67.7 L 80.9,50 L 63.2,32.3 Z";

/** Sculptural 4-facet Breguet Sapphire gemstone core representing governed Generative AI. */
const PRISM_NW = "M 50,50 L 30.8,50 Q 44.62,44.62 50,30.8 Z";
const PRISM_NE = "M 50,50 L 50,30.8 Q 55.38,44.62 69.2,50 Z";
const PRISM_SW = "M 50,50 L 50,69.2 Q 44.62,55.38 30.8,50 Z";
const PRISM_SE = "M 50,50 L 69.2,50 Q 55.38,55.38 50,69.2 Z";

/** Full 4-letter DIN/Bahnschrift-proportioned geometric wordmark "FUSE" (y=13..87). */
const WORD_FUSE = [
  "M0 87V13H13.94V87ZM5.09 57.63V44.2H43.01V57.63ZM5.09 26.44V13H48.6V26.44Z",
  "M86.08 87.76Q73.22 87.76 66.16 80.56Q59.1 73.36 59.1 60.23V13H73.05V60.59Q73.05 66.95 76.46 70.46Q79.86 73.97 86.08 73.97Q92.34 73.97 95.77 70.46Q99.21 66.95 99.21 60.59V13H113.15V60.23Q113.15 73.36 106.07 80.56Q98.98 87.76 86.08 87.76Z",
  "M151.49 87.76Q146.2 87.76 141.14 86.69Q136.07 85.63 131.64 83.56Q127.22 81.5 123.65 78.6L130.12 67.1Q134.39 70.61 139.99 72.52Q145.59 74.43 151.49 74.43Q158.31 74.43 162.08 72.11Q165.84 69.8 165.84 65.57V65.52Q165.84 62.32 163.96 60.61Q162.08 58.91 159 58.09Q155.92 57.28 152.31 56.72Q147.98 56.06 143.55 55.06Q139.13 54.07 135.41 51.91Q131.69 49.75 129.43 45.72Q127.17 41.7 127.17 34.99V34.94Q127.17 24.09 134.29 18.17Q141.42 12.24 154.44 12.24Q160.45 12.24 166.66 14.25Q172.87 16.26 178.21 19.97L172.31 31.78Q168.03 28.78 163.38 27.17Q158.72 25.57 154.44 25.57Q148.03 25.57 144.52 27.68Q141.01 29.8 141.01 33.61V33.66Q141.01 37.23 143.09 39.06Q145.18 40.89 148.54 41.78Q151.9 42.67 155.77 43.43Q160.04 44.25 164.27 45.44Q168.49 46.64 172 48.88Q175.51 51.12 177.6 55.04Q179.69 58.96 179.69 65.22V65.32Q179.69 76.01 172.31 81.89Q164.93 87.76 151.49 87.76Z",
  "M190.19 87V13H204.13V87ZM195.23 87V73.56H239.76V87ZM195.23 56.97V43.54H234.16V56.97ZM195.23 26.44V13H239.76V26.44Z",
] as const;

const CAP = 100;
const PAD = 2;
const WORD_X = 122;
const FULL_WIDTH = 361.76;

/** FUSE Code-Lens Hub lockup: brushed rails, < > code chevrons, theme-calibrated Heritage AI jewel, and FUSE wordmark. */
export function FuseLockup({ label, className, markOnly }: { label: string; className?: string; markOnly?: boolean }) {
  const id = useId();
  const railId = `${id}-rail`;
  const width = markOnly ? CAP + PAD * 2 : FULL_WIDTH + PAD * 2;

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`${-PAD} ${-PAD} ${width} ${CAP + PAD * 2}`}
      fill="none"
      className={cn("fuse-lockup", className)}
    >
      <defs>
        {/* Brushed rail sheen derived from currentColor so light and dark surfaces both stay legible. */}
        <linearGradient id={railId} gradientUnits="userSpaceOnUse" x1="20" y1="50" x2="80" y2="50">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.48" />
          <stop offset="0.5" stopColor="currentColor" stopOpacity="0.74" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.48" />
        </linearGradient>
      </defs>

      <g className="fuse-lens" aria-hidden="true">
        <polygon className="fuse-rail" points={BAR_TOP} fill={`url(#${railId})`} />
        <polygon className="fuse-rail" points={BAR_BOTTOM} fill={`url(#${railId})`} />
        <path className="fuse-bracket" d={CHEVRON_LEFT} fill="currentColor" />
        <path className="fuse-bracket" d={CHEVRON_RIGHT} fill="currentColor" />
        <path className="fuse-prism" d={PRISM_NW} fill="var(--fuse-prism-nw, #E0C58E)" />
        <path className="fuse-prism" d={PRISM_NE} fill="var(--fuse-prism-mid, #3B507D)" />
        <path className="fuse-prism" d={PRISM_SW} fill="var(--fuse-prism-mid, #3B507D)" />
        <path className="fuse-prism" d={PRISM_SE} fill="var(--fuse-prism-se, #112250)" />
      </g>

      {!markOnly && (
        <g className="fuse-word" transform={`translate(${WORD_X} 0)`} fill="currentColor" aria-hidden="true">
          {WORD_FUSE.map((d, index) => (
            <path key={index} d={d} />
          ))}
        </g>
      )}
    </svg>
  );
}
