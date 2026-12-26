/** Runs a parser on stored JSON and falls back to null instead of crashing on malformed data. */
export function safeParse<T>(fn: () => T | null): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}
