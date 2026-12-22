"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isLandingPath } from "@/lib/landing-route";
import { AnimatePresence, m } from "motion/react";
import { LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccessibilityToggle } from "@/components/accessibility-toggle";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { primaryCta } from "@/components/landing/primary-cta";
import { WorkspaceSurfaceToggle, type WorkspaceSurfaceLabels } from "@/components/workspace-surface-toggle";
import { cn } from "@/lib/utils";
import type { Locale } from "@/lib/i18n";

interface MobileMenuProps {
  lang: Locale;
  labels: {
    home: string;
    dashboard: string;
    settings: string;
    profile: string;
    anchorStages: string;
    anchorResults: string;
    anchorLimits: string;
    anchorProblem: string;
    anchorStudio: string;
    startProject: string;
    guide: string;
    signOut: string;
    signIn: string;
    user: string;
    language: string;
    openMenu: string;
    closeMenu: string;
  };
  a11yLabels?: {
    title: string;
    fontSize: string;
    contrast: string;
    contrastHigh: string;
    contrastNormal: string;
  };
  themeLabels?: WorkspaceSurfaceLabels;
  isLoggedIn: boolean;
  userName: string | null;
  userEmail: string | null;
  userImage: string | null;
  userUsername: string | null;
  logoutAction: () => Promise<void>;
}

/**
 * Responsive navigation for narrow viewports (the hamburger). Everything it
 * needs is passed as flat, already-resolved label strings, so it can never be
 * handed a partial dictionary object.
 */
