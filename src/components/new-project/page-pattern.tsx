import type { CSSProperties, ReactNode } from "react";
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
};

const REDUCE = "motion-reduce:transition-none!";

/** One page of a site drawn as a wireframe in the pattern its role gets under the layout style (spans only: it may sit in a button). */
export function PagePattern({ role, layout, paint }: { role: PageRole; layout: LayoutId; paint: Paint }) {
  const key = patternKey(role, layout) ?? `auto.${role}`;
  const bar = (width: string, color = paint.muted, height = 4): ReactNode => (
    <span
      className="block shrink-0"
      style={{ width, height, background: color, borderRadius: paint.pill ? 999 : 0, opacity: color === paint.muted ? 0.6 : 1 }}
    />
  );
  const panel = (className: string, children?: ReactNode, style?: CSSProperties) => (
    <span className={`${className} ${REDUCE}`} style={{ ...paint.panel, ...style }}>
      {children}
    </span>
  );
  const media = (className: string) => <span className={`block ${className}`} style={paint.media} />;
  const lines = (n: number) => Array.from({ length: n }, (_, i) => <span key={i}>{bar(i % 3 === 2 ? "70%" : "100%")}</span>);

  const body = (() => {
    switch (key) {
      case "visual.home":
        return (
          <>
            {panel("flex flex-col gap-1 p-1", <>{media("h-7 w-full")}{bar("55%", paint.ink, 5)}</>)}
            <span className="grid flex-1 grid-cols-3 grid-rows-2 gap-1">
              {panel("col-span-2 row-span-2 block", null, paint.media)}
              {panel("block")}
              {panel("block")}
            </span>
          </>
        );
      case "editorial.home":
        return (
          <span className="grid flex-1 grid-cols-[2fr_1fr] gap-1.5">
            {panel("flex flex-col gap-1 p-1", <>{media("h-9")}{bar("90%", paint.ink, 5)}{bar("70%", paint.ink, 5)}{bar("100%")}{bar("80%")}</>)}
            <span className="flex flex-col gap-1">
              {[0, 1, 2].map((i) => (
                <span key={i}>{panel("flex flex-col gap-0.5 p-1", <>{bar("90%", paint.ink)}{bar("60%")}</>)}</span>
              ))}
            </span>
          </span>
        );
      case "focused.home":
        return (
          <>
            {panel("flex items-center justify-between gap-1 p-1.5", <>{bar("45%", paint.ink, 5)}{bar("18%", paint.accent, 6)}</>)}
            {[0, 1, 2].map((i) => (
              <span key={i}>{panel("flex flex-col gap-0.5 p-1", <>{bar("35%", paint.ink)}{bar("90%")}</>)}</span>
            ))}
          </>
        );
      case "visual.list":
        return (
          <span className="grid flex-1 grid-cols-3 gap-1">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <span key={i}>{panel("flex flex-col gap-0.5 p-0.5", <>{media("aspect-square w-full")}{bar("80%", paint.ink, 3)}</>)}</span>
            ))}
          </span>
        );
      case "editorial.list":
        return [0, 1, 2, 3].map((i) => (
          <span key={i}>{panel("flex items-center gap-1 p-1", <>{media("h-5 w-7")}<span className="flex flex-1 flex-col gap-0.5">{bar("80%", paint.ink)}{bar("100%")}</span></>)}</span>
        ));
      case "focused.list":
        return panel(
          "flex flex-1 flex-col",
          [0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i} className="grid grid-cols-[2fr_1fr_1fr] gap-1 px-1 py-[3px]" style={{ borderTop: i ? paint.panel.border : undefined }}>
              {bar("80%", i ? paint.ink : paint.accent, 3)}
              {bar("70%", paint.muted, 3)}
              {bar("50%", paint.muted, 3)}
            </span>
          )),
        );
      case "visual.detail":
        return (
          <span className="grid flex-1 grid-cols-2 gap-1.5">
            {panel("block", null, paint.media)}
            <span className="flex flex-col gap-1 py-1">{bar("90%", paint.ink, 5)}{bar("50%", paint.accent, 5)}{lines(3)}</span>
          </span>
        );
      case "editorial.detail":
        return (
          <span className="grid flex-1 grid-cols-[2fr_1fr] gap-1.5">
            <span className="flex flex-col gap-1">{bar("90%", paint.ink, 5)}{lines(5)}</span>
            <span className="flex flex-col gap-1">
              {[0, 1, 2].map((i) => (
                <span key={i}>{panel("flex flex-col gap-0.5 p-0.5", <>{media("h-3 w-full")}{bar("80%")}</>)}</span>
              ))}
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
            {panel("flex flex-1 flex-col gap-1 p-1.5", lines(4))}
          </>
        );
      case "fixed.longform":
        return <span className="mx-auto flex w-3/4 flex-col gap-1">{bar("85%", paint.ink, 5)}{lines(7)}</span>;
      case "fixed.form":
        return panel(
          "mx-auto flex w-2/3 flex-col gap-1.5 p-1.5",
          <>
            {bar("60%", paint.ink, 5)}
            {[0, 1, 2].map((i) => (
              <span key={i} className="block h-2.5 w-full" style={{ border: paint.panel.border, borderRadius: paint.panel.borderRadius }} />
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
              <span className="grid grid-cols-3 gap-1">
                {[0, 1, 2].map((i) => (
                  <span key={i}>{panel("flex flex-col gap-0.5 p-1", <>{bar("50%")}{bar("70%", paint.ink, 5)}</>)}</span>
                ))}
              </span>
              {panel("flex flex-1 items-end gap-1 p-1", [40, 70, 55, 85, 60].map((h, i) => <span key={i} className="block flex-1" style={{ height: `${h}%`, ...paint.media }} />))}
            </span>
          </span>
        );
      // Auto: neutral pages, the AI picks the real pattern.
      case "auto.home":
        return (
          <>
            {panel("flex items-center gap-1.5 p-1.5", <><span className="flex flex-1 flex-col gap-1">{bar("80%", paint.ink, 5)}{bar("90%")}</span>{media("h-7 w-2/5")}</>)}
            <span className="grid grid-cols-3 gap-1">
              {[0, 1, 2].map((i) => (
                <span key={i}>{panel("flex flex-col gap-0.5 p-1", <>{bar("80%", paint.ink)}{bar("55%")}</>)}</span>
              ))}
            </span>
          </>
        );
      case "auto.list":
        return (
          <span className="grid grid-cols-2 gap-1">
            {[0, 1, 2, 3].map((i) => (
              <span key={i}>{panel("flex flex-col gap-0.5 p-1", <>{bar("80%", paint.ink)}{bar("100%")}{bar("55%")}</>)}</span>
            ))}
          </span>
        );
      default:
        return (
          <>
            {bar("70%", paint.ink, 5)}
            {media("h-8 w-full")}
            {lines(3)}
          </>
        );
    }
  })();

  return (
    <span data-pattern={key} className="flex min-h-0 flex-1 flex-col gap-1">
      {body}
    </span>
  );
}
