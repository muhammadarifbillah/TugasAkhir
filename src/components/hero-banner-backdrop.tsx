import { FUSE_LENS_CORE } from "@/components/brand/fuse-geometry";
import { cn } from "@/lib/utils";

export type HeroBannerVariant = "dashboard" | "settings" | "profile";

interface HeroBannerBackdropProps {
  variant?: HeroBannerVariant;
  className?: string;
}

/**
 * Quiet architectural backdrop for `.fuse-hero-banner` surfaces:
 * restrained Starlight Cobalt diagonal planes, top-right Sky-Cobalt light falloff,
 * and calm left scrim for high-contrast foreground typography.
 */
export function HeroBannerBackdrop({ variant = "dashboard", className }: HeroBannerBackdropProps) {
  const glowId = `hb-glow-${variant}`;
  const scrimId = `hb-scrim-${variant}`;

  return (
    <div
      aria-hidden="true"
      className={cn("fuse-banner-art pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      <svg
        viewBox="0 0 1200 220"
        preserveAspectRatio="xMaxYMid slice"
        focusable="false"
        className="block size-full"
      >
        <defs>
          <radialGradient id={glowId} cx="980" cy="0" r="420" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#6AA8FF" stopOpacity="0.16" />
            <stop offset="0.5" stopColor="#1D4ED8" stopOpacity="0.09" />
            <stop offset="1" stopColor="#091122" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={scrimId} x1="0" y1="0" x2="680" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#091122" stopOpacity="0.88" />
            <stop offset="0.55" stopColor="#091122" stopOpacity="0.54" />
            <stop offset="1" stopColor="#091122" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Quiet top-right radial falloff */}
        <rect x="0" y="0" width="1200" height="220" fill={`url(#${glowId})`} />

        {/* Layered Starlight Cobalt diagonal surface planes */}
        <path d="M 760 0 L 1200 0 L 1200 220 L 900 220 Z" fill="#1A2947" fillOpacity="0.44" />
        <path d="M 940 0 L 1200 0 L 1200 220 L 1060 220 Z" fill="#1D4ED8" fillOpacity="0.22" />

        {/* Single razor-thin diagonal specular crease + soft top hairline */}
        <line
          x1="760"
          y1="0"
          x2="900"
          y2="220"
          stroke="#93C0FF"
          strokeOpacity="0.22"
          strokeWidth="1"
        />
        <line
          x1="640"
          y1="1"
          x2="1200"
          y2="1"
          stroke="#93C0FF"
          strokeOpacity="0.18"
          strokeWidth="1"
        />

        {/* Subtle geometric facet strictly on open Settings/Profile right edge */}
        {variant !== "dashboard" && (
          <g transform="translate(1045 36) scale(1.45)" className="hidden md:block">
            <path
              d={FUSE_LENS_CORE}
              fill="#6AA8FF"
              fillOpacity="0.12"
              stroke="#93C0FF"
              strokeOpacity="0.22"
              strokeWidth="0.9"
            />
          </g>
        )}

        {/* Calm left contrast mask behind title, subtitle, and metadata */}
        <rect x="0" y="0" width="680" height="220" fill={`url(#${scrimId})`} />
      </svg>
    </div>
  );
}
