import type { CSSProperties, ReactNode } from "react";
import { Rocket, Star, type LucideIcon } from "lucide-react";
import type { DesignPrefs, IconStyle, Imagery } from "@/lib/design-prefs";
import { patternKey, type LayoutId } from "@/lib/layout-styles";
import type { PageRole } from "@/lib/page-roles";

/** Colours and surfaces to draw with: theme tokens in the preview, FUSE neutral tokens on type cards. */
export type Paint = {
  panel: CSSProperties;
  ink: string;
  muted: string;
  accent: string;
  media: CSSProperties;
  pill: boolean;
  /** The line around a form field, where that of the panels cannot be seen on it. */
  field?: string;
  /** The design choices to draw; absent on type cards and wherever nothing is chosen yet. */
  traits?: Pick<DesignPrefs, "density" | "textScale" | "imagery" | "iconStyle" | "motionLevel">;
};

const REDUCE = "motion-reduce:transition-none!";
/** Tailwind's spacing unit inside a page: every gap and padding follows the density. */
const SPACING = { spacious: "0.7rem", comfortable: "0.45rem", standard: "0.25rem", compact: "0.17rem" } as const;
const LIFT = { none: "", scroll: "", subtle: `motion-safe:hover:-translate-y-px ${REDUCE}`, expressive: `motion-safe:hover:-translate-y-1 ${REDUCE}` } as const;

/** An icon in the chosen style; "none" draws nothing. */
export function StyledIcon({ icon: Icon, iconStyle, className }: { icon: LucideIcon; iconStyle: IconStyle; className: string }) {
  return iconStyle === "none" ? null : (
    <Icon
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      fill={iconStyle === "filled" || iconStyle === "duotone" ? "currentColor" : "none"}
      fillOpacity={iconStyle === "duotone" ? 0.3 : undefined}
      strokeWidth={iconStyle === "rounded" ? 3.2 : undefined}
    />
  );
}

/** What fills a picture area, which has to be `relative`: a landscape photo, a flat drawing, an icon, or letters on whitespace. It never sets the size of the area. */
export function Picture({ imagery, paint }: { imagery: Imagery; paint: Pick<Paint, "ink" | "muted" | "accent"> }) {
  const { ink, muted, accent } = paint;
  // At most twice as high as it is wide.
  const area = "absolute inset-0 m-auto max-h-[200cqw]";
  if (imagery === "minimal")
    return (
      <span data-picture={imagery} className={area} style={{ borderBottom: `1px solid ${muted}` }}>
        <svg viewBox="0 0 60 40" className="block h-full w-full">
          <text x="30" y="29" textAnchor="middle" fontSize="26" fontWeight="600" fill={muted}>Aa</text>
        </svg>
      </span>
    );
  if (imagery === "pattern" || imagery === "threeD")
    return (
      <span data-picture={imagery} className={area} style={{ background: `color-mix(in srgb, ${accent} 14%, transparent)` }}>
        <svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" className="block h-full w-full">
          {imagery === "pattern" ? (
            <g fill={accent}>
              <circle cx="10" cy="10" r="7" />
              <path d="M23 3h14v14H23z" fill={ink} />
              <path d="M44 17 51 3l7 14z" />
              <path d="M3 37l7-14 7 14z" fill={muted} />
              <circle cx="30" cy="30" r="7" fill="none" stroke={accent} strokeWidth="3" />
              <path d="M44 23h14v14H44z" fill={muted} />
            </g>
          ) : (
            <g stroke={ink} strokeWidth="1" strokeLinejoin="round">
              <path d="M30 6 46 14 30 22 14 14Z" fill={accent} fillOpacity="0.45" />
              <path d="M14 14 30 22V37L14 29Z" fill={accent} />
              <path d="M46 14 30 22V37L46 29Z" fill={accent} fillOpacity="0.7" />
            </g>
          )}
        </svg>
      </span>
    );
  // A photo keeps its own light and shade, on a dark page too.
  const shade = (tone: "black" | "white", percent: number) => `color-mix(in srgb, ${accent}, ${tone} ${percent}%)`;
  if (imagery === "iconic")
    return (
      <span data-picture={imagery} className={`${area} flex items-center justify-center`} style={{ background: `color-mix(in srgb, ${accent} 14%, transparent)`, color: accent }}>
        <Rocket aria-hidden="true" className="h-3/5 max-h-9 w-auto" />
      </span>
    );
  return (
    <span
      data-picture={imagery}
      className={area}
      style={{
        background:
          imagery === "photo" || imagery === "video"
            ? `linear-gradient(180deg, ${shade("white", 35)}, ${shade("white", 85)})`
            : `color-mix(in srgb, ${muted} 18%, transparent)`,
      }}
    >
      <svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" className="block h-full w-full">
        {imagery === "photo" || imagery === "video" ? (
          <>
            <circle cx="44" cy="11" r="5" fill="white" />
            <path d="M-20 40 L6 17 L18 27 L30 14 L52 34 L62 26 L80 40Z" fill={shade("black", 40)} />
            <path d="M-20 40 L12 28 L26 34 L44 26 L80 40Z" fill={shade("black", 72)} />
            {imagery === "video" && (
              <>
                <circle cx="30" cy="20" r="9" fill="white" />
                <path d="M27 15 L36 20 L27 25Z" fill={shade("black", 72)} />
              </>
            )}
          </>
        ) : (
          <g stroke={ink} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
            <circle cx="21" cy="19" r="10" fill={accent} />
            <path d="M31 33 L41 13 L51 33Z" fill={muted} />
            <path d="M6 33 H54 M9 9 q3 -4 6 0 t6 0" fill="none" />
          </g>
        )}
      </svg>
    </span>
  );
}

