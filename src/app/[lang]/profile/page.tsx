import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { auth } from "@/auth";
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
    { label: p.email, value: user.email ?? "—" },
    { label: p.username, value: user.username ?? "—" },
    { label: p.role, value: user.role },
    { label: p.joined, value: user.createdAt.toLocaleDateString(lang) },
  ];

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8">
      <div className="fuse-atelier-deck relative overflow-hidden rounded-[1.5rem] border p-6 sm:p-8">
        <div className="fuse-prism-beam absolute inset-0 opacity-40 dark:opacity-85" aria-hidden="true" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span
              aria-hidden="true"
              className="font-wide flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary text-xl text-primary-foreground"
            >
              {monogram}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="display-type text-2xl text-foreground">{p.title}</h1>
                <Badge variant="outline" className="font-mono text-[11px] uppercase tracking-wider">
                  {user.role}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{p.subtitle}</p>
            </div>
          </div>
          <Button asChild size="sm" className="shrink-0">
            <Link href={`/${lang}/settings`}>{p.editSettings}</Link>
          </Button>
        </div>
        <div className="stage-ramp absolute inset-x-0 bottom-0 h-[2px]" aria-hidden="true" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.35fr_0.9fr] lg:items-start">
        <Card className="card-elevated rounded-2xl border-border/25">
          <CardContent className="pt-6">
            <dl className="space-y-3">
              {fields.map((field) => (
                <div key={field.label} className="ledger-row text-sm">
                  <dt className="shrink-0 text-muted-foreground">{field.label}</dt>
                  <span className="ledger-dots" aria-hidden="true" />
                  <dd className="shrink-0 text-end font-medium text-foreground">{field.value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <div className="grid grid-cols-2 gap-4">
            <Link href={`/${lang}/dashboard`} className="group block">
              <Card className="card-elevated h-full rounded-2xl border-border/25 transition-all group-hover:-translate-y-0.5 group-hover:border-primary/45">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">{p.projects}</CardTitle>
                  <ArrowUpRight className="size-3.5 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
                </CardHeader>
                <CardContent>
                  <p className="font-wide text-3xl tabular-nums text-primary">{user._count.projects}</p>
                </CardContent>
              </Card>
            </Link>
            <Link href={`/${lang}/settings`} className="group block">
              <Card className="card-elevated h-full rounded-2xl border-border/25 transition-all group-hover:-translate-y-0.5 group-hover:border-primary/45">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">{p.apiKeys}</CardTitle>
                  <ArrowUpRight className="size-3.5 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
                </CardHeader>
                <CardContent>
                  <p className="font-wide text-3xl tabular-nums text-primary">{user._count.apiKeys}</p>
                </CardContent>
              </Card>
            </Link>
          </div>
          <Card className="card-elevated rounded-2xl border-border/25">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <GithubIcon className="size-3.5 text-foreground" />
                {p.github}
              </CardTitle>
              <Badge variant={user.githubUsername ? "success" : "muted"}>
                {user.githubUsername ? p.githubLinked : p.githubNot}
              </Badge>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-2">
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
