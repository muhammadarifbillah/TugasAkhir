import type { JSX } from "react";
import { cn } from "@/lib/utils";

/**
 * FUSE Heritage Architecture corak kit.
 * Five architectural variants inspired by the classical Deep Night Blue & Warm Gold system:
 * double-rule inset frame + rosettes (`lipat`), tiled prism medallion watermark (`serpih`),
 * rosette crest band (`pita`), layered architectural horizon trim (`bidang`), and
 * circular seal watermark arcs (`busa`).
 * Every colour comes exclusively from `--corak-*` CSS custom properties.
 */
export type CorakVariant = "lipat" | "serpih" | "pita" | "bidang" | "busa";

interface CorakProps {
  variant: CorakVariant;
  className?: string;
  /** false paints only the corak over an existing surface (cards that keep their own fill). */
  base?: boolean;
}

/** Restrained corner chamfer ticks with ultra-subtle architectural shimmer (`lipat`). */
function Lipat() {
  return (
    <>
      <defs>
        <linearGradient id="corak-lipat-frame" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="180">
          <stop offset="0" stopColor="var(--corak-accent)" stopOpacity="0.04" />
          <stop offset="0.6" stopColor="var(--corak-steel)" stopOpacity="0.015" />
          <stop offset="1" stopColor="var(--corak-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="800" height="500" fill="url(#corak-lipat-frame)" />
      <path
        d="M28 24H68M28 24V56M772 24H732M772 24V56"
        fill="none"
        stroke="var(--corak-foil)"
        strokeOpacity="0.4"
        strokeWidth="1.2"
        vectorEffect="non-scaling-stroke"
      />
    </>
  );
}

/** Crisp architectural diamond guilloche lattice tile (`serpih`). */
function Serpih() {
  return (
    <>
      <defs>
        <pattern id="corak-serpih-tile" width="64" height="64" patternUnits="userSpaceOnUse">
          <path
            d="M32 0L64 32L32 64L0 32Z"
            fill="none"
            stroke="var(--corak-foil)"
            strokeOpacity="0.16"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M32 14L50 32L32 50L14 32Z"
            fill="none"
            stroke="var(--corak-mist)"
            strokeOpacity="0.08"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        </pattern>
      </defs>
      <rect x="0" y="0" width="800" height="500" fill="url(#corak-serpih-tile)" />
    </>
  );
}

/** Subtle horizontal architectural band with safely inset corner foil ticks (`pita`). */
function Pita() {
  return (
    <>
      <defs>
        <linearGradient id="corak-pita-band" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="800" y2="0">
          <stop offset="0" stopColor="var(--corak-accent)" stopOpacity="0.025" />
          <stop offset="0.5" stopColor="var(--corak-steel)" stopOpacity="0.01" />
          <stop offset="1" stopColor="var(--corak-accent)" stopOpacity="0.025" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="800" height="500" fill="url(#corak-pita-band)" />
      <path
        d="M28 24H64M736 24H772M28 476H64M736 476H772"
        fill="none"
        stroke="var(--corak-foil)"
        strokeOpacity="0.34"
        strokeWidth="1.2"
        vectorEffect="non-scaling-stroke"
      />
    </>
  );
}

/** Low layered architectural horizon silhouette hugging the base of the five-stage gallery wall (`bidang`). */
function Bidang() {
  return (
    <>
      <defs>
        <linearGradient id="corak-bidang-horizon" gradientUnits="userSpaceOnUse" x1="0" y1="450" x2="0" y2="500">
          <stop offset="0" stopColor="var(--corak-steel)" stopOpacity="0.05" />
          <stop offset="0.6" stopColor="var(--corak-ink)" stopOpacity="0.1" />
          <stop offset="1" stopColor="var(--corak-ink)" stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <path
        d="M0 500V468L52 460L106 472L168 456L228 468L292 458L356 472L420 456L488 470L556 458L624 472L692 456L752 468L800 462V500Z"
        fill="url(#corak-bidang-horizon)"
      />
      <path
        d="M0 474L84 464L172 478L264 462L356 476L448 460L540 476L632 462L720 476L800 468"
        fill="none"
        stroke="var(--corak-foil)"
        strokeOpacity="0.32"
        strokeWidth="1.2"
        vectorEffect="non-scaling-stroke"
      />
    </>
  );
}

/** Quiet architectural corner hairline brackets anchoring KPI telemetry surfaces (`busa`). */
function Busa() {
  return (
    <>
      <defs>
        <linearGradient id="corak-busa-seal" gradientUnits="userSpaceOnUse" x1="800" y1="500" x2="520" y2="260">
          <stop offset="0" stopColor="var(--corak-accent)" stopOpacity="0.045" />
          <stop offset="0.65" stopColor="var(--corak-steel)" stopOpacity="0.015" />
          <stop offset="1" stopColor="var(--corak-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M560 500L800 260V500Z" fill="url(#corak-busa-seal)" />
      <path
        d="M650 500L800 350M715 500L800 415"
        fill="none"
        stroke="var(--corak-foil)"
        strokeOpacity="0.28"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M784 440V486H724"
        fill="none"
        stroke="var(--corak-mist)"
        strokeOpacity="0.18"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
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