/**
 * One page of a site drawn as a wireframe in the pattern its role gets under the layout style (spans only: it may sit in a button).
 * In a narrow `@container`, which the large preview puts around it, columns go below each other so that no picture becomes a strip.
 */
export function PagePattern({ role, layout, paint }: { role: PageRole; layout: LayoutId; paint: Paint }) {
  const key = patternKey(role, layout) ?? `auto.${role}`;
  const { traits } = paint;
  const bar = (width: string, color = paint.muted, height = 4): ReactNode => (
    <span
      className="block shrink-0"
      style={{ width, height: height * (traits?.textScale === "xlarge" ? 2 : traits?.textScale === "large" ? 1.5 : 1), background: color, borderRadius: paint.pill ? 999 : 0, opacity: color === paint.muted ? 0.6 : 1 }}
    />
  );
  const panel = (className: string, children?: ReactNode, style?: CSSProperties) => (
    <span
      className={`${className} ${traits ? LIFT[traits.motionLevel] : REDUCE}`}
      style={{ ...paint.panel, ...style, ...(traits?.motionLevel === "none" ? { transition: undefined } : {}) }}
    >
      {children}
    </span>
  );
  const picture = traits && <Picture imagery={traits.imagery} paint={paint} />;
  const media = (className: string) =>
    picture ? (
      <span className={`relative block overflow-hidden [container-type:inline-size] ${className}`} style={{ borderRadius: paint.media.borderRadius }}>{picture}</span>
    ) : (
      <span className={`block ${className}`} style={paint.media} />
    );
  /** A panel that is all picture. */
  const cover = (className: string) => (picture ? panel(`relative overflow-hidden [container-type:inline-size] ${className}`, picture) : panel(className, null, paint.media));
  /** The heading of a card or row, behind its icon when the design has icons. */
  const title = (width: string, height = 4) =>
    traits && traits.iconStyle !== "none" ? (
      <span className="flex items-center gap-1" style={{ color: paint.accent }}>
        <StyledIcon icon={Star} iconStyle={traits.iconStyle} className="size-[7px]" />
        <span className="min-w-0 flex-1">{bar(width, paint.ink, height)}</span>
      </span>
    ) : (
      bar(width, paint.ink, height)
    );
  const airy = traits?.density === "comfortable" || traits?.density === "spacious";
  /** Repeated cards or rows: airy pages fit `step` fewer, compact ones `step` more. */
  const indexes = (n: number, step: number) => {
    const more = traits?.density === "compact" ? step : airy ? -step : 0;
    return Array.from({ length: Math.max(step, n + more) }, (_, i) => i);
  };
  const repeat = (n: number, step: number, item: () => ReactNode) => indexes(n, step).map((i) => <span key={i} data-row={traits && ""} className="grid min-w-0 grid-cols-1">{item()}</span>);
  const lines = (n: number) => Array.from({ length: n }, (_, i) => <span key={i}>{bar(i % 3 === 2 ? "70%" : "100%")}</span>);

  const body = (() => {
    switch (key) {
      case "visual.home":
        return (
          <>
            {panel("flex flex-col gap-1 p-1", <>{media(traits ? "aspect-7/2 min-h-7 w-full" : "h-7 w-full")}{bar("55%", paint.ink, 5)}</>)}
            <span className={`grid grid-cols-3 grid-rows-2 gap-1 ${traits ? "aspect-4/1 min-h-12 w-full shrink-0 grow @max-[8rem]:aspect-auto @max-[8rem]:min-h-20 @max-[8rem]:grid-cols-2 @max-[8rem]:grid-rows-[3fr_1fr]" : "flex-1"}`}>
              {cover(`col-span-2 row-span-2 block ${traits ? "@max-[8rem]:row-span-1" : ""}`)}
              {panel("flex flex-col justify-end p-1", traits && title("80%"))}
              {panel("flex flex-col justify-end p-1", traits && title("80%"))}
            </span>
          </>
        );
      case "editorial.home":
        return (
          <span className="grid flex-1 grid-cols-[2fr_1fr] gap-1.5 @max-[8rem]:grid-cols-1">
            {panel("flex min-w-0 flex-col gap-1 p-1", <>{media("aspect-3/1 min-h-9 w-full shrink-0 grow")}{bar("90%", paint.ink, 5)}{bar("70%", paint.ink, 5)}{bar("100%")}{bar("80%")}</>)}
            <span className="grid gap-1">
              {repeat(3, 1, () => panel("flex flex-col justify-center gap-0.5 p-1", <>{title("90%")}{bar("60%")}</>))}
            </span>
          </span>
        );
      case "focused.home":
        return (
          <>
            {panel("flex items-center justify-between gap-1 p-1.5", <>{bar("45%", paint.ink, 5)}{bar("18%", paint.accent, 6)}</>)}
            <span className="grid flex-1 gap-1">
              {repeat(3, 1, () => panel("flex flex-col justify-center gap-0.5 p-1", <>{title("35%")}{bar("90%")}</>))}
            </span>
          </>
        );
      case "visual.list":
        return (
          <span className={`grid flex-1 gap-1 ${airy ? "grid-cols-2 @max-[5rem]:grid-cols-1" : "grid-cols-3 @max-[8rem]:grid-cols-2"}`}>
            {repeat(6, airy ? 2 : 3, () => panel("flex flex-col gap-0.5 p-0.5", <>{media("aspect-2/1 w-full shrink-0 grow")}{title("80%", 3)}</>))}
          </span>
        );
      case "editorial.list":
        return (
          <span className="grid flex-1 gap-1">
            {repeat(4, 1, () =>
              panel("flex items-center gap-1 p-1", <>{media("aspect-5/2 w-1/4 @max-[8rem]:aspect-2/1 @max-[8rem]:w-2/5")}<span className="flex flex-1 flex-col gap-0.5">{title("80%")}{bar("100%")}</span></>),
            )}
          </span>
        );
      case "focused.list":
        return panel(
          "grid flex-1",
          indexes(6, 2).map((i) => (
            <span key={i} data-row={traits && ""} className="grid grid-cols-[2fr_1fr_1fr] items-center gap-1 px-1 py-0.75" style={{ borderTop: i ? paint.panel.border : undefined }}>
              {i ? title("80%", 3) : bar("80%", paint.accent, 3)}
              {bar("70%", paint.muted, 3)}
              {bar("50%", paint.muted, 3)}
            </span>
          )),
        );
      case "visual.detail":
        return (
          <span className="grid flex-1 grid-cols-2 gap-1.5 @max-[8rem]:grid-cols-1">
            {cover("block min-h-12")}
            <span className="flex flex-col gap-1 py-1">{bar("90%", paint.ink, 5)}{bar("50%", paint.accent, 5)}{lines(3)}</span>
          </span>
        );
      case "editorial.detail":
        return (
          <span className="grid flex-1 grid-cols-[2fr_1fr] gap-1.5 @max-[8rem]:grid-cols-1">
            <span className="flex flex-col gap-1">{bar("90%", paint.ink, 5)}{lines(5)}</span>
            <span className="grid gap-1">
              {repeat(3, 1, () => panel("flex flex-col gap-0.5 p-0.5", <>{media("aspect-7/2 w-full shrink-0 grow")}{bar("80%")}</>))}
            </span>
          </span>
        );
      case "focused.detail":
        return (
          <>
            {bar("60%", paint.ink, 5)}
            <span className="flex gap-1">
              {bar("22%", paint.accent, 4)}
              {bar("18%")}
              {bar("18%")}
            </span>
            {panel("flex flex-1 flex-col gap-1 p-1.5", <>{media("aspect-7/2 w-full shrink-0 grow")}{lines(3)}</>)}
          </>
        );
      case "fixed.longform":
        return <span className="mx-auto flex w-3/4 flex-col gap-1">{bar("85%", paint.ink, 5)}{lines(7)}</span>;
      case "fixed.form":
        return panel(
          "m-auto flex w-2/3 flex-col gap-1.5 p-1.5",
          <>
            {bar("60%", paint.ink, 5)}
            {[0, 1, 2].map((i) => (
              <span key={i} className="block h-2.5 w-full" style={{ border: paint.field ?? paint.panel.border, borderRadius: paint.panel.borderRadius }} />
            ))}
            {bar("40%", paint.accent, 6)}
          </>,
        );
      case "fixed.summary":
        return panel(
          "mx-auto flex w-2/3 flex-col gap-1.5 p-1.5",
          <>
            {bar("55%", paint.ink, 5)}
            {[0, 1, 2].map((i) => (
              <span key={i} className="flex items-center justify-between gap-1">
                {bar("55%")}
                {bar("20%", paint.ink, 3)}
              </span>
            ))}
            <span className="flex items-center justify-between gap-1 pt-1" style={{ borderTop: paint.panel.border }}>
              {bar("30%", paint.ink, 5)}
              {bar("25%", paint.accent, 5)}
            </span>
          </>,
        );
      case "fixed.dashboard":
        return (
          <span className="grid flex-1 grid-cols-[1fr_3fr] gap-1.5">
            {panel("flex flex-col gap-1 p-1", [0, 1, 2, 3, 4].map((i) => <span key={i}>{bar(i ? "80%" : "60%", i ? paint.muted : paint.accent)}</span>))}
            <span className="flex flex-col gap-1">
              <span className={`grid gap-1 ${airy ? "grid-cols-2" : "grid-cols-3"}`}>
                {repeat(3, airy ? 1 : 3, () => panel("flex flex-col gap-0.5 p-1", <>{bar("50%")}{title("70%", 5)}</>))}
              </span>
              {panel("flex flex-1 items-end gap-[4%] p-0.5", [40, 70, 55, 85, 60].map((h, i) => <span key={i} className="block flex-1" style={{ height: `${h}%`, ...paint.media }} />))}
            </span>
          </span>
        );
      // Auto: neutral pages, the AI picks the real pattern.
      case "auto.home":
        return (
          <>
            {panel(
              "flex flex-1 items-center gap-1.5 p-1.5 @max-[8rem]:flex-col",
              <><span className="flex w-full flex-1 flex-col gap-1 @max-[8rem]:flex-none">{bar("80%", paint.ink, 5)}{bar("90%")}</span>{media("aspect-5/2 min-h-7 w-2/5 self-stretch @max-[8rem]:w-full @max-[8rem]:shrink-0 @max-[8rem]:grow")}</>,
            )}
            <span className="grid grid-cols-3 gap-1">
              {repeat(3, 3, () => panel("flex flex-col gap-0.5 p-1", <>{title("80%")}{bar("55%")}</>))}
            </span>
          </>
        );
      case "auto.list":
        return (
          <span className={`grid flex-1 gap-1 ${airy ? "grid-cols-1" : "grid-cols-2"}`}>
            {repeat(4, airy ? 1 : 2, () => panel("flex flex-col justify-between gap-0.5 p-1", <>{title("80%")}{bar("100%")}{bar("55%")}</>))}
          </span>
        );
      default:
        return (
          <>
            {bar("70%", paint.ink, 5)}
            {media("aspect-7/2 min-h-8 w-full shrink-0 grow")}
            {lines(3)}
          </>
        );
    }
  })();

  return (
    <span
      data-pattern={key}
      {...(traits && {
        "data-density": traits.density,
        "data-text-scale": traits.textScale,
        "data-imagery": traits.imagery,
        "data-icon-style": traits.iconStyle,
        "data-motion": traits.motionLevel,
        style: { "--spacing": SPACING[traits.density] } as CSSProperties,
      })}
      className="flex min-h-0 flex-1 flex-col gap-1"
    >
      {body}
    </span>
  );
}