export function MobileMenu({
  lang,
  labels,
  a11yLabels,
  themeLabels,
  isLoggedIn,
  userName,
  userEmail,
  userImage,
  userUsername,
  logoutAction,
}: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  const pathname = usePathname();
  const onLanding = isLandingPath(pathname);
  const isRouteActive = (href: string) =>
    pathname === href ||
    (href.endsWith("/settings") && pathname.startsWith(`${href}/`));
  const itemClass = (href: string) =>
    cn(
      "flex min-h-11 items-center rounded-md px-3 text-sm transition-colors hover:bg-accent",
      isRouteActive(href) && "bg-primary font-medium text-primary-foreground",
    );

  // Close on Escape and lock background scroll while the panel is open.
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    const scroller = document.getElementById("main") ?? document.body;
    const previousOverflow = scroller.style.overflow;
    scroller.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      scroller.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      panelRef.current?.focus();
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
  }, [open]);

  return (
    // The landing anchors (SectionNav) only fit from lg; until then this menu carries them.
    <div className={!isLoggedIn || onLanding ? "lg:hidden" : "md:hidden"}>
      <Button
        ref={triggerRef}
        variant="ghost"
        className="min-h-11 gap-1.5 rounded-lg border border-border/35 px-3 text-xs font-medium"
        onClick={() => setOpen(!open)}
        aria-label={open ? labels.closeMenu : labels.openMenu}
        aria-expanded={open}
        aria-controls="mobile-nav-panel"
      >
        {open ? <X className="size-4" aria-hidden="true" /> : <Menu className="size-4" aria-hidden="true" />}
        <span>{open ? (lang === "id" ? "Tutup" : "Close") : "Menu"}</span>
      </Button>

      <AnimatePresence>
        {open && (
          <m.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-40 bg-black/55 backdrop-blur-xs"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
        )}
        {open && (
          <m.div
            key="panel"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            style={{ transformOrigin: "top right" }}
            id="mobile-nav-panel"
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={labels.openMenu}
            className="card-elevated fixed end-0 top-14 z-50 w-72 rounded-bl-2xl border-b border-l border-[var(--border-strong)] bg-popover p-4 text-popover-foreground focus:outline-none"
          >
            <nav aria-label={labels.openMenu} className="flex flex-col gap-1">
              <Link
                href={`/${lang}`}
                className={itemClass(`/${lang}`)}
                aria-current={pathname === `/${lang}` ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                {labels.home}
              </Link>
              {isLoggedIn && (
                <>
                  <Link
                    href={`/${lang}/profile`}
                    className={itemClass(`/${lang}/profile`)}
                    aria-current={pathname === `/${lang}/profile` ? "page" : undefined}
                    onClick={() => setOpen(false)}
                  >
                    {labels.profile}
                  </Link>
                  <Link
                    href={`/${lang}/dashboard`}
                    className={itemClass(`/${lang}/dashboard`)}
                    aria-current={pathname === `/${lang}/dashboard` ? "page" : undefined}
                    onClick={() => setOpen(false)}
                  >
                    {labels.dashboard}
                  </Link>
                  <Link
                    href={`/${lang}/settings`}
                    className={itemClass(`/${lang}/settings`)}
                    aria-current={isRouteActive(`/${lang}/settings`) ? "page" : undefined}
                    onClick={() => setOpen(false)}
                  >
                    {labels.settings}
                  </Link>
                </>
              )}

              {isLoggedIn && onLanding && <div className="my-2 border-t border-border/40" aria-hidden="true" />}
              {(!isLoggedIn || onLanding) &&
                (
                  [
                    ["#masalah", labels.anchorProblem],
                    ["#tahap", labels.anchorStages],
                    ["#studio", labels.anchorStudio],
                    ["#hasil", labels.anchorResults],
                    ["#faq", labels.anchorLimits],
                    ["/guide", labels.guide],
                  ] as const
                ).map(([to, label]) => (
                  <Link key={to} href={`/${lang}${to}`} className={itemClass(`/${lang}${to}`)} onClick={() => setOpen(false)}>
                    {label}
                  </Link>
                ))}

              {/* From md the header itself shows language, theme, accessibility and the account. */}
              <div className="md:hidden">
                <div className="my-2 border-t border-[var(--border-subtle)]" />

                <div className="flex items-center justify-between gap-2 px-3 py-1">
                  <span className="text-xs text-muted-foreground">{labels.language}</span>
                  <LocaleSwitcher currentLocale={lang} label={labels.language} />
                </div>

                {!onLanding && themeLabels && (
                  <div className="flex items-center justify-between gap-2 px-3 py-1">
                    <span className="text-xs text-muted-foreground">{themeLabels.title}</span>
                    <WorkspaceSurfaceToggle variant="inline" labels={themeLabels} />
                  </div>
                )}

                {a11yLabels && (
                  <div className="flex items-center justify-between px-3 py-1">
                    <span className="text-xs text-muted-foreground">{a11yLabels.title}</span>
                    <AccessibilityToggle labels={a11yLabels} />
                  </div>
                )}

                <div className="satin-foil-rule my-2 w-full" aria-hidden="true" />

                {isLoggedIn && (
                  <>
                    <div className="flex items-center gap-2 px-3 py-1">
                      {userImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={userImage}
                          alt={userName ?? labels.user}
                          className="size-6 rounded-full bg-muted"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="flex size-6 items-center justify-center rounded-full text-[11px] font-bold bg-primary text-primary-foreground">
                          {(userName ?? userEmail ?? "U").slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span className="truncate text-xs">{userUsername ?? userName}</span>
                    </div>
                    <form
                      action={async () => {
                        await logoutAction();
                      }}
                    >
                      <Button
                        type="submit"
                        variant="ghost"
                        className="w-full justify-start gap-2 px-3 text-sm text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => setOpen(false)}
                      >
                        <LogOut className="size-4" />
                        {labels.signOut}
                      </Button>
                    </form>
                  </>
                )}
              </div>

              {!isLoggedIn && (
                <div className="mx-3 flex flex-col gap-2 md:mt-2">
                  <Button asChild size="sm">
                    <Link href={primaryCta(lang, false).href} onClick={() => setOpen(false)}>
                      {labels.startProject}
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="md:hidden">
                    <Link href={`/${lang}/login`} onClick={() => setOpen(false)}>
                      {labels.signIn}
                    </Link>
                  </Button>
                </div>
              )}
            </nav>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
