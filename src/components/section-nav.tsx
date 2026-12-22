"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { isLandingPath } from "@/lib/landing-route";
import { cn } from "@/lib/utils";

export const SECTION_IDS = ["masalah", "tahap", "studio", "hasil", "faq"] as const;
type SectionId = (typeof SECTION_IDS)[number];

/** The header is a server component in the root layout and cannot see the path; this picks its landing-only parts. */
export function OnLanding({ children, otherwise = null }: { children?: ReactNode; otherwise?: ReactNode }) {
  return isLandingPath(usePathname()) ? children : otherwise;
}

const LINK =
  "relative inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Landing nav: plain text links to the sections, then the guide (pattern study: Supabase / Linear).
 * On the landing it underlines the section being read.
 */
export function SectionNav({ lang, labels, guide }: { lang: string; labels: Record<SectionId, string>; guide: string }) {
  const pathname = usePathname();
  const onLanding = isLandingPath(pathname);
  const onGuide = pathname === `/${lang}/guide`;
  const [active, setActive] = useState<SectionId | null>(null);

  useEffect(() => {
    if (!onLanding) return;
    const visible = new Map<string, boolean>();
    // A thin band just above the viewport's middle: the section crossing it is the one being read.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.set(e.target.id, e.isIntersecting);
        setActive(SECTION_IDS.find((s) => visible.get(s)) ?? null);
      },
      { root: document.getElementById("main"), rootMargin: "-40% 0px -55% 0px" },
    );
    for (const s of SECTION_IDS) {
      const el = document.getElementById(s);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [onLanding]);

  return (
    <nav aria-label={guide} className="hidden items-center lg:flex">
      {SECTION_IDS.map((s) => {
        const current = onLanding && active === s;
        return (
          <Link
            key={s}
            href={`/${lang}#${s}`}
            aria-current={current ? "location" : undefined}
            className={cn(
              LINK,
              current
                ? "text-foreground after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {labels[s]}
          </Link>
        );
      })}
      <Link
        href={`/${lang}/guide`}
        aria-current={onGuide ? "page" : undefined}
        className={cn(
          LINK,
          onGuide
            ? "text-foreground after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        {guide}
      </Link>
    </nav>
  );
}
