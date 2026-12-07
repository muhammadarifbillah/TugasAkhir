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

/** Double-rule inset architectural hairline frame with geometric corner rosette ticks. */
function Lipat() {
  return (
    <>
      <defs>
        <linearGradient id="corak-lipat-frame" gradientUnits="userSpaceOnUse" x1="800" y1="0" x2="260" y2="340">
          <stop offset="0" stopColor="var(--corak-accent)" stopOpacity="0.12" />
          <stop offset="0.55" stopColor="var(--corak-steel)" stopOpacity="0.05" />
          <stop offset="1" stopColor="var(--corak-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="800" height="500" fill="url(#corak-lipat-frame)" />
      <rect x="14" y="14" width="772" height="472" rx="14" fill="none" stroke="var(--corak-foil)" strokeOpacity="0.42" strokeWidth="1" />
      <rect x="24" y="24" width="752" height="452" rx="10" fill="none" stroke="var(--corak-mist)" strokeOpacity="0.18" strokeWidth="1" />
      <g opacity="0.55" transform="translate(752 38)">
        <path d="M0 -12V12M-12 0H12M-8.5 -8.5L8.5 8.5M8.5 -8.5L-8.5 8.5" stroke="var(--corak-foil)" strokeWidth="1.2" />
        <path d="M0 -6L2.2 -2.2L6 0L2.2 2.2L0 6L-2.2 2.2L-6 0L-2.2 -2.2Z" fill="var(--corak-foil)" />
      </g>
    </>
  );
}

/** Repeating tiled FUSE concave-prism medallion watermark pattern (modeled on official letterhead). */
function Serpih() {
  return (
    <>
      <defs>
        <pattern id="corak-serpih-tile" width="96" height="96" patternUnits="userSpaceOnUse">
          <circle cx="48" cy="48" r="28" fill="none" stroke="var(--corak-foil)" strokeOpacity="0.24" strokeWidth="1" />
          <circle cx="48" cy="48" r="18" fill="none" stroke="var(--corak-mist)" strokeOpacity="0.14" strokeWidth="1" strokeDasharray="3 4" />
          <path d="M48 48L33 48Q43.4 43.4 48 33Z" fill="var(--corak-foil)" opacity="0.14" />
          <path d="M48 48L48 33Q52.6 43.4 63 48Z" fill="var(--corak-mist)" opacity="0.12" />
          <path d="M48 48L48 63Q43.4 52.6 33 48Z" fill="var(--corak-mist)" opacity="0.12" />
          <path d="M48 48L63 48Q52.6 52.6 48 63Z" fill="var(--corak-steel)" opacity="0.14" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="800" height="500" fill="url(#corak-serpih-tile)" />
    </>
  );
}

/** Horizontal Rosette Crest Band: restrained warm-gold top/bottom rules flanked by 8-ray rosettes. */
function Pita() {
  return (
    <>
      <defs>
        <linearGradient id="corak-pita-band" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="800" y2="0">
          <stop offset="0" stopColor="var(--corak-accent)" stopOpacity="0.14" />
          <stop offset="0.5" stopColor="var(--corak-steel)" stopOpacity="0.06" />
          <stop offset="1" stopColor="var(--corak-accent)" stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="800" height="500" fill="url(#corak-pita-band)" />
      <path d="M36 22H764" stroke="var(--corak-foil)" strokeOpacity="0.46" strokeWidth="1" />
      <path d="M36 478H764" stroke="var(--corak-foil)" strokeOpacity="0.34" strokeWidth="1" />
      <g opacity="0.6" transform="translate(756 56)">
        <path d="M0 -14V14M-14 0H14M-10 -10L10 10M10 -10L-10 10" stroke="var(--corak-foil)" strokeWidth="1.2" />
        <path d="M0 -7L2.5 -2.5L7 0L2.5 2.5L0 7L-2.5 2.5L-7 0L-2.5 -2.5Z" fill="var(--corak-foil)" />
      </g>
    </>
  );
}

/** Layered Architectural Horizon Silhouette hugging the base of the five-stage gallery wall. */
function Bidang() {
  return (
    <>
      <defs>
        <linearGradient id="corak-bidang-horizon" gradientUnits="userSpaceOnUse" x1="0" y1="360" x2="0" y2="500">
          <stop offset="0" stopColor="var(--corak-steel)" stopOpacity="0.04" />
          <stop offset="0.55" stopColor="var(--corak-ink)" stopOpacity="0.1" />
          <stop offset="1" stopColor="var(--corak-ink)" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <path d="M0 44H800" stroke="var(--corak-mist)" strokeOpacity="var(--corak-field-line)" strokeWidth="1" />
      <path
        d="M0 500V434L48 422L92 438L148 412L204 432L262 416L320 440L382 406L442 430L508 414L572 438L636 408L698 430L756 416L800 428V500Z"
        fill="url(#corak-bidang-horizon)"
      />
      <path
        d="M0 446L76 434L154 452L238 430L322 448L410 426L498 446L586 428L674 448L752 434L800 442"
        fill="none"
        stroke="var(--corak-foil)"
        strokeOpacity="0.38"
        strokeWidth="1.2"
      />
    </>
  );
}

/** Circular Seal Watermark Arcs: quiet precision rings anchoring KPI telemetry surfaces. */
function Busa() {
  return (
    <>
      <defs>
        <linearGradient id="corak-busa-seal" gradientUnits="userSpaceOnUse" x1="800" y1="500" x2="460" y2="240">
          <stop offset="0" stopColor="var(--corak-accent)" stopOpacity="0.14" />
          <stop offset="0.6" stopColor="var(--corak-steel)" stopOpacity="0.06" />
          <stop offset="1" stopColor="var(--corak-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="728" cy="432" r="176" fill="url(#corak-busa-seal)" />
      <circle cx="728" cy="432" r="142" fill="none" stroke="var(--corak-foil)" strokeOpacity="0.42" strokeWidth="1.2" />
      <circle cx="728" cy="432" r="108" fill="none" stroke="var(--corak-mist)" strokeOpacity="0.24" strokeWidth="1.1" strokeDasharray="6 8" />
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
