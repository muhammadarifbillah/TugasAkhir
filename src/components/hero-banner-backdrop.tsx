import { FUSE_LENS_CORE } from "@/components/brand/fuse-geometry";
import { cn } from "@/lib/utils";

export type HeroBannerVariant = "dashboard" | "settings" | "profile";

interface HeroBannerBackdropProps {
  variant?: HeroBannerVariant;
  className?: string;
}

/**
 * Quiet architectural backdrop for `.fuse-hero-banner` surfaces:
 * restrained anodized diagonal planes, top-right emerald light falloff,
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
            <stop offset="0" stopColor="#02D564" stopOpacity="0.11" />
            <stop offset="0.5" stopColor="#04532B" stopOpacity="0.06" />
            <stop offset="1" stopColor="#070709" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={scrimId} x1="0" y1="0" x2="680" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#040406" stopOpacity="0.88" />
            <stop offset="0.55" stopColor="#070709" stopOpacity="0.54" />
            <stop offset="1" stopColor="#070709" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Quiet top-right radial falloff */}
        <rect x="0" y="0" width="1200" height="220" fill={`url(#${glowId})`} />

        {/* Layered anodized diagonal surface planes */}
        <path d="M 760 0 L 1200 0 L 1200 220 L 900 220 Z" fill="#1F2326" fillOpacity="0.38" />
        <path d="M 940 0 L 1200 0 L 1200 220 L 1060 220 Z" fill="#04532B" fillOpacity="0.18" />

        {/* Single razor-thin diagonal specular crease + soft top hairline */}
        <line
          x1="760"
          y1="0"
          x2="900"
          y2="220"
          stroke="#8DE0B4"
          strokeOpacity="0.18"
          strokeWidth="1"
        />
        <line
          x1="640"
          y1="1"
          x2="1200"
          y2="1"
          stroke="#8DE0B4"
          strokeOpacity="0.14"
          strokeWidth="1"
        />

        {/* Subtle geometric facet strictly on open Settings/Profile right edge */}
        {variant !== "dashboard" && (
          <g transform="translate(1045 36) scale(1.45)" className="hidden md:block">
            <path
              d={FUSE_LENS_CORE}
              fill="#02D564"
              fillOpacity="0.08"
              stroke="#8DE0B4"
              strokeOpacity="0.16"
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
