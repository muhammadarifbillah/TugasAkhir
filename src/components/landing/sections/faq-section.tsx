import Link from "next/link";
import { Faq } from "../faq";
import { SectionTitle } from "../landing-section";

/** Fills copy placeholders from live constants so provider/scanner lists cannot drift. */
function fill(template: string, providers: readonly string[], scanners: readonly string[]) {
  return template.replace("{providers}", providers.join(", ")).replace("{scanners}", scanners.join(", "));
}

export interface FaqScopeItem {
  label: string;
  value: string;
}

export function FaqSection({
  heading,
  lede,
  scope = [],
  help,
  items,
  providers,
  scanners,
}: {
  heading: string;
  lede?: string;
  scope?: readonly FaqScopeItem[];
  help?: { title: string; body: string; label: string; href: string };
  items: readonly { q: string; a: string }[];
  providers: readonly string[];
  scanners: readonly string[];
}) {
  const filled = items.map((item) => ({ q: item.q, a: fill(item.a, providers, scanners) }));
  return (
    <section id="faq" className="syn-band-light scroll-mt-0 border-t border-border/30 bg-background py-16 md:py-24">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 sm:px-8 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-4 lg:sticky lg:top-28 lg:self-start">
          <SectionTitle>{heading}</SectionTitle>
          {lede && (
            <p className="mt-4 max-w-[38ch] text-base leading-relaxed text-muted-foreground">
              {lede}
            </p>
          )}
          {scope.length > 0 && (
            <dl className="mt-6 divide-y divide-border/35 rounded-2xl border-2 border-border/50 bg-card px-4 shadow-[var(--fuse-shadow-soft)]">
              {scope.map((s) => (
                <div key={s.label} className="py-3">
                  <dt className="text-xs font-medium text-muted-foreground">{s.label}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-foreground">{s.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {help && (
            <div className="mt-5 rounded-2xl border-2 border-border/50 bg-card p-5 shadow-[var(--fuse-shadow-soft)]">
              <p className="text-base font-semibold text-foreground">{help.title}</p>
              <p className="mt-1.5 text-base leading-relaxed text-muted-foreground sm:text-sm">{help.body}</p>
              <Link
                href={help.href}
                className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-primary underline decoration-primary/50 underline-offset-4 transition-colors hover:decoration-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {help.label}
              </Link>
            </div>
          )}
        </div>
        <div className="lg:col-span-8">
          <Faq items={filled} defaultOpen={0} />
        </div>
      </div>
    </section>
  );
}
