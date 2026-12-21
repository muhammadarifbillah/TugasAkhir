import Link from "next/link";
import { Check, GitBranch, KeyRound, Lock } from "lucide-react";

const ROW_ICONS = [KeyRound, Lock, GitBranch] as const;

/** One closing card: solid architectural statement, primary/secondary actions, and a full-bleed ledger split. */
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
    <section id="mulai" className="syn-band-light syn-band-light-wash scroll-mt-0 border-t border-border/30 bg-background py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-6 sm:px-8">
        <div className="syn-band-dark audit-cta audit-frame grid overflow-hidden rounded-3xl text-foreground lg:grid-cols-12">
          <div className="px-7 py-10 sm:px-11 sm:py-12 lg:col-span-7 lg:px-14 lg:py-14">
            <h2 className="max-w-[20ch] font-sans text-[clamp(1.85rem,3.1vw,2.65rem)] font-semibold leading-[1.12] tracking-[-0.03em] text-foreground">
              <span className="mb-3 block text-sm font-medium tracking-normal text-muted-foreground sm:text-base">
                {problem}
              </span>
              {title}
            </h2>
            <p className="mt-4 max-w-[44ch] text-base leading-relaxed text-muted-foreground">{lede}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href={cta.href}
                className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-fuse-action px-6 py-3 text-sm font-semibold text-fuse-action-fg shadow-[inset_0_1px_0_rgb(244_247_252/0.3)] transition-colors hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto"
              >
                {cta.label}
              </Link>
              <Link
                href="#tahap"
                className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-border/50 bg-transparent px-5 py-3 text-sm font-medium text-foreground transition-colors hover:border-border hover:bg-card/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto"
              >
                {secondaryLabel}
              </Link>
            </div>
          </div>

          {highlights.length > 0 && (
            <ul className="flex flex-col divide-y divide-border/25 border-t border-border/25 bg-card/45 lg:col-span-5 lg:border-l lg:border-t-0">
              {highlights.map((h, i) => {
                const Icon = ROW_ICONS[i] ?? Check;
                return (
                  <li
                    key={h}
                    className="flex flex-1 items-center gap-4 px-7 py-5 text-[15px] font-medium leading-snug text-foreground transition-colors hover:bg-card/70 sm:px-11 lg:px-10"
                  >
                    <Icon className="size-[18px] shrink-0 text-primary" aria-hidden="true" />
                    <span>{h}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
