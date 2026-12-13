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
      <div className="fuse-framed-shell">
        <div className="fuse-framed-inner">
          <div className="p-6 sm:p-8">
            <h1 className="display-type text-3xl text-foreground sm:text-4xl">{dict.credits.title}</h1>
            <p className="mt-4 max-w-prose text-muted-foreground">{dict.credits.intro}</p>
          </div>
        </div>
      </div>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {SITE_CATEGORIES.map((cat, index) => (
          <section
            key={cat.id}
            data-credit-group={cat.id}
            className="card-elevated overflow-hidden rounded-[14px] border border-fuse-steel/36 bg-card dark:border-fuse-gold/70 dark:bg-[linear-gradient(165deg,var(--fuse-harbor)_0%,var(--fuse-deep)_58%,var(--fuse-ink)_100%)]"
          >
            <div className="flex items-center gap-3 border-b-2 border-fuse-gold bg-fuse-steel px-5 py-3.5 text-fuse-porcelain dark:bg-[linear-gradient(90deg,var(--fuse-steel)_0%,var(--fuse-harbor)_100%)]">
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-fuse-gold/50 bg-fuse-deep text-fuse-gold"
              >
                <CategoryIcon id={cat.id} className="size-4" />
              </span>
              <span className="font-mono text-xs font-semibold tabular-nums text-fuse-gold-glow" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h2 className="text-lg font-semibold">{dict.categories.items[cat.id].name}</h2>
            </div>
            <ul className="space-y-2 p-5">
              {SITE_TEMPLATES[cat.id].map((t) => (
                <li
                  key={t.slug}
                  data-credit-item={t.slug}
                  className="rounded-[10px] border border-fuse-steel/22 bg-fuse-porcelain/85 px-3.5 py-2.5 dark:border-fuse-gold/26 dark:bg-fuse-ink/65"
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
