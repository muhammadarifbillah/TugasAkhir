/**
 * A still band naming the standards and scanners. Screen readers get one sentence
 * (label + standards); the visual list repeats it with the scanners and is hidden from them.
 */
export function StandardsStrip({
  label,
  items,
  tools = [],
}: {
  label: string;
  items: readonly string[];
  tools?: readonly string[];
}) {
  const all = [...new Set([...items, ...tools])];
  return (
    <div className="audit-strip">
      <p className="sr-only">
        {label} {items.join(", ")}.
      </p>
      <ul
        aria-hidden="true"
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-6 gap-y-2.5 px-6 py-4 sm:px-8"
      >
        {all.map((item) => (
          <li
            key={item}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-border/55 bg-card px-3 py-1 font-sans text-xs font-semibold tracking-[0.01em] text-foreground shadow-[var(--fuse-shadow-soft)] sm:text-sm"
          >
            <span className="size-2 shrink-0 rotate-45 rounded-[2px] bg-primary" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
