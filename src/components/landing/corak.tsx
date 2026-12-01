import type { JSX } from "react";
import { cn } from "@/lib/utils";

/**
 * The Slate Crimson corak set, taken from referensi/Warna/warna 4a.png.
 * Five variants of one family: a folded corner, stacked shards, a full
 * diagonal band, a near-flat facet field and a feathered foam edge. Colours
 * come from the `--corak-*` tokens, so every card is cut from the same kit in both themes.
 */
export type CorakVariant = "lipat" | "serpih" | "pita" | "bidang" | "busa";

interface CorakProps {
  variant: CorakVariant;
  className?: string;
  /** false paints only the corak over an existing surface (cards that keep their own fill). */
  base?: boolean;
}

/** Folded corner: dark face, steel sliver, crimson plane, shade, hairline. */
function Lipat() {
  return (
    <>
      <defs>
        <linearGradient id="corak-lipat-fill" gradientUnits="userSpaceOnUse" x1="37" y1="0" x2="165" y2="0">
          <stop offset="0" stopColor="var(--corak-accent)" />
          <stop offset="1" stopColor="var(--corak-accent)" stopOpacity="0.32" />
        </linearGradient>
      </defs>
      <g transform="translate(800 0) rotate(138)">
        <rect x="0" y="-1100" width="28" height="2200" fill="var(--corak-ink)" />
        <rect x="28" y="-1100" width="9" height="2200" fill="var(--corak-mist)" opacity="0.85" />
        <rect x="37" y="-1100" width="128" height="2200" fill="url(#corak-lipat-fill)" />
        <rect x="165" y="-1100" width="24" height="2200" fill="var(--corak-accent)" opacity="0.5" />
        <rect x="189" y="-1100" width="2" height="2200" fill="var(--corak-snow)" opacity="0.25" />
      </g>
    </>
  );
}

/** Shards: a navy mass, a steel slab and a crimson plane, all hard-edged. */
function Serpih() {
  return (
    <>
      <defs>
        <linearGradient id="corak-serpih-fill" gradientUnits="userSpaceOnUse" x1="722" y1="0" x2="72" y2="500">
          <stop offset="0" stopColor="var(--corak-accent)" />
          <stop offset="1" stopColor="var(--corak-accent)" stopOpacity="0.35" />
        </linearGradient>
      </defs>
      <path d="M360 -20 L820 -20 L820 520 L650 520 Z" fill="var(--corak-ink)" opacity="0.9" />
      <path d="M592 -30 L712 -30 L456 520 L336 520 Z" fill="var(--corak-steel-deep)" />
      <path d="M622 -34 L748 -34 L472 520 L346 520 Z" fill="var(--corak-ink)" opacity="0.55" />
      <path d="M640 -30 L736 -30 L476 520 L380 520 Z" fill="url(#corak-serpih-fill)" />
      <path d="M732 -30 L736 -30 L476 520 L472 520 Z" fill="var(--corak-mist)" opacity="0.55" />
    </>
  );
}

/** Band: one full-strength crimson diagonal with a steel edge. */
function Pita() {
  return (
    <>
      <defs>
        <linearGradient id="corak-pita-fill" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="190">
          <stop offset="0" stopColor="var(--corak-accent)" />
          <stop offset="0.6" stopColor="var(--corak-accent)" />
          <stop offset="1" stopColor="var(--corak-accent)" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <g transform="translate(-53 415) rotate(-32)">
        <rect x="-300" y="0" width="1700" height="190" fill="url(#corak-pita-fill)" />
        <rect x="-300" y="190" width="1700" height="10" fill="var(--corak-mist)" opacity="0.8" />
        <rect x="-300" y="200" width="1700" height="2" fill="var(--corak-snow)" opacity="0.2" />
      </g>
    </>
  );
}

/** Field: the quiet version, planes only 1-2 % apart. Sits on an existing surface, no base of its own. */
function Bidang() {
  return (
    <>
      <path d="M0 0 L520 0 L240 500 L0 500 Z" fill="var(--corak-ink)" opacity="var(--corak-field-ink)" />
      <path d="M800 0 L800 260 L520 0 Z" fill="var(--corak-steel)" opacity="var(--corak-field-steel)" />
      <path d="M0 500 L320 500 L150 330 Z" fill="var(--corak-accent)" opacity="var(--corak-field-accent)" />
      <path d="M520 0 L800 260" stroke="var(--corak-steel)" strokeOpacity="var(--corak-field-line)" strokeWidth="1.5" />
    </>
  );
}

/** Foam: two feathered crests hugging one edge, no hard plane. */
function Busa() {
  return (
    <>
      <defs>
        <linearGradient id="corak-busa-fill" gradientUnits="userSpaceOnUse" x1="800" y1="0" x2="470" y2="0">
          <stop offset="0" stopColor="var(--corak-accent)" stopOpacity="0.18" />
          <stop offset="0.5" stopColor="var(--corak-accent)" stopOpacity="0.06" />
          <stop offset="1" stopColor="var(--corak-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M820 -20 L820 520 L470 520 C 520 420, 480 300, 560 210 C 630 130, 600 60, 690 -20 Z" fill="url(#corak-busa-fill)" />
      <path d="M820 -20 C 760 60, 800 140, 730 210 C 660 290, 700 390, 620 520" fill="none" stroke="var(--corak-snow)" strokeOpacity="0.32" strokeWidth="2" />
      <path d="M820 -20 C 780 70, 820 150, 770 220 C 720 300, 760 400, 706 520" fill="none" stroke="var(--corak-snow)" strokeOpacity="0.14" strokeWidth="1.5" />
    </>
  );
}

const ART: Record<CorakVariant, () => JSX.Element> = {
  lipat: Lipat,
  serpih: Serpih,
  pita: Pita,
  bidang: Bidang,
  busa: Busa,
};

export function Corak({ variant, className, base = true }: CorakProps) {
  const Art = ART[variant];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 800 500"
      preserveAspectRatio="none"
      className={cn("block size-full", className)}
    >
      {base && variant !== "bidang" && <rect width="800" height="500" fill="var(--corak-deep)" />}
      <Art />
    </svg>
  );
}
