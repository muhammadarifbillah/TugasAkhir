"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, m } from "motion/react";
import { LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccessibilityToggle } from "@/components/accessibility-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { LocaleSwitcher } from "@/components/locale-switcher";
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
    signOut: string;
    signIn: string;
    user: string;
    toggleTheme: string;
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
  isLoggedIn,
  userName,
  userEmail,
  userImage,
  userUsername,
  logoutAction,
}: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const itemClass = (href: string) =>
    cn(
      "flex min-h-11 items-center rounded-md px-3 text-sm transition-colors hover:bg-accent",
      pathname === href && "bg-[#112250] font-medium text-[#FCF9F5] dark:bg-[#E0C58E] dark:text-[#0A1533]",
    );

  // Close on Escape and lock background scroll while the panel is open.
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (open) panelRef.current?.focus();
  }, [open]);

  return (
    <div className="md:hidden">
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        onClick={() => setOpen(!open)}
        aria-label={open ? labels.closeMenu : labels.openMenu}
        aria-expanded={open}
        aria-controls="mobile-nav-panel"
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </Button>

      <AnimatePresence>
        {open && (
          <m.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-40 bg-[#0A1533]/65 backdrop-blur-xs"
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
            className="card-elevated fixed end-0 top-14 z-50 w-72 rounded-bl-2xl border-b-2 border-l-2 border-[#E0C58E]/65 bg-card p-4 focus:outline-none dark:border-[#E0C58E]/70 dark:bg-[linear-gradient(165deg,#1C3163_0%,#112250_58%,#0A1533_100%)]"
          >
            <nav className="flex flex-col gap-1">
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
                    aria-current={pathname === `/${lang}/settings` ? "page" : undefined}
                    onClick={() => setOpen(false)}
                  >
                    {labels.settings}
                  </Link>
                </>
              )}

              {!isLoggedIn && (
                <>
                  <Link
                    href={`/${lang}#tahap`}
                    className={itemClass(`/${lang}#tahap`)}
                    onClick={() => setOpen(false)}
                  >
                    {labels.anchorStages}
                  </Link>
                  <Link
                    href={`/${lang}#hasil`}
                    className={itemClass(`/${lang}#hasil`)}
                    onClick={() => setOpen(false)}
                  >
                    {labels.anchorResults}
                  </Link>
                  <Link
                    href={`/${lang}#faq`}
                    className={itemClass(`/${lang}#faq`)}
                    onClick={() => setOpen(false)}
                  >
                    {labels.anchorLimits}
                  </Link>
                </>
              )}

              <div className="my-2 border-t border-[#3B507D]/20 dark:border-[#E0C58E]/25" />

              <div className="flex items-center justify-between gap-2 px-3 py-1">
                <span className="text-xs text-muted-foreground">{labels.language}</span>
                <LocaleSwitcher currentLocale={lang} label={labels.language} />
              </div>

              <div className="flex items-center justify-between px-3 py-1">
                <span className="text-xs text-muted-foreground">{labels.toggleTheme}</span>
                <div className="flex items-center gap-1">
                  {a11yLabels && <AccessibilityToggle labels={a11yLabels} />}
                  <ThemeToggle label={labels.toggleTheme} />
                </div>
              </div>

              <div className="satin-foil-rule my-2 w-full" aria-hidden="true" />

              {isLoggedIn ? (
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
                      <span className="flex size-6 items-center justify-center rounded-full bg-[#112250] text-[11px] font-bold text-[#E0C58E] dark:bg-[#E0C58E] dark:text-[#0A1533]">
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
              ) : (
                <Button asChild size="sm" className="mx-3">
                  <Link href={`/${lang}/login`} onClick={() => setOpen(false)}>
                    {labels.signIn}
                  </Link>
                </Button>
              )}
            </nav>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
