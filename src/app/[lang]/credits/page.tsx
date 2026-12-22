import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { PageTransition } from "@/components/page-transition";
import { CategoryIcon } from "@/components/site-art/category-icon";
import { fmt } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";
import { PHOTO_CATEGORIES, pageName, templatesFor } from "@/lib/site-templates";

interface CreditsPageProps {
  params: Promise<{ lang: string }>;
}

export async function generateMetadata({ params }: CreditsPageProps): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  return { title: `${dict.credits.title} · ${dict.app.name}` };
}

/** The 24 example templates, all made by FUSE in Indonesian, grouped per category: thumbnail first, pages on demand. */
export default async function CreditsPage({ params }: CreditsPageProps) {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  const descs = dict.templates as Record<string, { desc: string }>;

  return (
    <PageTransition>
      <div className="mx-auto w-full max-w-6xl bg-background px-4 py-12 text-foreground">
        <div className="fuse-hero-banner p-6 sm:p-8">
          <h1 className="display-type text-3xl text-fuse-snow sm:text-4xl">{dict.credits.title}</h1>
          <p className="mt-4 max-w-prose text-fuse-mist">{dict.credits.intro}</p>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {PHOTO_CATEGORIES.map((cat, index) => (
            <section
              key={cat.id}
              data-credit-group={cat.id}
              className="card-elevated overflow-hidden rounded-2xl border border-border/35 bg-card"
            >
              <div className="fuse-card-header flex items-center gap-3 px-5 py-3.5">
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/35 bg-primary/12 text-primary"
                >
                  <CategoryIcon id={cat.id} className="size-4" />
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-[var(--accent-ink)]" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h2 className="text-lg font-semibold">{dict.categories.items[cat.id].name}</h2>
              </div>
              <ul className="space-y-3 p-5">
                {templatesFor(cat.id).map((t) => (
                  <li
                    key={t.slug}
                    data-credit-item={t.slug}
                    className="rounded-[10px] border border-border/30 bg-[var(--surface-inset)] p-3.5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                      <Image
                        src={t.pages[0].thumb}
                        alt={fmt(dict.credits.thumbAlt, { name: t.name, page: pageName(dict, cat.id, t.pages[0].id) })}
                        width={400}
                        height={250}
                        sizes="(min-width: 640px) 11rem, calc(100vw - 4rem)"
                        className="h-auto w-full shrink-0 rounded-lg border border-border/30 sm:w-44"
                      />
                      <div className="min-w-0">
                        <p className="font-medium text-foreground">{t.name}</p>
                        <p className="mt-0.5 text-sm text-muted-foreground">{descs[t.slug]?.desc}</p>
                      </div>
                    </div>
                    {/* Native disclosure, no client JS. With JavaScript on, browsers defer the lazy images inside until it opens;
                        with JavaScript off they load them eagerly. */}
                    <details className="group mt-2">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-md text-sm font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                        <ChevronRight
                          aria-hidden="true"
                          className="size-4 shrink-0 transition-transform duration-150 group-open:rotate-90 motion-reduce:transition-none"
                        />
                        {fmt(dict.credits.showPages, { name: t.name, count: t.pages.length })}
                      </summary>
                      <div className="mt-2 grid gap-3 sm:grid-cols-2">
                        {t.pages.map((p) => {
                          const page = pageName(dict, cat.id, p.id);
                          return (
                            <figure key={p.id}>
                              <a
                                href={p.src}
                                className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <Image
                                  src={p.src}
                                  alt={fmt(dict.credits.pageAlt, { name: t.name, page })}
                                  width={1200}
                                  height={750}
                                  sizes="(min-width: 768px) 16rem, (min-width: 640px) 45vw, calc(100vw - 4rem)"
                                  className="h-auto w-full rounded-lg border border-border/30"
                                />
                              </a>
                              <figcaption className="mt-1 text-xs text-muted-foreground">{page}</figcaption>
                            </figure>
                          );
                        })}
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </PageTransition>
  );
}
