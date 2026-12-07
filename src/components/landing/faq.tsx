import { ChevronDown } from "lucide-react";

/** Native <details> disclosures with active Breguet Sapphire index bar on hairlines. */
export function Faq({ items, defaultOpen }: { items: { q: string; a: string }[]; defaultOpen?: number }) {
  return (
    <div className="divide-y divide-[#3B507D]/20 overflow-hidden rounded-[1.5rem] border border-[#3B507D]/26 [background:var(--fuse-card-bg)] shadow-[var(--fuse-shadow-soft)] dark:divide-[#67779B]/20 dark:border-[#67779B]/24">
      {items.map((item, i) => (
        <details
          key={item.q}
          open={i === defaultOpen}
          className="faq-item group transition-colors open:bg-[#FCF9F5] open:shadow-[inset_4px_0_0_#112250] dark:open:bg-[#1C3163]/75 dark:open:shadow-[inset_4px_0_0_#E0C58E]"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-3.5 text-left">
              <span
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-[#3B507D]/28 bg-[#F5F0EA] font-mono text-[11px] tabular-nums text-[#112250] transition-colors group-open:border-transparent group-open:bg-[#112250] group-open:text-[#E0C58E] dark:border-[#67779B]/30 dark:bg-[#0A1533] dark:text-[#E0C58E] dark:group-open:bg-[#E0C58E] dark:group-open:text-[#0A1533]"
                aria-hidden="true"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <span>{item.q}</span>
            </span>
            <ChevronDown
              className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180 group-open:text-[var(--fuse-accent-text)]"
              aria-hidden="true"
            />
          </summary>
          <p className="pb-5 pl-[4.25rem] pr-6 leading-relaxed text-muted-foreground">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
