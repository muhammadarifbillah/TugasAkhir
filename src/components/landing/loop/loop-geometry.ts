/** How far the return lane's control points reach past the end stations (the drawn curve reaches 3/4 of it). */
// 143 = margin - LANE_HALF: the control points, lane width included, stay inside the viewBox.
const BEND = 143;

export const LOOP_VIEW = { width: 1000, height: 680, margin: 165, pitch: 155, yTop: 200, yBottom: 330, yReturn: 600 } as const;
/** Half a station box (88 px glass box at the lg width), in viewBox units. */
export const STATION_HALF = 45;
/** Half the lane surface stroke (strokeWidth 44). */
export const LANE_HALF = 22;
/** How far the dark side of the raised lane drops below its surface. */
export const LANE_DROP = 10;
/** Text box beside each station: sized for the smallest desktop width (lg, about 1 px per unit). */
export const LOOP_TEXT = { w: 140, h: 160, gap: 12 } as const;

export interface LoopLayout {
  stations: { x: number; y: number }[];
  /** Path d through every station in order. */
  forward: string;
  /** Path d from the last station, round below, back to the first. */
  back: string;
  arrows: { x: number; y: number; angle: number; dir: "forward" | "back" }[];
  /** Text box right of each station: above the lane on top rows, below it on bottom rows. */
  labels: { x: number; y: number; w: number; h: number }[];
  returnLabel: { x: number; y: number };
}

const r = (v: number) => Math.round(v * 10) / 10;
const pt = (x: number, y: number) => `${r(x)} ${r(y)}`;

/** Winding left-to-right path through `n` (>= 2) gate stations with a return lane underneath. */
export function loopLayout(n: number, view: typeof LOOP_VIEW = LOOP_VIEW): LoopLayout {
  const { width, margin, pitch, yTop, yBottom, yReturn } = view;
  const stations = Array.from({ length: n }, (_, i) => ({
    x: margin + i * pitch,
    y: i % 2 === 0 ? yTop : yBottom,
  }));

  let forward = `M${pt(0, stations[0].y)} L${pt(stations[0].x, stations[0].y)}`;
  const arrows: LoopLayout["arrows"] = [];
  for (let i = 0; i + 1 < n; i++) {
    const a = stations[i];
    const b = stations[i + 1];
    const xm = (a.x + b.x) / 2;
    forward += ` C${pt(xm, a.y)}, ${pt(xm, b.y)}, ${pt(b.x, b.y)}`;
    // Derivative of this cubic at t = 0.5.
    const angle = (Math.atan2(1.5 * (b.y - a.y), 0.75 * (b.x - a.x)) * 180) / Math.PI;
    arrows.push({ x: r(xm), y: r((a.y + b.y) / 2), angle: r(angle), dir: "forward" });
  }
  // Both ends run off the wall: stage 1 enters from the left edge, stage 5 exits at the right edge.
  forward += ` L${pt(width, stations[n - 1].y)}`;

  const first = stations[0];
  const last = stations[n - 1];
  const back =
    `M${pt(last.x, last.y)} C${pt(last.x + BEND, last.y)}, ${pt(last.x + BEND, yReturn)}, ${pt(last.x, yReturn)}` +
    ` L${pt(first.x, yReturn)} C${pt(first.x - BEND, yReturn)}, ${pt(first.x - BEND, first.y)}, ${pt(first.x, first.y)}`;
  arrows.push({ x: width / 2, y: yReturn, angle: 180, dir: "back" });

  const labels = stations.map((s, i) => ({
    x: s.x + STATION_HALF + LOOP_TEXT.gap,
    y: i % 2 === 0 ? s.y - LANE_HALF - LOOP_TEXT.gap - LOOP_TEXT.h : s.y + LANE_HALF + LANE_DROP + LOOP_TEXT.gap,
    w: LOOP_TEXT.w,
    h: LOOP_TEXT.h,
  }));

  return { stations, forward, back, arrows, labels, returnLabel: { x: width / 2, y: yReturn + LANE_HALF + LANE_DROP + 8 } };
}
