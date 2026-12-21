import type { ReactNode } from "react";
import type { ComparisonRow } from "../landing-data";
import { SectionTitle } from "../landing-section";


export interface SandboxLeadCopy {
  title: string;
  subtitle: string;
}

export function ProblemSection({
  title,
  lede,
  stat,
  source,
  sourceUrl,
  newTab,
  comparison,
  sandboxLead,
  children,
}: {
  title: string;
  lede?: string;
  stat: string;
  source: string;
  sourceUrl: string;
  newTab: string;
  comparison: { caption: string; columns: readonly [string, string, string]; rows: readonly ComparisonRow[] };
  sandboxLead?: SandboxLeadCopy;
  children?: ReactNode;
}) {
  const pctMatch = stat.match(/\b(\d+)%/);
  const pctNum = pctMatch ? Math.min(100, Math.max(0, Number(pctMatch[1]))) : 45;
  const statParts = stat.split(/(\b\d+%)/);

  return (
    <section id="masalah" className="landing-grid scroll-mt-0 border-t border-border/30 bg-background py-20 md:py-24">
      <div className="mx-auto max-w-6xl px-6 sm:px-8">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <SectionTitle>{title}</SectionTitle>
          </div>
          {lede && (
            <div className="lg:col-span-5">
              <p className="border-l-2 border-border/60 pl-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
                {lede}
              </p>
            </div>
          )}
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-12 lg:items-stretch">
          <div className="syn-band-dark audit-board-surface landing-bento-card flex flex-col justify-between rounded-2xl border border-border/50 p-6 shadow-[var(--fuse-sheen,none)] sm:p-7 lg:col-span-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Veracode GenAI 2025</p>
              {/* The sentence below states the same figure in text, so the waffle itself stays decorative. */}
              <div className="mt-4 w-full max-w-[16rem] rounded-xl border border-border/45 bg-fuse-ink/80 p-3 shadow-[var(--fuse-sheen,none)]">
                <div aria-hidden="true" data-chart="waffle" className="grid w-full grid-cols-10 gap-1">
                  {Array.from({ length: 100 }, (_, idx) => (
                    <span
                      key={idx}
                      data-cell={idx < pctNum ? "on" : "off"}
                      className={`aspect-square rounded-[3px] ${idx < pctNum ? "bg-primary shadow-[0_0_8px_rgb(42_198_106/0.4)]" : "bg-foreground/12 ring-1 ring-inset ring-border/20"}`}
                    />
                  ))}
                </div>
              </div>
            </div>
            <figure className="mt-8">
              <blockquote className="text-xl font-medium leading-snug text-foreground sm:text-2xl">
                {statParts.map((part, idx) =>
                  /^\d+%$/.test(part) ? (
                    <strong key={idx} className="font-bold text-foreground tabular-nums">
                      {part}
                    </strong>
                  ) : (
                    part
                  ),
                )}
              </blockquote>
              <figcaption className="mt-4 text-xs text-foreground/85">
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-foreground/45 underline-offset-4 transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {source}
                  <span className="sr-only"> {newTab}</span>
                </a>
              </figcaption>
            </figure>
          </div>

          {/* Phones stack each row; the small column labels stand in for the hidden header row. */}
          <div className="syn-surface-dark overflow-hidden rounded-2xl border border-border/35 lg:col-span-7">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">{comparison.caption}</caption>
              <thead className="hidden md:table-header-group">
                <tr className="border-b border-border/30 text-sm">
                  <th scope="col" className="px-5 py-4 font-medium text-muted-foreground">{comparison.columns[0]}</th>
                  <th scope="col" data-col="without" className="px-5 py-4 font-medium text-muted-foreground">{comparison.columns[1]}</th>
                  <th scope="col" data-col="fuse" className="border-t-2 border-primary bg-primary/10 px-5 py-4 font-semibold text-primary">{comparison.columns[2]}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/25">
                {comparison.rows.map((r) => (
                  <tr key={r.aspect} className="grid gap-2 px-5 py-4 transition-colors hover:bg-primary/5 md:table-row md:px-0 md:py-0">
                    <th scope="row" className="text-base font-semibold text-foreground md:px-5 md:py-4 md:align-top md:text-sm">
                      {r.aspect}
                    </th>
                    <td data-col="without" className="text-base leading-relaxed text-muted-foreground md:px-5 md:py-4 md:align-top md:text-sm">
                      <span className="block text-xs font-medium md:hidden">{comparison.columns[1]}</span>
                      {r.without}
                    </td>
                    <td data-col="fuse" className="text-base leading-relaxed text-foreground md:bg-primary/[0.06] md:px-5 md:py-4 md:align-top md:text-sm">
                      <span className="block text-xs font-medium text-primary md:hidden">{comparison.columns[2]}</span>
                      {r.with}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-8">
          {sandboxLead && (
            <div className="mb-3 flex flex-col gap-1 px-1 sm:flex-row sm:items-baseline sm:justify-between">
              <p className="text-sm font-semibold text-foreground">{sandboxLead.title}</p>
              <p className="text-base text-muted-foreground sm:text-sm">{sandboxLead.subtitle}</p>
            </div>
          )}
          {children}
        </div>
      </div>
    </section>
  );
}
