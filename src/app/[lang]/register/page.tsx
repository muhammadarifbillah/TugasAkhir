import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { KeyRound, ShieldCheck, Workflow } from "lucide-react";
import { GithubIcon } from "@/components/ui/github-icon";
import { auth, devProviderEnabled, githubConfigured, signIn } from "@/auth";
import { Button } from "@/components/ui/button";
import { RegisterForm } from "@/components/auth/register-form";
import { FuseLockup } from "@/components/brand/fuse-lockup";
import { Corak } from "@/components/landing/corak";
import { getDictionary } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";

interface RegisterPageProps {
  params: Promise<{ lang: string }>;
}

export async function generateMetadata({ params }: RegisterPageProps): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  return { title: pageTitle(dict.app.name, dict.auth.createAccount) };
}

export default async function RegisterPage({ params }: RegisterPageProps) {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  const session = await auth();

  if (session?.user) redirect(`/${lang}/dashboard`);

  const hasAltAuth = githubConfigured || devProviderEnabled;

  return (
    <div className="mx-auto flex w-full max-w-5xl items-center px-4 py-10 md:py-16">
      <div className="grid w-full overflow-hidden rounded-[16px] border bg-card shadow-[var(--fuse-shadow-soft)] border-[var(--border-strong)] lg:grid-cols-[1.06fr_1fr]">
        {/* Left Deep Night Blue heritage portal */}
        <section className="fuse-sapphire-chamber relative border-0 border-b border-[#9FB3D4]/28 p-2.5 lg:border-b-0 lg:border-r lg:border-[#9FB3D4]/32">
          <div className="relative flex h-full flex-col justify-between gap-8 overflow-hidden rounded-[10px] border border-[#9FB3D4]/32 bg-[#111C33] px-7 py-8 md:px-9">
            <Corak variant="serpih" base={false} className="pointer-events-none absolute inset-0 opacity-20" />

            <div className="relative">
              <FuseLockup label={dict.app.name} surface="dark" className="h-7 w-auto text-[#F4F7FC]" />
              <h1 className="font-sans mt-6 text-3xl font-semibold tracking-[-0.025em] text-[#F4F7FC] sm:text-4xl">{dict.auth.registerTitle}</h1>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#F4F7FC]/88">{dict.auth.registerSubtitle}</p>
            </div>

            {/* Phones: logo, title and one line only, so the form starts on the first screen. */}
            <div className="relative hidden space-y-4 md:block">
              <div className="space-y-1">
                <p className="flex items-center gap-2 text-sm font-semibold text-[#F4F7FC]">
                  <KeyRound className="size-4 text-[#6AA8FF]" aria-hidden="true" />
                  {dict.auth.byokTitle}
                </p>
                <p className="text-xs leading-relaxed text-[#F4F7FC]/82">{dict.auth.byokSubtitle}</p>
              </div>
              <div className="grid grid-cols-1 gap-2.5 text-center text-xs sm:grid-cols-3">
                <div className="flex flex-col items-center gap-1.5 rounded-xl border border-[#9FB3D4]/26 bg-[#091122]/48 p-3 text-[#F4F7FC]">
                  <ShieldCheck className="size-5 text-[#9FB3D4]" aria-hidden="true" />
                  <span>{dict.auth.featEncryption}</span>
                </div>
                <div className="flex flex-col items-center gap-1.5 rounded-xl border border-[#9FB3D4]/26 bg-[#091122]/48 p-3 text-[#F4F7FC]">
                  <Workflow className="size-5 text-[#9FB3D4]" aria-hidden="true" />
                  <span>{dict.auth.featEngine}</span>
                </div>
                <div className="flex flex-col items-center gap-1.5 rounded-xl border border-[#9FB3D4]/26 bg-[#091122]/48 p-3 text-[#F4F7FC]">
                  <GithubIcon className="size-5 text-[#9FB3D4]" />
                  <span>{dict.auth.featPush}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right form chamber */}
        <div className="flex flex-col justify-center gap-4 p-6 sm:p-8 md:p-10">
          <div className="space-y-1">
            <h2 className="font-wide text-xl text-foreground">{dict.auth.createAccountButton}</h2>
          </div>

          <RegisterForm lang={lang} dict={dict} />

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

          {devProviderEnabled && (
            <form
              action={async () => {
                "use server";
                await signIn("dev", { redirectTo: `/${lang}/dashboard` });
              }}
            >
              <Button type="submit" variant="outline" className="w-full" size="lg">
                {dict.auth.signInWithDev}
              </Button>
            </form>
          )}

          <p className="border-t border-border/20 pt-4 text-center text-sm text-muted-foreground">
            {dict.auth.haveAccount}{" "}
            <Link href={`/${lang}/login`} className="font-medium text-primary hover:underline">
              {dict.auth.signInLink}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
