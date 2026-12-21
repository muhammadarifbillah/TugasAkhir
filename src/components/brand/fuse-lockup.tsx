import { cn } from "@/lib/utils";
import {
  FUSE_ACCENT_DARK,
  FUSE_ACCENT_LIGHT,
  FUSE_CAP,
  FUSE_LENS_BOTTOM,
  FUSE_LENS_CORE,
  FUSE_LENS_LEFT,
  FUSE_LENS_RIGHT,
  FUSE_LENS_TOP,
  FUSE_LOCKUP_WIDTH,
  FUSE_PAD,
  FUSE_STACKED_HEIGHT,
  FUSE_STACKED_WIDTH,
  FUSE_WORD_WIDTH,
  FUSE_WORD_X,
  WORD_FUSE,
} from "@/components/brand/fuse-geometry";

export { WORD_FUSE };

export type FuseLogoVariant = "lockup" | "mark" | "wordmark" | "stacked";
export type FuseLogoSurface = "auto" | "dark" | "light";

/**
 * FUSE Code-Lens Hub v2 mark + Neo-Grotesque geometric wordmark with contextual variants and surface contrast.
 */
export function FuseLockup({
  label,
  className,
  markOnly,
  variant,
  surface = "auto",
}: {
  label: string;
  className?: string;
  markOnly?: boolean;
  variant?: FuseLogoVariant;
  surface?: FuseLogoSurface;
}) {
  const resolvedVariant: FuseLogoVariant = variant ?? (markOnly ? "mark" : "lockup");
  const coreFill =
    surface === "dark"
      ? FUSE_ACCENT_DARK
      : surface === "light"
        ? FUSE_ACCENT_LIGHT
        : "var(--fuse-accent-key, #02D564)";

  let viewWidth = FUSE_LOCKUP_WIDTH;
  let viewHeight = FUSE_CAP;
  if (resolvedVariant === "mark") {
    viewWidth = FUSE_CAP;
  } else if (resolvedVariant === "wordmark") {
    viewWidth = FUSE_WORD_WIDTH;
  } else if (resolvedVariant === "stacked") {
    viewWidth = FUSE_STACKED_WIDTH;
    viewHeight = FUSE_STACKED_HEIGHT;
  }

  const showMark = resolvedVariant !== "wordmark";
  const showWord = resolvedVariant !== "mark";
  const wordTransform =
    resolvedVariant === "lockup"
      ? `translate(${FUSE_WORD_X} 0)`
      : resolvedVariant === "stacked"
        ? "translate(20 102) scale(0.5)"
        : undefined;

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`${-FUSE_PAD} ${-FUSE_PAD} ${viewWidth + FUSE_PAD * 2} ${viewHeight + FUSE_PAD * 2}`}
      fill="none"
      className={cn("fuse-lockup", className)}
    >
      {showMark && (
        <g
          className="fuse-lens"
          transform={resolvedVariant === "stacked" ? "translate(30 0)" : undefined}
          aria-hidden="true"
        >
          <path className="fuse-rail" d={FUSE_LENS_TOP} fill="currentColor" />
          <path className="fuse-rail" d={FUSE_LENS_BOTTOM} fill="currentColor" />
          <path className="fuse-bracket" d={FUSE_LENS_LEFT} fill="currentColor" />
          <path className="fuse-bracket" d={FUSE_LENS_RIGHT} fill="currentColor" />
          <path className="fuse-core" d={FUSE_LENS_CORE} fill={coreFill} />
        </g>
      )}

      {showWord && (
        <g className="fuse-word" transform={wordTransform} fill="currentColor" aria-hidden="true">
          {WORD_FUSE.map((d, index) => (
            <path key={index} d={d} />
          ))}
        </g>
      )}
    </svg>
  );
}
