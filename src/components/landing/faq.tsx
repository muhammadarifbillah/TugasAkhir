import { ChevronDown } from "lucide-react";

/** Native <details> disclosures inside a Double-Rule Heritage Architectural Frame. */
export function Faq({ items, defaultOpen }: { items: { q: string; a: string }[]; defaultOpen?: number }) {
  return (
    <div className="fuse-framed-shell fuse-framed-lifted">
      <div className="fuse-framed-inner divide-y divide-[#3B507D]/20 dark:divide-[#E0C58E]/22 dark:bg-[#112250] dark:bg-[linear-gradient(180deg,#0A1533_0%,#112250_100%)] dark:text-[#FCF9F5]">
        {items.map((item, i) => (
          <details
            key={item.q}
            open={i === defaultOpen}
            className="faq-item group transition-colors open:bg-[#E0C58E]/20 dark:open:bg-[#1C3163]/90"
          >
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-3.5 text-left">
                <span
                  className="inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-[#7A5A22]/35 bg-[#EAE2D7]/80 font-mono text-[11px] font-semibold tabular-nums text-[#112250] transition-colors group-open:border-[#E0C58E] group-open:bg-[#112250] group-open:text-[#E0C58E] dark:border-[#E0C58E]/45 dark:bg-[#0A1533] dark:text-[#E0C58E] dark:group-open:border-[#F0DCAD] dark:group-open:bg-[#E0C58E] dark:group-open:text-[#0A1533]"
                  aria-hidden="true"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span>{item.q}</span>
              </span>
              <ChevronDown
                className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180 group-open:text-[var(--fuse-accent-text)] dark:text-[#B9C3D8] dark:group-open:text-[#F0DCAD]"
                aria-hidden="true"
              />
            </summary>
            <p className="pb-5 pl-[4.25rem] pr-6 leading-relaxed text-muted-foreground dark:text-[#F5F0EA]">{item.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
