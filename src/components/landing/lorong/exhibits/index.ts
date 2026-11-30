import { analisisLeft, analisisRight } from "./analisis";
import { desainLeft, desainRight } from "./desain";
import type { BuildExhibit } from "./kit";
import { pengembanganLeft, pengembanganRight } from "./pengembangan";
import { pengujianLeft, pengujianRight } from "./pengujian";
import { serahTerimaRight } from "./serah-terima";

export type { Exhibit } from "./kit";

/** [left, right] per station. Station 5's left side is the Manual Book on its lectern. */
export const EXHIBITS: [BuildExhibit | null, BuildExhibit][] = [
  [analisisLeft, analisisRight],
  [desainLeft, desainRight],
  [pengembanganLeft, pengembanganRight],
  [pengujianLeft, pengujianRight],
  [null, serahTerimaRight],
];
