/**
 * Upgraded FUSE Code-Lens Hub v2 on a 100x100 optical grid
 * (bounds x:6..94, y:10..90, uniform ~13.5 stroke weight, 8.5-unit 45deg channels).
 * Top/bottom machined gate rails + left/right code brackets (< >) + solid Emerald verification core.
 */
export const FUSE_LENS_TOP = "M 29 10 H 71 V 13 L 61 23 H 39 L 29 13 Z";
export const FUSE_LENS_BOTTOM = "M 39 77 H 61 L 71 87 V 90 H 29 V 87 Z";
export const FUSE_LENS_LEFT = "M 28 24 L 38 34 L 22 50 L 38 66 L 28 76 L 6 54 V 46 Z";
export const FUSE_LENS_RIGHT = "M 72 24 L 62 34 L 78 50 L 62 66 L 72 76 L 94 54 V 46 Z";
export const FUSE_LENS_CORE = "M 50 34 L 66 50 L 50 66 L 34 50 Z";

export const FUSE_ACCENT_DARK = "#02D564";
export const FUSE_ACCENT_LIGHT = "#047842";

/**
 * Refined Neo-Grotesque geometric wordmark "FUSE"
 * (x:0..240, y:12.2..87.8, uniform ~13.5 stroke, cubic Bezier U and S).
 */
export const WORD_FUSE = [
  "M 0 13 H 45 V 26 H 13.5 V 43.5 H 40 V 56.5 H 13.5 V 87 H 0 Z",
  "M 56 13 H 69.5 V 60 C 69.5 68.1 75.4 74.3 83 74.3 C 90.6 74.3 96.5 68.1 96.5 60 V 13 H 110 V 60 C 110 75.5 98.2 87.8 83 87.8 C 67.8 87.8 56 75.5 56 60 Z",
  "M 175.5 21.5 L 168 32 C 163.5 27.6 157.8 25.2 151.2 25.2 C 143.6 25.2 139.5 28.4 139.5 33.2 C 139.5 38.2 143.5 40.4 152.5 42.3 L 158.2 43.5 C 171.2 46.2 178 52.6 178 65.2 C 178 79.2 167.2 87.8 150.8 87.8 C 139.2 87.8 130.2 84.1 124 77.8 L 131.8 66.8 C 136.8 71.8 143.2 74.6 151 74.6 C 159.6 74.6 164.4 71.2 164.4 65.6 C 164.4 60.2 160.2 57.6 150.6 55.6 L 145 54.4 C 132.5 51.8 126 45.4 126 33.8 C 126 20.6 136.4 12.2 151.4 12.2 C 161.2 12.2 169.8 15.6 175.5 21.5 Z",
  "M 193 13 H 239 V 26 H 206.5 V 43.5 H 234 V 56.5 H 206.5 V 74 H 240 V 87 H 193 Z",
] as const;

export const FUSE_CAP = 100;
export const FUSE_PAD = 2;
export const FUSE_WORD_WIDTH = 240;
export const FUSE_WORD_X = 118;
export const FUSE_LOCKUP_WIDTH = 358;
export const FUSE_STACKED_WIDTH = 160;
export const FUSE_STACKED_HEIGHT = 148;
