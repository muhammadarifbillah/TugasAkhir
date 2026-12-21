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
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-2.5 px-6 py-5 sm:px-8"
      >
        {all.map((item) => (
          <li
            key={item}
            className="inline-flex items-center gap-2.5 whitespace-nowrap font-sans text-xs font-medium tracking-[0.02em] text-muted-foreground sm:text-sm"
          >
            <span className="size-1.5 shrink-0 rounded-full bg-muted-foreground/45" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
