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
const WORKSPACE_SEGMENTS = new Set(["dashboard", "settings", "profile", "projects"]);

/**
 * Global footer:
 * - Studio workspace (`/studio/...`): hidden (`null`) for full-height tool surface.
 * - Authenticated app pages (`/dashboard`, `/settings`, `/profile`, `/projects`): slim single-row utility footer.
 * - Landing & public documentation (`/en`, `/id`, `/guide`, `/credits`): modern borderless editorial multi-column footer.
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
  const parts = pathname?.split("/") ?? [];
  const segment = parts[1] ?? "";
  const secondSegment = parts[2] ?? "";
  const lang = isLocale(segment) ? segment : defaultLocale;
  const landing = isLandingPath(pathname);
  const workspace = !landing && WORKSPACE_SEGMENTS.has(secondSegment);
  const d = DICT[lang];

  const accountLinks: [string, string][] = signedIn
    ? [
        [primaryCta(lang, true).href, d.nav.dashboard],
        [`/${lang}/settings`, d.nav.settings],
        [`/${lang}/profile`, d.nav.profile],
      ]
    : [
        [`/${lang}/login`, d.auth.signInLink],
        [primaryCta(lang, false).href, d.auth.createAccount],
      ];

  if (workspace) {
    const utilityLinks: [string, string][] = [
      [`/${lang}/guide`, d.footer.guide],
      [`/${lang}/credits`, d.footer.credits],
      ...accountLinks,
    ];
    return (
      <footer
        data-footer="workspace"
        className="site-footer workspace-footer mt-auto border-t border-[var(--border-subtle)] text-xs text-muted-foreground"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-2.5">
            <FuseLockup label={name} variant="mark" surface="auto" className="h-4 w-4 shrink-0 text-foreground" />
            <span className="shrink-0 whitespace-nowrap font-medium text-foreground/90">
              © {new Date().getFullYear()} {name}
            </span>
            <span aria-hidden="true" className="hidden shrink-0 text-border xl:inline">
              ·
            </span>
            <span className="hidden truncate text-muted-foreground xl:inline xl:max-w-[24rem]" title={label}>
              {label}
            </span>
            <span className="sr-only xl:hidden">{label}</span>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-5 gap-y-2 sm:flex-nowrap sm:justify-end">
            <nav aria-label={d.footer.resources} className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:flex-nowrap">
              {utilityLinks.map(([href, text]) => (
                <Link
                  key={href + text}
                  href={href}
                  className="footer-link inline-flex min-h-9 items-center whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-7"
                >
                  {text}
                </Link>
              ))}
            </nav>
            <LocaleSwitcher currentLocale={lang} label={d.settings.language} />
          </div>
        </div>
      </footer>
    );
  }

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
    { title: d.footer.account, links: accountLinks },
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
            "grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 lg:gap-x-10",
            landing
              ? "lg:grid-cols-[1.75fr_repeat(4,minmax(0,1fr))]"
              : "lg:grid-cols-[1.75fr_repeat(3,minmax(0,1fr))]",
          )}
        >
          <div className="col-span-2 sm:col-span-3 lg:col-span-1 lg:pr-8">
            <FuseLockup label={name} surface={landing ? "dark" : "auto"} className="h-6 w-auto text-foreground" />
            <p className="mt-4 max-w-sm text-[13px] leading-relaxed">
              {landing ? d.app.tagline : label}
            </p>
            <div className="footer-rule mt-5 border-t pt-4">
              <p className="text-xs font-medium text-muted-foreground">{d.landing.stripLabel}</p>
              <ul className="mt-2.5 flex flex-wrap gap-1.5">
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
                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">{d.landing.gallery.specScanner}:</span>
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
          </div>
          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className="footer-heading text-[13px] font-semibold tracking-[-0.01em]">
                {col.title}
              </h2>
              <ul className="mt-3.5 space-y-1 text-[13px]">
                {col.links.map(([href, text]) => (
                  <li key={text}>
                    <Link
                      href={href}
                      className="footer-link inline-flex min-h-10 items-center py-0.5 leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-7"
                    >
                      {text}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="footer-bottom-bar footer-rule mt-12 flex flex-col gap-3 border-t pt-6 text-xs sm:flex-row sm:items-center sm:justify-between">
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
