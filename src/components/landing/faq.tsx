/** Classic Stripe/Linear-style hairline-divided editorial FAQ using native <details> semantics. */
export function Faq({ items, defaultOpen }: { items: { q: string; a: string }[]; defaultOpen?: number }) {
  return (
    <div className="divide-y divide-border/35 rounded-2xl border-2 border-border/55 bg-card px-5 shadow-[var(--fuse-shadow-soft)] sm:px-6">
      {items.map((item, i) => (
        <details key={item.q} open={i === defaultOpen} className="faq-item group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-6 py-5 text-left text-base font-medium text-foreground transition-colors hover:text-fuse-action focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 break-words">{item.q}</span>
            <span
              aria-hidden="true"
              className="relative flex size-5 shrink-0 items-center justify-center text-muted-foreground transition-colors group-open:text-fuse-action"
            >
              <span className="h-[1.5px] w-3 bg-current" />
              <span className="absolute h-3 w-[1.5px] bg-current transition-all duration-150 group-open:rotate-90 group-open:opacity-0" />
            </span>
          </summary>
          <p className="max-w-[65ch] pb-6 pr-8 text-base leading-[1.68] text-muted-foreground">
            {item.a}
          </p>
        </details>
      ))}
    </div>
  );
}
