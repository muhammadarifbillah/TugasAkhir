import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

/** One closing card: the question, the title, one primary action, one anchor and three plain facts. */
export function ClosingSection({
  problem,
  title,
  lede,
  highlights = [],
  cta,
  secondaryLabel,
}: {
  problem: string;
  title: string;
  lede: string;
  highlights?: readonly string[];
  cta: { href: string; label: string };
  secondaryLabel: string;
}) {
  return (
    <section id="mulai" className="scroll-mt-0 border-t border-border/30 bg-background py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6 sm:px-8">
        <div className="audit-cta audit-frame grid items-center gap-10 overflow-hidden rounded-3xl px-6 py-12 text-foreground sm:px-10 lg:grid-cols-12 lg:px-14 lg:py-16">
          <div className="lg:col-span-7">
            <h2 className="max-w-[22ch] font-sans text-[clamp(1.9rem,3.6vw,3rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-foreground">
              <span className="block text-muted-foreground">{problem}</span>
              {title}
            </h2>
            <p className="mt-5 max-w-[50ch] text-base leading-relaxed text-muted-foreground sm:text-lg">{lede}</p>
            <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
              <Link
                href={cta.href}
                className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-fuse-action px-7 py-2.5 text-sm font-semibold text-fuse-action-fg transition-colors hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto"
              >
                {cta.label}
              </Link>
              <Link
                href="#tahap"
                className="inline-flex min-h-11 items-center justify-center text-sm font-medium text-foreground underline decoration-primary/70 underline-offset-4 transition-colors hover:decoration-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {secondaryLabel}
              </Link>
            </div>
          </div>

          {highlights.length > 0 && (
            <ul className="space-y-3 lg:col-span-5">
              {highlights.map((h) => (
                <li key={h} className="flex items-start gap-3 rounded-2xl border border-border/35 bg-card/70 px-5 py-4 text-base text-foreground">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
