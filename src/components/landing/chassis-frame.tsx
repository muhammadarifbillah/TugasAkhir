import type { ReactNode } from "react";

type CrossPosition = "tl" | "tr" | "bl" | "br";

const CROSS_POS: Record<CrossPosition, string> = {
  tl: "-left-[6px] -top-[6px]",
  tr: "-right-[6px] -top-[6px]",
  bl: "-left-[6px] -bottom-[6px]",
  br: "-right-[6px] -bottom-[6px]",
};

/**
 * Microscopic hairline registration mark (+) anchored to vertical rail seams.
 */
export function ChassisCross({
  position,
  tone = "auto",
}: {
  position: CrossPosition;
  tone?: "auto" | "obsidian";
}) {
  const colourClass =
    tone === "obsidian"
      ? "text-[#6AA8FF]/55"
      : "text-[#6AA8FF]/50";

  return (
    <svg
      viewBox="0 0 11 11"
      width={11}
      height={11}
      aria-hidden="true"
      className={`pointer-events-none absolute z-10 hidden sm:block ${CROSS_POS[position]} ${colourClass}`}
    >
      <path d="M5.5 0V11M0 5.5H11" fill="none" stroke="currentColor" strokeWidth={1.25} />
    </svg>
  );
}

export interface ChassisFrameProps {
  children?: ReactNode;
  className?: string;
  tone?: "auto" | "obsidian";
  showTopCrosses?: boolean;
  showBottomCrosses?: boolean;
}

/**
 * Clean vertical rail wrapper aligning sections along a 6xl grid container.
 */
export function ChassisFrame({
  children,
  className = "",
  tone = "auto",
  showTopCrosses = true,
  showBottomCrosses = false,
}: ChassisFrameProps) {
  const railClass =
    tone === "obsidian"
      ? "border-[#6AA8FF]/18"
      : "border-[#B8C4D9]/12";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
      <div className={`relative border-x px-4 sm:px-8 ${railClass} ${className}`}>
        {showTopCrosses && (
          <>
            <ChassisCross position="tl" tone={tone} />
            <ChassisCross position="tr" tone={tone} />
          </>
        )}
        {showBottomCrosses && (
          <>
            <ChassisCross position="bl" tone={tone} />
            <ChassisCross position="br" tone={tone} />
          </>
        )}
        {children}
      </div>
    </div>
  );
}
