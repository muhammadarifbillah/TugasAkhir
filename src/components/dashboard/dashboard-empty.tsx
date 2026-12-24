import "./dashboard.css";
import Image from "next/image";
import Link from "next/link";
import { PixelFrame } from "@/components/pixel/pixel-frame";
import { PixelIcon } from "@/components/pixel/pixel-icon";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n";
import { SITE_TEMPLATES } from "@/lib/site-templates";

const COLLAGE = (["company", "ecommerce", "lms"] as const).map((id) => SITE_TEMPLATES[id][0]);

export function DashboardEmpty({ dict, lang }: { dict: Dictionary; lang: string }) {
  return (
    <PixelFrame title={dict.app.name}>
      <div className="satin-plinth flex justify-center px-6 pb-8 pt-10">
        <div className="dashboard-collage" aria-hidden="true">
          {COLLAGE.map((t, i) => (
            <span
              key={t.slug}
              className={`relative block aspect-[16/10] overflow-hidden rounded-lg border shadow-[var(--fuse-shadow-soft,none)] border-[var(--border-subtle)] ${i === 1 ? "-translate-y-3" : ""}`}
            >
              <Image src={t.pages[0].thumb} alt="" fill sizes="12rem" draggable={false} className="object-cover object-top" />
            </span>
          ))}
        </div>
      </div>
      <div className="satin-foil-rule w-full" aria-hidden="true" />
      <div className="flex flex-col items-center gap-5 px-6 py-8 text-center">
        <div className="flex flex-col items-center space-y-1.5">
          <PixelIcon name="shield" size={32} className="mb-1 text-[var(--accent-mid)]" />
          <h2 className="font-wide text-xl text-foreground">{dict.dashboard.emptyTitle}</h2>
          <p className="max-w-prose text-sm text-muted-foreground">{dict.dashboard.emptyLede}</p>
        </div>
        <ol className="grid w-full max-w-2xl list-inside list-decimal gap-3 text-left text-sm text-muted-foreground sm:grid-cols-3">
          <li className="rounded-lg border border-[var(--border-subtle)] bg-secondary/75 px-3.5 py-3 text-foreground shadow-[var(--fuse-sheen,none)]">
            {dict.dashboard.onboardingStep1}
          </li>
          <li className="rounded-lg border border-[var(--border-subtle)] bg-secondary/75 px-3.5 py-3 text-foreground shadow-[var(--fuse-sheen,none)]">
            {dict.dashboard.onboardingStep2}
          </li>
          <li className="rounded-lg border border-[var(--border-subtle)] bg-secondary/75 px-3.5 py-3 text-foreground shadow-[var(--fuse-sheen,none)]">
            {dict.dashboard.onboardingStep3}
          </li>
        </ol>
        <Button asChild size="lg">
          <Link href={`/${lang}/projects/new`}>{dict.dashboard.newProject}</Link>
        </Button>
      </div>
    </PixelFrame>
  );
}
