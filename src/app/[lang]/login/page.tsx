import { redirect } from "next/navigation";
import Link from "next/link";
import { KeyRound, ShieldCheck, Workflow } from "lucide-react";
import { auth, devProviderEnabled, githubConfigured, isAuthMisconfigured, signIn } from "@/auth";
import { Button } from "@/components/ui/button";
import { GithubIcon } from "@/components/ui/github-icon";
import { FuseLockup } from "@/components/brand/fuse-lockup";
import { Corak } from "@/components/landing/corak";
import { LoginForm } from "@/components/auth/login-form";
import { getDictionary } from "@/lib/i18n";

interface LoginPageProps {
  params: Promise<{ lang: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LoginPage({ params, searchParams }: LoginPageProps) {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  const session = await auth();
  const sp = (await searchParams) ?? {};
  const error = typeof sp.error === "string" ? sp.error : undefined;

  if (session?.user) redirect(`/${lang}/dashboard`);

  const showDev = devProviderEnabled;
  const hasAltAuth = githubConfigured || showDev;

  return (
    <div className="mx-auto flex w-full max-w-5xl items-center px-4 py-10 md:py-16">
      <div className="grid w-full overflow-hidden rounded-[1.75rem] border border-border/25 bg-card shadow-[var(--fuse-shadow-soft)] lg:grid-cols-[1.06fr_1fr]">
        {/* Left Deep Night Blue heritage portal */}
        <section className="fuse-sapphire-chamber relative flex flex-col justify-between gap-8 overflow-hidden border-0 border-b border-[#E0C58E]/28 p-8 pt-0 md:p-10 md:pt-0 lg:border-b-0 lg:border-r lg:border-[#E0C58E]/32">
          <Corak variant="serpih" base={false} className="pointer-events-none absolute inset-0 opacity-55" />
          <div className="fuse-double-frame pointer-events-none absolute inset-3 rounded-[1.25rem]" aria-hidden="true" />
          <div className="fuse-prism-beam absolute inset-0" aria-hidden="true" />

          <div className="relative flex justify-center">
            <div className="fuse-arch-crest">
              <FuseLockup label={dict.app.name} markOnly className="h-7 w-auto text-[#F5F0EA]" />
            </div>
          </div>

          <div className="relative">
            <FuseLockup label={dict.app.name} className="h-7 w-auto text-[#FCF9F5]" />
            <h1 className="display-type mt-6 text-3xl text-[#FCF9F5] sm:text-4xl">{dict.auth.signInTitle}</h1>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#F5F0EA]/88">{dict.auth.signInSubtitle}</p>
          </div>

          <div className="relative space-y-4">
            <div className="space-y-1">
              <p className="flex items-center gap-2 text-sm font-semibold text-[#FCF9F5]">
                <KeyRound className="size-4 text-[#E0C58E]" aria-hidden="true" />
                {dict.auth.byokTitle}
              </p>
              <p className="text-xs leading-relaxed text-[#F5F0EA]/82">{dict.auth.byokSubtitle}</p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 text-center text-xs sm:grid-cols-3">
              <div className="flex flex-col items-center gap-1.5 rounded-xl border border-[#E0C58E]/26 bg-[#0A1533]/48 p-3 text-[#FCF9F5]">
                <ShieldCheck className="size-5 text-success" aria-hidden="true" />
                <span>{dict.auth.featEncryption}</span>
              </div>
              <div className="flex flex-col items-center gap-1.5 rounded-xl border border-[#E0C58E]/26 bg-[#0A1533]/48 p-3 text-[#FCF9F5]">
                <Workflow className="size-5 text-[#E0C58E]" aria-hidden="true" />
                <span>{dict.auth.featEngine}</span>
              </div>
              <div className="flex flex-col items-center gap-1.5 rounded-xl border border-[#E0C58E]/26 bg-[#0A1533]/48 p-3 text-[#FCF9F5]">
                <GithubIcon className="size-5 text-[#FCF9F5]" />
                <span>{dict.auth.featPush}</span>
              </div>
            </div>
          </div>

          <div className="stage-ramp absolute inset-x-0 bottom-0 h-[2px]" aria-hidden="true" />
        </section>

        {/* Right form chamber */}
        <div className="flex flex-col justify-center gap-4 p-6 sm:p-8 md:p-10">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">{dict.app.name}</p>
            <h2 className="font-wide text-xl text-foreground">{dict.auth.signInWithEmail}</h2>
          </div>

          <LoginForm lang={lang} dict={dict} error={error} />

          {hasAltAuth && <div className="satin-foil-rule my-1 w-full" aria-hidden="true" />}

          {githubConfigured && (
            <form
              action={async () => {
                "use server";
                await signIn("github", { redirectTo: `/${lang}/dashboard` });
              }}
            >
              <Button type="submit" variant="outline" className="w-full" size="lg">
                <GithubIcon className="size-5" />
                {dict.auth.signInWithGithub}
              </Button>
            </form>
          )}

          {showDev && (
            <form
              action={async () => {
                "use server";
                await signIn("dev", { redirectTo: `/${lang}/dashboard` });
              }}
            >
              <Button type="submit" variant="ghost" className="w-full" size="lg">
                {dict.auth.signInWithDev}
              </Button>
            </form>
          )}

          {showDev && (
            <p className="rounded-lg border border-border/25 bg-muted/50 px-3 py-2 text-center text-[11px] text-muted-foreground">
              {dict.auth.devModeNote}
            </p>
          )}

          {isAuthMisconfigured && (
            <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-center text-xs text-destructive">
              Production sign-in is unavailable: set AUTH_GITHUB_ID and
              AUTH_GITHUB_SECRET, or the app has no authentication provider.
            </p>
          )}

          {error && error !== "CredentialsSignin" && (
            <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-center text-xs text-destructive">
              {error === "AccessDenied"
                ? dict.auth.errorAccessDenied
                : error === "OAuthSignin" || error === "OAuthCallback" || error === "OAuthCreateAccount"
                  ? dict.auth.errorOAuth
                  : dict.auth.errorDefault}
            </p>
          )}

          <p className="border-t border-border/20 pt-4 text-center text-sm text-muted-foreground">
            {dict.auth.noAccount}{" "}
            <Link href={`/${lang}/register`} className="font-medium text-primary hover:underline">
              {dict.auth.createAccount}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}