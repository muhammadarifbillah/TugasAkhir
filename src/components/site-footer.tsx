"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FuseLockup, WORD_FUSE } from "@/components/brand/fuse-lockup";
import { primaryCta } from "@/components/landing/primary-cta";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { FOOTER_COPY } from "@/lib/footer-copy";
import { defaultLocale, isLocale } from "@/lib/i18n";
import { isLandingPath } from "@/lib/landing-route";
import { cn } from "@/lib/utils";

// The root layout only passes name and label, so the language comes from the path (same as not-found.tsx).
const DICT = FOOTER_COPY;

/**
 * Global footer (pattern study: Supabase / Linear / Resend): a brand and trust column, link columns
 * and a legal bar. The landing adds its section anchors and a cropped wordmark; app pages get the
 * compact version. Hidden inside the studio workspace, where the page is a full-height tool surface.
 */
export function SiteFooter({
  name,
  label,
  scanners = [],
  signedIn = false,
}: {
  name: string;
  label: string;
  /** Scanner names from the landing data; passed in so this client component does not bundle it. */
  scanners?: readonly string[];
  signedIn?: boolean;
}) {
  const pathname = usePathname();
  if (pathname?.includes("/studio/")) return null;
  const segment = pathname?.split("/")[1] ?? "";
  const lang = isLocale(segment) ? segment : defaultLocale;
  const landing = isLandingPath(pathname);
  const d = DICT[lang];

  const columns: { title: string; links: [string, string][] }[] = [
    ...(landing
      ? [
          {
            title: d.footer.explore,
            links: [
              [`/${lang}#masalah`, d.nav.anchorProblem],
              [`/${lang}#tahap`, d.nav.anchorStages],
              [`/${lang}#studio`, d.nav.anchorStudio],
              [`/${lang}#hasil`, d.nav.anchorResults],
              [`/${lang}#faq`, d.nav.anchorLimits],
            ] as [string, string][],
          },
        ]
      : []),
    { title: d.footer.stages, links: Object.values(d.stages).map((s) => [`/${lang}#tahap`, s.name]) },
    { title: d.footer.resources, links: [[`/${lang}/guide`, d.footer.guide], [`/${lang}/credits`, d.footer.credits]] },
    {
      title: d.footer.account,
      links: signedIn
        ? [[primaryCta(lang, true).href, d.nav.dashboard], [`/${lang}/settings`, d.nav.settings], [`/${lang}/profile`, d.nav.profile]]
        : [[`/${lang}/login`, d.auth.signInLink], [primaryCta(lang, false).href, d.auth.createAccount]],
    },
  ];

  return (
    <footer
      data-footer={landing ? "landing" : "app"}
      className={cn(
        "site-footer mt-auto overflow-hidden border-t text-sm",
        landing
          ? "landing-footer"
          : "border-[var(--border-subtle)] bg-card text-muted-foreground",
      )}
    >
      <div
        className={cn(
          "mx-auto",
          landing ? "max-w-6xl px-6 pt-16 sm:px-8" : "max-w-7xl px-4 pb-8 pt-12 sm:px-6",
        )}
      >
        <div
          className={cn(
            "grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:gap-x-8",
            landing
              ? "lg:grid-cols-[1.65fr_repeat(4,minmax(0,1fr))]"
              : "lg:grid-cols-[1.65fr_repeat(3,minmax(0,1fr))]",
          )}
        >
          <div className="footer-brand-card col-span-2 rounded-2xl border p-5 sm:col-span-3 sm:p-6 lg:col-span-1">
            <FuseLockup label={name} surface={landing ? "dark" : "auto"} className="h-6 w-auto text-foreground" />
            <p className="mt-3.5 max-w-sm text-[13px] leading-relaxed">
              {landing ? d.app.tagline : label}
            </p>
            <p className="footer-heading mt-5 text-[11px] font-semibold uppercase tracking-[0.14em]">
              {d.landing.stripLabel}
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {d.landing.stripItems.map((item) => (
                <li
                  key={item}
                  className="footer-badge rounded-md border px-2.5 py-1 text-[11.5px] font-medium"
                >
                  {item}
                </li>
              ))}
            </ul>
            {scanners.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="footer-heading font-semibold">{d.landing.gallery.specScanner}:</span>
                {scanners.map((scanner) => (
                  <span
                    key={scanner}
                    className="footer-scanner-chip rounded-md border px-2 py-0.5 font-mono text-[11px]"
                  >
                    {scanner}
                  </span>
                ))}
              </div>
            )}
          </div>
          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title} className="pt-1">
              <h2 className="footer-heading footer-rule border-b pb-2.5 text-[11px] font-semibold uppercase tracking-[0.14em]">
                {col.title}
              </h2>
              <ul className="mt-3 space-y-0.5">
                {col.links.map(([href, text]) => (
                  <li key={text}>
                    <Link
                      href={href}
                      className="footer-link inline-flex min-h-11 items-center py-1 leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8"
                    >
                      {text}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="footer-bottom-bar mt-10 flex flex-col gap-3 rounded-xl border px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {name}
            {landing && <span className="mt-1 block sm:ml-3 sm:mt-0 sm:inline">{d.app.frameworkNote}</span>}
          </p>
          <LocaleSwitcher currentLocale={lang} label={d.settings.language} />
        </div>
      </div>
      {landing && (
        // Decorative: the name is already announced by the lockup above. Cropped by the footer's bottom edge.
        <svg
          aria-hidden="true"
          data-footer-mark=""
          viewBox="0 10 240 46"
          className="landing-footer-mark mx-auto -mb-1 block w-full max-w-6xl px-6 sm:px-8"
        >
          {WORD_FUSE.map((p) => (
            <path key={p} d={p} />
          ))}
        </svg>
      )}
    </footer>
  );
}
