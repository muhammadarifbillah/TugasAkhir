import type { Metadata } from "next";
import { CategoryIcon } from "@/components/site-art/category-icon";
import { getDictionary } from "@/lib/i18n";
import { SITE_CATEGORIES } from "@/lib/site-categories";
import { SITE_TEMPLATES } from "@/lib/site-templates";

interface CreditsPageProps {
  params: Promise<{ lang: string }>;
}

export async function generateMetadata({ params }: CreditsPageProps): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  return { title: `${dict.credits.title} · ${dict.app.name}` };
}

/** The 24 example templates of the gallery, all made by FUSE in Indonesian, grouped per category. */
export default async function CreditsPage({ params }: CreditsPageProps) {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  const descs = dict.templates as Record<string, { desc: string }>;

  return (
    <div className="mx-auto w-full max-w-6xl bg-background px-4 py-12 text-foreground">
      <div className="fuse-atelier-deck relative overflow-hidden rounded-[1.5rem] border border-border/25 p-6 sm:p-8">
        <div className="fuse-prism-beam absolute inset-0 opacity-40 dark:opacity-85" aria-hidden="true" />
        <div className="relative">
          <h1 className="display-type text-3xl text-foreground sm:text-4xl">{dict.credits.title}</h1>
          <p className="mt-4 max-w-prose text-muted-foreground">{dict.credits.intro}</p>
        </div>
        <div className="stage-ramp absolute inset-x-0 bottom-0 h-[2px]" aria-hidden="true" />
      </div>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {SITE_CATEGORIES.map((cat, index) => (
          <section
            key={cat.id}
            data-credit-group={cat.id}
            className="card-elevated rounded-2xl border border-border/25 bg-card p-6"
          >
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
              >
                <CategoryIcon id={cat.id} className="size-4" />
              </span>
              <span className="font-mono text-xs tabular-nums text-primary" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h2 className="text-lg font-semibold">{dict.categories.items[cat.id].name}</h2>
            </div>
            <div className="satin-foil-rule my-4 w-full" aria-hidden="true" />
            <ul className="space-y-2">
              {SITE_TEMPLATES[cat.id].map((t) => (
                <li
                  key={t.slug}
                  data-credit-item={t.slug}
                  className="rounded-xl border border-border/20 bg-muted/25 px-3.5 py-2.5"
                >
                  <p className="font-medium text-foreground">{t.name}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{descs[t.slug]?.desc}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
