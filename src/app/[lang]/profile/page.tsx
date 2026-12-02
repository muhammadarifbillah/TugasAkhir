import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  const fields = [
    { label: p.name, value: user.name ?? p.noName },
    { label: p.email, value: user.email ?? "—" },
    { label: p.username, value: user.username ?? "—" },
    { label: p.role, value: user.role },
    { label: p.joined, value: user.createdAt.toLocaleDateString(lang) },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{p.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{p.subtitle}</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href={`/${lang}/settings`}>{p.editSettings}</Link>
        </Button>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">{p.name}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="divide-y divide-border">
            {fields.map((field) => (
              <div key={field.label} className="flex items-center justify-between gap-4 py-2 text-sm">
                <dt className="text-muted-foreground">{field.label}</dt>
                <dd className="text-end font-medium">{field.value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-xs font-medium text-muted-foreground">{p.projects}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{user._count.projects}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-xs font-medium text-muted-foreground">{p.apiKeys}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{user._count.apiKeys}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-xs font-medium text-muted-foreground">{p.github}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-medium">
              {user.githubUsername ? p.githubLinked : p.githubNot}
            </p>
            {user.githubUsername ? (
              <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
                @{user.githubUsername}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
