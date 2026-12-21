"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Layers, ScanSearch, ShieldCheck } from "lucide-react";
import { FuseLockup } from "@/components/brand/fuse-lockup";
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
            <div className="shrink-0 self-start sm:self-auto">
              <LocaleSwitcher currentLocale={lang} label={d.settings.language} />
            </div>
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
          "relative z-10 mx-auto",
          landing ? "max-w-6xl px-6 pb-2 pt-14 sm:px-8 sm:pt-16" : "max-w-7xl px-4 pb-8 pt-12 sm:px-6",
        )}
      >
        <div
          className={cn(
            "grid grid-cols-2 gap-x-8 gap-y-9 sm:grid-cols-3 lg:gap-x-10",
            landing
              ? "lg:grid-cols-[1.45fr_0.8fr_1.2fr_0.8fr_0.8fr]"
              : "lg:grid-cols-[1.75fr_repeat(3,minmax(0,1fr))]",
          )}
        >
          <div className="col-span-2 sm:col-span-3 lg:col-span-1 lg:pr-6">
            <FuseLockup label={name} surface={landing ? "light" : "auto"} className="h-6 w-auto text-foreground" />
            <p className="mt-3.5 max-w-[18rem] text-[13px] leading-relaxed">
              {landing ? d.app.tagline : label}
            </p>
            <div className="mt-5">
              <p className="sr-only">{d.landing.stripLabel}</p>
              <ul className="space-y-2.5 text-[12.5px]">
                {d.landing.stripItems.map((item, idx) => {
                  const Icon = idx === 0 ? ShieldCheck : Layers;
                  return (
                    <li key={item} className="flex items-start gap-2.5 leading-snug">
                      <Icon className="footer-meta-icon mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  );
                })}
                {scanners.length > 0 && (
                  <li className="flex items-start gap-2.5 leading-snug">
                    <ScanSearch className="footer-meta-icon mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span className="font-mono text-[11.5px]">
                      <span className="sr-only">{d.landing.gallery.specScanner}: </span>
                      {scanners.join(" · ")}
                    </span>
                  </li>
                )}
              </ul>
            </div>
          </div>
          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className="footer-heading text-[12.5px] font-semibold uppercase tracking-[0.06em]">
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
      </div>
      {landing && (
        <div
          data-footer-panorama=""
          aria-hidden="true"
          className="landing-footer-panorama pointer-events-none relative z-0 mx-auto -mt-4 w-full max-w-[1680px] select-none px-0 sm:-mt-8 lg:-mt-14"
        >
          <Image
            src="/landing/footer-panorama.png"
            alt=""
            width={1344}
            height={508}
            sizes="100vw"
            className="block h-auto w-full object-contain"
          />
        </div>
      )}
      <div
        className={cn(
          "relative z-10 mx-auto",
          landing ? "max-w-6xl px-6 pb-7 sm:px-8" : "max-w-7xl px-4 pb-8 sm:px-6",
        )}
      >
        <div
          className={cn(
            "footer-bottom-bar flex flex-col gap-3 text-xs sm:flex-row sm:items-center sm:justify-between",
            landing ? "-mt-3 pt-2 sm:-mt-7" : "footer-rule mt-10 border-t pt-5",
          )}
        >
          <p>
            © {new Date().getFullYear()} {name}
            {landing && <span className="mt-1 block sm:ml-3 sm:mt-0 sm:inline">{d.app.frameworkNote}</span>}
          </p>
          <div className="shrink-0 self-start sm:self-auto">
            <LocaleSwitcher currentLocale={lang} label={d.settings.language} />
          </div>
        </div>
      </div>
    </footer>
  );
}
