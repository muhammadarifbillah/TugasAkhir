"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { defaultLocale, isLocale } from "@/lib/i18n";

const DICTIONARIES = { en, id };

/** Missing-record view that keeps the admin shell, instead of the public 404. */
export function AdminMissing() {
  const pathname = usePathname();
  const segment = pathname?.split("/")[1] ?? "";
  const lang = isLocale(segment) ? segment : defaultLocale;
  const dict = DICTIONARIES[lang];

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-20 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
        <FileQuestion className="size-6 text-muted-foreground" aria-hidden="true" />
      </div>
      <h1 className="text-xl font-semibold">{dict.errors.notFoundTitle}</h1>
      <p className="text-sm text-muted-foreground">{dict.errors.notFoundDescription}</p>
      <Button asChild>
        <Link href={`/${lang}/admin`}>{dict.admin.overview}</Link>
      </Button>
    </div>
  );
}
