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
      <div className="fuse-framed-shell border-[#7A5A22]/52 bg-[#E0C58E] p-[3px] shadow-[0_2px_4px_rgb(17_34_80/0.08),0_16px_32px_-18px_rgb(17_34_80/0.28)] dark:border-[#F0DCAD]/55 dark:bg-[linear-gradient(135deg,#F0DCAD_0%,#E0C58E_48%,#7A5A22_100%)] dark:p-[2px] dark:shadow-[0_20px_42px_-20px_rgb(10_21_51/0.92)]">
        <div className="fuse-framed-inner flex flex-col gap-5 rounded-[11px] border-[#7A5A22]/40 bg-[#112250] bg-[linear-gradient(135deg,#112250_0%,#1C3163_75%,#3B507D_100%)] p-6 text-[#FCF9F5] sm:flex-row sm:items-center sm:justify-between sm:p-8 dark:rounded-[12px] dark:border-[#0A1533]/70 dark:bg-[#112250] dark:bg-[linear-gradient(135deg,#3B507D_0%,#1C3163_45%,#0A1533_100%)]">
          <div className="flex items-center gap-4">
            <span
              aria-hidden="true"
              className="font-wide flex size-14 shrink-0 items-center justify-center rounded-xl border border-[#F0DCAD]/60 bg-[#E0C58E] text-xl text-[#0A1533] shadow-[0_8px_18px_-10px_rgb(10_21_51/0.65)]"
            >
              {monogram}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="display-type text-2xl text-[#FCF9F5]">{p.title}</h1>
                <Badge variant="outline" className="border-[#E0C58E]/65 bg-[#112250]/85 font-mono text-[11px] uppercase tracking-wider text-[#E0C58E]">
                  {user.role}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-[#F5F0EA]">{p.subtitle}</p>
            </div>
          </div>
          <Button asChild size="sm" className="shrink-0 bg-[#E0C58E] text-[#0A1533] shadow-[0_8px_18px_-10px_rgb(10_21_51/0.65)] hover:bg-[#F0DCAD]">
            <Link href={`/${lang}/settings`}>{p.editSettings}</Link>
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.35fr_0.9fr] lg:items-start">
        <Card>
          <div className="h-[3px] w-full bg-[linear-gradient(90deg,#3B507D_0%,#E0C58E_50%,#3B507D_100%)]" aria-hidden="true" />
          <CardContent className="pt-5">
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
              <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:border-[#112250] dark:group-hover:border-[#E0C58E]">
                <CardHeader className="flex flex-row items-center justify-between border-b-2 border-[#E0C58E] bg-[#3B507D] py-3 text-[#FCF9F5] dark:border-[#E0C58E] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
                  <CardTitle className="text-xs font-semibold uppercase tracking-[0.12em] text-[#FCF9F5]">{p.projects}</CardTitle>
                  <ArrowUpRight className="size-3.5 text-[#E0C58E] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                </CardHeader>
                <CardContent className="pt-4 dark:bg-[linear-gradient(165deg,#1C3163_0%,#112250_55%,#0A1533_100%)]">
                  <p className="font-wide text-3xl tabular-nums text-primary dark:text-[#F0DCAD]">{user._count.projects}</p>
                </CardContent>
              </Card>
            </Link>
            <Link href={`/${lang}/settings`} className="group block">
              <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:border-[#112250] dark:group-hover:border-[#E0C58E]">
                <CardHeader className="flex flex-row items-center justify-between border-b-2 border-[#E0C58E] bg-[#3B507D] py-3 text-[#FCF9F5] dark:border-[#E0C58E] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
                  <CardTitle className="text-xs font-semibold uppercase tracking-[0.12em] text-[#FCF9F5]">{p.apiKeys}</CardTitle>
                  <ArrowUpRight className="size-3.5 text-[#E0C58E] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                </CardHeader>
                <CardContent className="pt-4 dark:bg-[linear-gradient(165deg,#1C3163_0%,#112250_55%,#0A1533_100%)]">
                  <p className="font-wide text-3xl tabular-nums text-primary dark:text-[#F0DCAD]">{user._count.apiKeys}</p>
                </CardContent>
              </Card>
            </Link>
          </div>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between border-b-2 border-[#E0C58E] bg-[#3B507D] pb-3.5 text-[#FCF9F5] dark:border-[#E0C58E] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
              <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#FCF9F5]">
                <GithubIcon className="size-3.5 text-[#E0C58E]" />
                {p.github}
              </CardTitle>
              <span className="rounded-md bg-[#FCF9F5] p-0.5 dark:bg-[#0A1533]">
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
