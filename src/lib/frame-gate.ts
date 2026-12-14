/**
 * Time-based render gate: decorative 3D scenes do not need 60 fps, and every
 * skipped frame returns the main thread to scrolling.
 */
export function createFrameGate(fps: number) {
  const interval = 1000 / fps;
  let last = Number.NEGATIVE_INFINITY;
  return (now: number): boolean => {
    if (now - last < interval) return false;
    last = now;
    return true;
  };
}
