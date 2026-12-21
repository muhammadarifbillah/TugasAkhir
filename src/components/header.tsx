import Link from "next/link";
import type { Session } from "next-auth";
import { auth, signOut } from "@/auth";
import { FuseLockup } from "@/components/brand/fuse-lockup";
import { writeAudit } from "@/lib/audit";
import { AccessibilityToggle } from "@/components/accessibility-toggle";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { MobileMenu } from "@/components/mobile-menu";
import { NavLink } from "@/components/nav-link";
import { OnLanding, SectionNav } from "@/components/section-nav";
import { primaryCta } from "@/components/landing/primary-cta";
import { UserMenu } from "@/components/user-menu";
import { WorkspaceSurfaceToggle } from "@/components/workspace-surface-toggle";
import { Button } from "@/components/ui/button";
import { getDictionary, type Locale } from "@/lib/i18n";

/** The layout reads the session once and passes it here and to the footer. */
export async function Header({ lang, session }: { lang: Locale; session: Session | null }) {
  const dict = await getDictionary(lang);
  const themeLabels = {
    title: dict.settings.themeTitle,
    dark: dict.settings.themeDark,
    light: dict.settings.themeLight,
    system: dict.settings.themeSystem,
  };
  const sections = (
    <SectionNav
      lang={lang}
      guide={dict.footer.guide}
      labels={{
        masalah: dict.nav.anchorProblem,
        tahap: dict.nav.anchorStages,
        studio: dict.nav.anchorStudio,
        hasil: dict.nav.anchorResults,
        faq: dict.nav.anchorLimits,
      }}
    />
  );

  const marketingBrand = (
    <Link
      href={`/${lang}`}
      className="flex items-center gap-2 rounded-md py-1 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <FuseLockup label={dict.app.name} variant="lockup" className="hidden h-6 w-auto text-foreground sm:block" />
      <FuseLockup label={dict.app.name} variant="mark" className="block h-7 w-auto text-foreground sm:hidden" />
    </Link>
  );

  const workspaceBrand = (
    <div className="flex items-center gap-3">
      <Link
        href={`/${lang}`}
        className="flex items-center rounded-md p-1 -ml-1 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <FuseLockup label={dict.app.name} variant="mark" className="h-7 w-auto text-foreground" />
      </Link>
      <svg
        aria-hidden="true"
        viewBox="0 0 12 24"
        className="hidden h-5 w-3 shrink-0 text-[var(--border-strong)] md:block"
        fill="none"
      >
        <path d="M9 3 L3 21" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </div>
  );

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md border-[var(--border-subtle)] bg-[var(--header-bg)] shadow-[var(--fuse-topbar-shadow)]"
      style={{ viewTransitionName: "site-header" }}
    >
      <div className="site-header-inner mx-auto flex h-14 max-w-screen-2xl items-center justify-between gap-2 px-4 sm:gap-4">
        <div className="flex items-center gap-3 sm:gap-5">
          {session?.user ? <OnLanding otherwise={workspaceBrand}>{marketingBrand}</OnLanding> : marketingBrand}

          {session?.user ? (
            // Members read the landing like guests do; inside the app they get the app links.
            <OnLanding
              otherwise={
                <nav aria-label={dict.app.name} className="hidden items-center gap-1 text-sm md:flex">
                  <NavLink href={`/${lang}`} label={dict.nav.home} />
                  <NavLink href={`/${lang}/dashboard`} label={dict.nav.dashboard} />
                  <NavLink href={`/${lang}/settings`} label={dict.nav.settings} />
                </nav>
              }
            >
              {sections}
            </OnLanding>
          ) : (
            sections
          )}
        </div>

        {/* Desktop right side */}
        <div className="hidden items-center gap-2 md:flex">
          <LocaleSwitcher currentLocale={lang} label={dict.settings.language} />
          <OnLanding otherwise={<WorkspaceSurfaceToggle labels={themeLabels} />} />
          <AccessibilityToggle
            labels={{
              title: dict.a11y.title,
              fontSize: dict.a11y.fontSize,
              contrast: dict.a11y.contrast,
              contrastHigh: dict.a11y.contrastHigh,
              contrastNormal: dict.a11y.contrastNormal,
            }}
          />
          <span aria-hidden="true" className="mx-1 h-5 w-px bg-border/60" />
          {session?.user && (
            <OnLanding>
              <Button asChild size="sm" className="hidden lg:inline-flex">
                <Link href={primaryCta(lang, true).href}>{dict.landing.ctaDashboard}</Link>
              </Button>
            </OnLanding>
          )}
          {session?.user ? (
            <UserMenu
              lang={lang}
              labels={{
                dashboard: dict.nav.dashboard,
                settings: dict.nav.settings,
                profile: dict.nav.profile,
                signOut: dict.nav.signOut,
                user: dict.auth.user,
              }}
              name={session.user.name ?? null}
              email={session.user.email ?? null}
              image={session.user.image ?? null}
              username={session.user.githubUsername ?? null}
              logoutAction={async () => {
                "use server";
                const currentSession = await auth();
                if (currentSession?.user?.id) await writeAudit(currentSession.user.id, "LOGOUT", {});
                await signOut({ redirectTo: `/${lang}/login` });
              }}
            />
          ) : (
            <>
              <Button asChild size="sm" variant="ghost">
                <Link href={`/${lang}/login`}>{dict.auth.signInLink}</Link>
              </Button>
              <Button asChild size="sm" className="hidden lg:inline-flex">
                <Link href={primaryCta(lang, false).href}>{dict.nav.startProject}</Link>
              </Button>
            </>
          )}
        </div>

        {/* Mobile hamburger */}
        <MobileMenu
          lang={lang}
          labels={{
            home: dict.nav.home,
            dashboard: dict.nav.dashboard,
            settings: dict.nav.settings,
            profile: dict.nav.profile,
            anchorStages: dict.nav.anchorStages,
            anchorResults: dict.nav.anchorResults,
            anchorLimits: dict.nav.anchorLimits,
            anchorProblem: dict.nav.anchorProblem,
            anchorStudio: dict.nav.anchorStudio,
            startProject: dict.nav.startProject,
            guide: dict.footer.guide,
            signOut: dict.nav.signOut,
            signIn: dict.auth.signInLink,
            user: dict.auth.user,
            language: dict.settings.language,
            openMenu: dict.nav.openMenu,
            closeMenu: dict.nav.closeMenu,
          }}
          a11yLabels={{
            title: dict.a11y.title,
            fontSize: dict.a11y.fontSize,
            contrast: dict.a11y.contrast,
            contrastHigh: dict.a11y.contrastHigh,
            contrastNormal: dict.a11y.contrastNormal,
          }}
          themeLabels={themeLabels}
          isLoggedIn={!!session?.user}
          userName={session?.user?.name ?? null}
          userEmail={session?.user?.email ?? null}
          userImage={session?.user?.image ?? null}
          userUsername={session?.user?.githubUsername ?? null}
          logoutAction={async () => {
            "use server";
            const currentSession = await auth();
            if (currentSession?.user?.id) await writeAudit(currentSession.user.id, "LOGOUT", {});
            await signOut({ redirectTo: `/${lang}/login` });
          }}
        />
      </div>
    </header>
  );
}
