import type { KeyFact } from "../landing-data";

export function KeyFacts({ title, lede, facts }: { title: string; lede?: string; facts: readonly KeyFact[] }) {
  return (
    <section aria-labelledby="fakta-kunci" className="syn-facts-bridge py-12 md:py-16">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-6 sm:px-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h2
            id="fakta-kunci"
            className="font-sans text-[clamp(1.75rem,3vw,2.45rem)] font-semibold leading-tight tracking-[-0.03em] text-foreground"
          >
            {title}
          </h2>
          {lede && (
            <p className="mt-3 max-w-[34ch] text-base leading-relaxed text-muted-foreground sm:text-sm">
              {lede}
            </p>
          )}
        </div>
        <ul className="grid grid-cols-2 gap-6 border-y border-border/30 py-6 sm:grid-cols-4 sm:gap-0 sm:divide-x sm:divide-border/25 sm:py-0 lg:col-span-8">
          {facts.map((f) => (
            <li
              key={f.label}
              className="flex flex-col justify-between sm:px-5 sm:py-5 sm:first:pl-0 sm:last:pr-0"
            >
              <p className="font-sans text-[clamp(2rem,3.4vw,2.75rem)] font-semibold leading-none tracking-[-0.03em] tabular-nums text-foreground">
                {f.value}
              </p>
              <p className="mt-2 text-xs leading-snug text-muted-foreground sm:text-sm">{f.label}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
