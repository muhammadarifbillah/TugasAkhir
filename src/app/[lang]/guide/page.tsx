import type { Metadata } from "next";
import Link from "next/link";
import { PageTransition } from "@/components/page-transition";
import { getDictionary, type Locale } from "@/lib/i18n";
import { GUIDE, type GuideBlock } from "@/lib/guide";

interface GuidePageProps {
  params: Promise<{ lang: string }>;
}

export async function generateMetadata({ params }: GuidePageProps): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  return {
    title: `${dict.guide.title} · ${dict.app.name}`,
    description: dict.guide.intro,
  };
}

function GuideBlockView({ block }: { block: GuideBlock }) {
  switch (block.kind) {
    case "p":
      return <p className="mt-3 text-sm leading-relaxed text-foreground/85">{block.text}</p>;
    case "code":
      return (
        <pre className="satin-plinth mt-3 overflow-x-auto rounded-xl border border-border/25 p-3.5 text-xs">
          <code>{block.text}</code>
        </pre>
      );
    case "steps":
      return (
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-foreground/85">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      );
    case "table":
      return (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/25 text-left">
                {block.head.map((cell) => (
                  <th key={cell} className="py-2 pr-4 font-medium">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row.join("|")} className="border-b border-border/20 last:border-0 odd:bg-muted/20">
                  {row.map((cell, index) => (
                    <td key={index} className="py-2 pr-4 align-top text-muted-foreground">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "note":
      return (
        <p className="mt-3 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed text-foreground/90 border-[var(--border-strong)] bg-[var(--surface-inset)]">
          {block.text}
        </p>
      );
  }
}

export default async function GuidePage(props: GuidePageProps) {
  const { lang } = await props.params;
  const dict = await getDictionary(lang as Locale);
  const locale = lang === "id" ? "id" : "en";
  const sections = GUIDE[locale];
  const displayTitle = (title: string) => title.replace(/^(?:Langkah|Step)\s+\d+:\s*/i, "");

  return (
    <PageTransition>
      <div className="mx-auto w-full max-w-6xl px-4 py-12">
        <div className="fuse-hero-banner p-6 sm:p-8">
          <h1 className="display-type text-3xl text-fuse-snow sm:text-4xl">{dict.guide.title}</h1>
          <p className="mt-3 max-w-prose text-fuse-mist">{dict.guide.intro}</p>
          <p className="mt-2 text-xs text-fuse-mist/85">{dict.guide.note}</p>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:items-start">
          <nav aria-label={dict.guide.title} className="hidden lg:sticky lg:top-20 lg:block">
            <ol className="space-y-1.5 border-s ps-3.5 text-xs border-border/35">
              {sections.map((section, index) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="flex items-baseline gap-2.5 rounded-lg px-2 py-1.5 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                  >
                    <span className="font-mono tabular-nums text-primary">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="line-clamp-2">{displayTitle(section.title)}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="min-w-0 space-y-6">
            {sections.map((section, index) => (
              <section
                key={section.id}
                id={section.id}
                className="card-elevated scroll-mt-20 overflow-hidden rounded-[14px] border border-border/35 bg-card"
              >
                <div className="fuse-card-header flex items-baseline gap-3 px-6 py-3.5">
                  <span className="font-mono text-xs tabular-nums text-[var(--accent-ink)]" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h2 className="text-xl font-semibold">{displayTitle(section.title)}</h2>
                </div>
                <div className="p-6 pt-3">
                  {section.blocks.map((block, blockIndex) => (
                    <GuideBlockView key={blockIndex} block={block} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>

        <p className="mt-10">
          <Link
            href={`/${lang}`}
            className="inline-flex min-h-11 items-center rounded-full border bg-card px-5 text-sm font-medium transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring border-[var(--border-strong)] hover:border-[var(--accent-mid)]"
          >
            {dict.guide.home}
          </Link>
        </p>
      </div>
    </PageTransition>
  );
}
