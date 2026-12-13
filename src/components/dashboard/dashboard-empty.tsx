import "./dashboard.css";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n";
import { SITE_TEMPLATES } from "@/lib/site-templates";

const COLLAGE = (["company", "ecommerce", "lms"] as const).map((id) => SITE_TEMPLATES[id][0]);

export function DashboardEmpty({ dict, lang }: { dict: Dictionary; lang: string }) {
  return (
    <div className="fuse-framed-shell">
      <div className="fuse-framed-inner">
        <div className="satin-plinth flex justify-center px-6 pb-8 pt-10">
          <div className="dashboard-collage" aria-hidden="true">
            {COLLAGE.map((t, i) => (
              <span
                key={t.slug}
                className={`relative block aspect-[16/10] overflow-hidden rounded-lg border border-[#3B507D]/32 shadow-[var(--fuse-shadow-soft,none)] dark:border-[#E0C58E]/28 ${i === 1 ? "-translate-y-3" : ""}`}
              >
                <Image src={t.pages[0].thumb} alt="" fill sizes="12rem" draggable={false} className="object-cover object-top" />
              </span>
            ))}
          </div>
        </div>
        <div className="satin-foil-rule w-full" aria-hidden="true" />
        <div className="flex flex-col items-center gap-5 px-6 py-8 text-center">
          <div className="space-y-1.5">
            <h2 className="font-wide text-xl text-foreground">{dict.dashboard.emptyTitle}</h2>
            <p className="max-w-prose text-sm text-muted-foreground">{dict.dashboard.emptyLede}</p>
          </div>
          <ol className="grid w-full max-w-2xl list-decimal gap-3 pl-5 text-left text-sm text-muted-foreground sm:grid-cols-3">
            <li className="rounded-lg border border-[#3B507D]/36 bg-[#F5F0EA] px-3.5 py-3 text-[#112250] dark:border-[#E0C58E] dark:bg-[#F5F0EA] dark:text-[#112250]">
              {dict.dashboard.onboardingStep1}
            </li>
            <li className="rounded-lg border border-[#3B507D]/36 bg-[#F5F0EA] px-3.5 py-3 text-[#112250] dark:border-[#E0C58E] dark:bg-[#F5F0EA] dark:text-[#112250]">
              {dict.dashboard.onboardingStep2}
            </li>
            <li className="rounded-lg border border-[#3B507D]/36 bg-[#F5F0EA] px-3.5 py-3 text-[#112250] dark:border-[#E0C58E] dark:bg-[#F5F0EA] dark:text-[#112250]">
              {dict.dashboard.onboardingStep3}
            </li>
          </ol>
          <Button asChild size="lg">
            <Link href={`/${lang}/projects/new`}>{dict.dashboard.newProject}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
