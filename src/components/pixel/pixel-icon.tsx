export type PixelIconName = "shield" | "scanner" | "terminal" | "lock" | "file" | "bug" | "check";

// 8x8 so every size (16/24/32) is a whole-pixel multiple.
const GRIDS: Record<PixelIconName, string[]> = {
  shield: ["########", "#......#", "#..##..#", "#.####.#", "#..##..#", ".#....#.", "..#..#..", "...##..."],
  scanner: [".####...", "#....#..", "#.##.#..", "#.##.#..", "#....#..", ".#####..", ".....##.", "......##"],
  terminal: ["########", "#......#", "#.#....#", "#..#...#", "#.#.##.#", "#......#", "########", "........"],
  lock: ["..####..", ".#....#.", ".#....#.", "########", "###..###", "###..###", "########", "........"],
  file: ["#####...", "#...##..", "#....##.", "#.###.#.", "#.....#.", "#.###.#.", "#.....#.", "#######."],
  bug: ["#.#..#.#", ".#....#.", "..####..", "#.#..#.#", ".######.", "#.####.#", "..#..#..", ".#....#."],
  check: ["........", "......##", ".....##.", "....##..", "##.##...", ".###....", "..#.....", "........"],
};

/** Each row's filled runs as [x, y, width]. */
function runs(rows: string[]): [number, number, number][] {
  return rows.flatMap((row, y) =>
    [...row.matchAll(/#+/g)].map((m) => [m.index, y, m[0].length] as [number, number, number]),
  );
}

export function PixelIcon({
  name,
  size = 16,
  title,
  className,
}: {
  name: PixelIconName;
  size?: 16 | 24 | 32;
  title?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 8 8"
      width={size}
      height={size}
      fill="currentColor"
      shapeRendering="crispEdges"
      className={className}
      {...(title ? { role: "img" } : { "aria-hidden": true })}
    >
      {title && <title>{title}</title>}
      {runs(GRIDS[name]).map(([x, y, w]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={w} height={1} />
      ))}
    </svg>
  );
}
