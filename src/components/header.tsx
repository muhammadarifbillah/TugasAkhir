import Link from "next/link";
import { auth, signOut } from "@/auth";
import { FuseLockup } from "@/components/brand/fuse-lockup";
import { writeAudit } from "@/lib/audit";
import { AccessibilityToggle } from "@/components/accessibility-toggle";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { MobileMenu } from "@/components/mobile-menu";
import { NavLink } from "@/components/nav-link";
import { UserMenu } from "@/components/user-menu";
import { Button } from "@/components/ui/button";
import { getDictionary, type Locale } from "@/lib/i18n";

export async function Header({ lang }: { lang: Locale }) {
  const session = await auth();
  const dict = await getDictionary(lang);

  return (
    <header
      className="sticky top-0 z-40 border-b border-[#3B507D]/22 bg-[#FCF9F5]/95 shadow-[0_8px_24px_-18px_rgb(17_34_80/0.22)] backdrop-blur-md dark:border-[#E0C58E]/45 dark:bg-[#112250]/95 dark:shadow-[0_10px_28px_-14px_rgb(10_21_51/0.95)]"
      style={{ viewTransitionName: "site-header" }}
    >
      <div
        className="h-[3px] w-full bg-[linear-gradient(90deg,#112250_0%,#3B507D_35%,#E0C58E_65%,#112250_100%)] dark:bg-[linear-gradient(90deg,#3B507D_0%,#E0C58E_35%,#F0DCAD_50%,#E0C58E_65%,#3B507D_100%)]"
        aria-hidden="true"
      />
      <div className="mx-auto flex h-14 max-w-screen-2xl items-center justify-between gap-2 px-4 sm:gap-4">
        <div className="flex items-center gap-4 sm:gap-6">
          <Link href={`/${lang}`} className="flex items-center gap-2 font-semibold">
            <FuseLockup label={dict.app.name} className="h-6 w-auto text-foreground" />
          </Link>

          <nav className="hidden items-center gap-1 text-sm md:flex">
            <NavLink href={`/${lang}`} label={dict.nav.home} />
            {!session?.user && (
              <>
                <NavLink href={`/${lang}#tahap`} label={dict.nav.anchorStages} />
                <NavLink href={`/${lang}#hasil`} label={dict.nav.anchorResults} />
                <NavLink href={`/${lang}#faq`} label={dict.nav.anchorLimits} />
              </>
            )}
            {session?.user && <NavLink href={`/${lang}/dashboard`} label={dict.nav.dashboard} />}
            {session?.user && <NavLink href={`/${lang}/settings`} label={dict.nav.settings} />}
          </nav>
        </div>

        {/* Desktop right side */}
        <div className="hidden items-center gap-2 md:flex">
          <LocaleSwitcher currentLocale={lang} label={dict.settings.language} />
          <AccessibilityToggle
            labels={{
              title: dict.a11y.title,
              fontSize: dict.a11y.fontSize,
              contrast: dict.a11y.contrast,
              contrastHigh: dict.a11y.contrastHigh,
              contrastNormal: dict.a11y.contrastNormal,
            }}
          />
          <ThemeToggle label={dict.settings.toggleTheme} />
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
            <Button asChild size="sm">
              <Link href={`/${lang}/login`}>{dict.auth.signInLink}</Link>
            </Button>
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
            signOut: dict.nav.signOut,
            signIn: dict.auth.signInLink,
            user: dict.auth.user,
            toggleTheme: dict.settings.toggleTheme,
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
