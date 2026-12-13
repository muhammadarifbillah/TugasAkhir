"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FuseLockup } from "@/components/brand/fuse-lockup";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { defaultLocale, isLocale } from "@/lib/i18n";

// The root layout only passes name and label, so the language comes from the path (same as not-found.tsx).
const FOOTER = { en: en.footer, id: id.footer };

/**
 * Global footer. Hidden inside the studio workspace, where vertical space is
 * precious and the page is already a full-height tool surface.
 */
export function SiteFooter({ name, label }: { name: string; label: string }) {
  const pathname = usePathname();
  if (pathname?.includes("/studio/")) return null;
  const segment = pathname?.split("/")[1] ?? "";
  const lang = isLocale(segment) ? segment : defaultLocale;
  return (
    <footer className="mt-auto border-t-2 border-[#E0C58E] bg-[#112250] text-xs text-[#B9C3D8]">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-7 sm:flex-row">
        <div className="flex flex-col items-center gap-1.5 text-center sm:items-start sm:text-left">
          <FuseLockup label={name} className="h-5 w-auto text-[#F5F0EA]" />
          <p className="max-w-xl leading-relaxed text-[#B9C3D8]">{label}</p>
        </div>
        <nav aria-label={name} className="flex flex-wrap items-center justify-center gap-2">
          <Link
            href={`/${lang}/guide`}
            className="inline-flex min-h-11 items-center rounded-full border border-[#E0C58E]/60 bg-[#1C3163] px-4 font-medium text-[#F5F0EA] transition-colors hover:border-[#F0DCAD] hover:bg-[#E0C58E] hover:text-[#0A1533] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0C58E]"
          >
            {FOOTER[lang].guide}
          </Link>
          <Link
            href={`/${lang}/credits`}
            className="inline-flex min-h-11 items-center rounded-full border border-[#E0C58E]/60 bg-[#1C3163] px-4 font-medium text-[#F5F0EA] transition-colors hover:border-[#F0DCAD] hover:bg-[#E0C58E] hover:text-[#0A1533] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0C58E]"
          >
            {FOOTER[lang].credits}
          </Link>
        </nav>
      </div>
      <svg aria-hidden="true" viewBox="0 0 1200 22" preserveAspectRatio="none" className="block h-4 w-full">
        <path
          d="M0 22V14L65 9L138 16L215 7L292 15L378 8L462 16L548 6L635 15L722 8L805 16L892 7L975 15L1058 9L1136 16L1200 11V22Z"
          fill="#0A1533"
        />
        <path
          d="M0 14L65 9L138 16L215 7L292 15L378 8L462 16L548 6L635 15L722 8L805 16L892 7L975 15L1058 9L1136 16L1200 11"
          fill="none"
          stroke="#E0C58E"
          strokeOpacity="0.72"
          strokeWidth="1"
        />
      </svg>
    </footer>
  );
}
