"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FuseLockup } from "@/components/brand/fuse-lockup";
import { Button } from "@/components/ui/button";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { defaultLocale, isLocale } from "@/lib/i18n";

const DICTIONARIES = { en, id };

export default function LangNotFound() {
  const pathname = usePathname();
  const segment = pathname?.split("/")[1] ?? "";
  const lang = isLocale(segment) ? segment : defaultLocale;
  const dict = DICTIONARIES[lang];

  return (
    <div className="mx-auto flex max-w-xl items-center px-4 py-16 sm:py-24">
      <div className="fuse-framed-shell w-full">
        <div className="fuse-framed-inner flex flex-col items-center gap-4 p-8 text-center sm:p-10">
          <FuseLockup label={dict.app.name} variant="stacked" className="mx-auto h-16 w-auto text-foreground" />
          <p className="font-wide mt-2 text-6xl tabular-nums text-primary sm:text-7xl" aria-hidden="true">
            404
          </p>
          <h1 className="display-type text-2xl text-foreground sm:text-3xl">{dict.errors.notFoundTitle}</h1>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{dict.errors.notFoundDescription}</p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
            <Button asChild size="lg">
              <Link href={`/${lang}`}>{dict.errors.backHome}</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href={`/${lang}/dashboard`}>{dict.errors.backToDashboard}</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
