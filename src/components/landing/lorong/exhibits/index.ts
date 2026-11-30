import { analisisLeft, analisisRight } from "./analisis";
import { desainLeft, desainRight } from "./desain";
import type { BuildExhibit } from "./kit";
import { pengembanganLeft, pengembanganRight } from "./pengembangan";
import { pengujianLeft, pengujianRight } from "./pengujian";
export type { Exhibit } from "./kit";

/** [left, right] per station. Station 5 has no exhibits: its walls carry the six book lecterns (room.ts). */
export const EXHIBITS: [BuildExhibit | null, BuildExhibit | null][] = [
  [analisisLeft, analisisRight],
  [desainLeft, desainRight],
  [pengembanganLeft, pengembanganRight],
  [pengujianLeft, pengujianRight],
  [null, null],
];
