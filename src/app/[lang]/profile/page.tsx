import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { auth } from "@/auth";
import { HeroBannerBackdrop } from "@/components/hero-banner-backdrop";
import { Corak } from "@/components/landing/corak";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GithubIcon } from "@/components/ui/github-icon";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";

interface ProfilePageProps {
  params: Promise<{ lang: string }>;
}

export default async function ProfilePage(props: ProfilePageProps) {
  const { lang } = await props.params;
  const dict = await getDictionary(lang as Locale);
  const session = await auth();
  if (!session?.user?.id) redirect(`/${lang}/login`);

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      name: true,
      email: true,
      username: true,
      githubUsername: true,
      role: true,
      createdAt: true,
      _count: { select: { projects: true, apiKeys: true } },
    },
  });
  if (!user) notFound();

  const p = dict.profile;
  const monogram = (user.name ?? user.email ?? "F").trim().charAt(0).toUpperCase() || "F";
  const fields = [
    { label: p.name, value: user.name ?? p.noName },
    { label: p.email, value: user.email ?? "-" },
    { label: p.username, value: user.username ?? "-" },
    { label: p.role, value: user.role },
    { label: p.joined, value: user.createdAt.toLocaleDateString(lang) },
  ];

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8">
      <div
        className="fuse-hero-banner flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8"
        style={{ "--corak-accent": "#6AA8FF", "--corak-foil": "#93C0FF", "--corak-steel": "#5A76A3" } as React.CSSProperties}
      >
        <Corak variant="lipat" base={false} className="pointer-events-none absolute inset-0 opacity-65" />
        <HeroBannerBackdrop variant="profile" />
        <div className="relative z-10 flex items-center gap-4">
          <span
            aria-hidden="true"
            className="font-wide flex size-14 shrink-0 items-center justify-center rounded-xl border border-primary/40 bg-primary text-xl text-primary-foreground shadow-[0_8px_18px_-10px_rgb(9_17_34/0.65)]"
          >
            {monogram}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="display-type text-2xl text-[#F4F7FC]">{p.title}</h1>
              <Badge variant="outline" className="border-[#6AA8FF]/50 bg-[#111C33]/85 font-mono text-[11px] uppercase tracking-wider text-[#93C0FF]">
                {user.role}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-[#9FB3D4]">{p.subtitle}</p>
          </div>
        </div>
        <Button asChild size="sm" className="relative z-10 shrink-0">
          <Link href={`/${lang}/settings`}>{p.editSettings}</Link>
        </Button>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.35fr_0.9fr] lg:items-start">
        <Card>
          <CardHeader className="fuse-card-header pb-3.5">
            <CardTitle className="text-xs font-semibold uppercase tracking-[0.12em] text-foreground">{p.title}</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <dl className="divide-y divide-[var(--border-subtle)]">
              {fields.map((field) => (
                <div key={field.label} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <dt className="shrink-0 text-muted-foreground">{field.label}</dt>
                  <dd className="min-w-0 truncate text-end font-medium tabular-nums text-foreground">{field.value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <div className="grid grid-cols-2 gap-4">
            <Link href={`/${lang}/dashboard`} className="group block">
              <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:border-primary/60">
                <CardContent className="flex h-full flex-col items-center justify-center bg-[image:var(--surface-card-gradient)] p-5 text-center">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <span className="text-xs font-semibold uppercase tracking-[0.12em] text-foreground">{p.projects}</span>
                    <ArrowUpRight className="size-3.5 text-primary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                  </div>
                  <p className="mt-3 font-wide text-3xl tabular-nums text-[var(--accent-ink)]">{user._count.projects}</p>
                </CardContent>
              </Card>
            </Link>
            <Link href={`/${lang}/settings`} className="group block">
              <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:border-primary/60">
                <CardContent className="flex h-full flex-col items-center justify-center bg-[image:var(--surface-card-gradient)] p-5 text-center">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <span className="text-xs font-semibold uppercase tracking-[0.12em] text-foreground">{p.apiKeys}</span>
                    <ArrowUpRight className="size-3.5 text-primary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                  </div>
                  <p className="mt-3 font-wide text-3xl tabular-nums text-[var(--accent-ink)]">{user._count.apiKeys}</p>
                </CardContent>
              </Card>
            </Link>
          </div>
          <Card>
            <CardHeader className="fuse-card-header flex flex-row items-center justify-between pb-3.5">
              <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-foreground">
                <GithubIcon className="size-3.5 text-primary" />
                {p.github}
              </CardTitle>
              <span className="rounded-md p-0.5 bg-background">
                <Badge variant={user.githubUsername ? "success" : "muted"}>
                  {user.githubUsername ? p.githubLinked : p.githubNot}
                </Badge>
              </span>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-2 pt-4">
              {user.githubUsername ? (
                <p className="truncate font-mono text-xs text-primary">
                  @{user.githubUsername}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">{p.githubNot}</p>
              )}
              <Link
                href={`/${lang}/settings`}
                className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                {p.editSettings}
                <ArrowUpRight className="size-3" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
