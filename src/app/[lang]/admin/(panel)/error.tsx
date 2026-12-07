"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { defaultLocale, isLocale } from "@/lib/i18n";

const DICTIONARIES = { en, id };

export default function AdminPanelError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const params = useParams<{ lang?: string }>();
  const lang = params?.lang && isLocale(params.lang) ? params.lang : defaultLocale;
  const dict = DICTIONARIES[lang].admin;

  useEffect(() => {
    console.error("[admin error]", error);
  }, [error]);

  return (
    <div className="max-w-lg space-y-3">
      <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10">
        <AlertTriangle className="size-5 text-destructive" aria-hidden="true" />
      </div>
      <h1 className="text-xl font-semibold">{dict.loadFailed}</h1>
      <p className="text-sm text-muted-foreground">{dict.loadFailedHint}</p>
      {error.digest && <p className="font-mono text-xs text-muted-foreground">ref: {error.digest}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={reset}>
          {dict.retry}
        </Button>
        <Button asChild variant="ghost">
          <Link href={`/${lang}/admin`} className="text-muted-foreground">
            {dict.overview}
          </Link>
        </Button>
      </div>
    </div>
  );
}
