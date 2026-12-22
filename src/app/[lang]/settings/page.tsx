import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Database, History, ShieldCheck } from "lucide-react";
import { auth, githubConfigured } from "@/auth";
import { HeroBannerBackdrop } from "@/components/hero-banner-backdrop";
import { Corak } from "@/components/landing/corak";
import { AppearanceCard } from "@/components/settings/appearance-card";
import { ByokManager } from "@/components/settings/byok-manager";
import { GithubActions } from "@/components/settings/github-actions";
import { UsageCard } from "@/components/settings/usage-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GithubIcon } from "@/components/ui/github-icon";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";

interface SettingsProps {
  params: Promise<{ lang: string }>;
}

export default async function SettingsPage({ params }: SettingsProps) {
  const { lang } = await params;
  const locale = lang as Locale;
  const dict = await getDictionary(locale);
  const session = await auth();
  if (!session?.user?.id) redirect(`/${lang}/login`);

  const [providers, apiKeys, models, user] = await Promise.all([
    prisma.modelProvider.findMany({ orderBy: { code: "asc" } }),
    prisma.userApiKey.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        providerCode: true,
        keyMasked: true,
        label: true,
        baseUrl: true,
        isActive: true,
        createdAt: true,
      },
    }),
    prisma.userModel.findMany({
      where: { userId: session.user.id },
      include: { provider: true, apiKey: { select: { keyMasked: true, providerCode: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { githubUsername: true, githubAvatarUrl: true },
    }),
  ]);

  // Token usage is aggregated in SQL — never load every message into memory.
  // Chat usage lives in Message.promptMeta; Design Studio and stack picks live
  // in AiUsage, so both sources are folded into one daily series.
  const usageRows = await prisma.$queryRaw<
    { day: Date; prompt: number | null; completion: number | null }[]
  >`
    SELECT day,
           SUM(prompt)::int AS prompt,
           SUM(completion)::int AS completion
    FROM (
      SELECT date_trunc('day', m."createdAt")::date AS day,
             COALESCE(SUM((m."promptMeta"->'usage'->>'prompt')::int), 0) AS prompt,
             COALESCE(SUM((m."promptMeta"->'usage'->>'completion')::int), 0) AS completion
      FROM messages m
      JOIN chats c ON c.id = m."chatId"
      WHERE c."userId" = ${session.user.id} AND m.role = 'assistant'
      GROUP BY date_trunc('day', m."createdAt")::date
      UNION ALL
      SELECT date_trunc('day', u."createdAt")::date AS day,
             u."promptTokens" AS prompt,
             u."completionTokens" AS completion
      FROM ai_usage u
      WHERE u."userId" = ${session.user.id}
    ) merged
    GROUP BY day
    ORDER BY day ASC
  `;

  const usageSeries = usageRows.map((row) => ({
    day: new Date(row.day).toISOString().slice(0, 10),
    prompt: Number(row.prompt ?? 0),
    completion: Number(row.completion ?? 0),
  }));

  const plan = (p: (typeof providers)[number]) => ({
    code: p.code,
    name: p.name,
    requiresKey: p.requiresKey,
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="fuse-framed-shell mb-6">
        <div className="fuse-framed-inner">
          <div
            className="fuse-hero-banner rounded-none border-0 border-b border-[#9FB3D4]/18 px-6 py-6 md:px-8"
            style={{ "--corak-accent": "#6AA8FF", "--corak-foil": "#93C0FF", "--corak-steel": "#5A76A3" } as React.CSSProperties}
          >
            <Corak variant="lipat" base={false} className="pointer-events-none absolute inset-0 opacity-65" />
            <HeroBannerBackdrop variant="settings" />
            <div className="relative z-10">
              <h1 className="display-type text-2xl text-[#F4F7FC] sm:text-3xl">{dict.settings.title}</h1>
              <p className="mt-1.5 text-sm text-[#9FB3D4]">{dict.settings.aiModelsSubtitle}</p>
            </div>
          </div>
          <div className="satin-plinth grid gap-2.5 p-4 sm:grid-cols-3">
            <Link
              href={`/${lang}/settings/audit`}
              className="group flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-card bg-[image:var(--surface-card-gradient)] px-4 py-3 text-sm font-medium text-foreground shadow-[var(--fuse-sheen,none)] transition-all hover:-translate-y-0.5 hover:border-primary/60"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-mid)] ring-1 ring-inset ring-[var(--accent-ring)] transition-transform group-hover:scale-105">
                <ShieldCheck className="size-4" aria-hidden="true" />
              </span>
              <span className="truncate">{dict.audit.title}</span>
              <ChevronRight className="ms-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
            </Link>
            <Link
              href={`/${lang}/settings/databases`}
              className="group flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-card bg-[image:var(--surface-card-gradient)] px-4 py-3 text-sm font-medium text-foreground shadow-[var(--fuse-sheen,none)] transition-all hover:-translate-y-0.5 hover:border-primary/60"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-mid)] ring-1 ring-inset ring-[var(--accent-ring)] transition-transform group-hover:scale-105">
                <Database className="size-4" aria-hidden="true" />
              </span>
              <span className="truncate">{dict.databases.title}</span>
              <ChevronRight className="ms-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
            </Link>
            <Link
              href={`/${lang}/settings/history`}
              className="group flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-card bg-[image:var(--surface-card-gradient)] px-4 py-3 text-sm font-medium text-foreground shadow-[var(--fuse-sheen,none)] transition-all hover:-translate-y-0.5 hover:border-primary/60"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-mid)] ring-1 ring-inset ring-[var(--accent-ring)] transition-transform group-hover:scale-105">
                <History className="size-4" aria-hidden="true" />
              </span>
              <span className="truncate">{dict.history.title}</span>
              <ChevronRight className="ms-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      <div className="mb-6 flex flex-col gap-6">
        <AppearanceCard
          labels={{
            title: dict.settings.themeTitle,
            description: dict.settings.themeDesc,
            dark: dict.settings.themeDark,
            darkDesc: dict.settings.themeDarkDesc,
            light: dict.settings.themeLight,
            lightDesc: dict.settings.themeLightDesc,
            system: dict.settings.themeSystem,
            systemDesc: dict.settings.themeSystemDesc,
          }}
        />
        <Card>
          <CardHeader className="fuse-card-header pb-3.5">
            <CardTitle className="flex items-center gap-2 text-base">
              <GithubIcon className="size-4 text-primary" /> {dict.settings.githubTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-4 text-sm">
            {user?.githubUsername ? (
              <>
                <div className="flex items-center gap-3">
                  {user.githubAvatarUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={user.githubAvatarUrl}
                      alt=""
                      className="size-9 rounded-full border border-border/30 object-cover"
                    />
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="success">{dict.settings.githubConnected}</Badge>
                    <span className="font-mono text-xs text-foreground">@{user.githubUsername}</span>
                  </div>
                </div>
                <GithubActions
                  dict={dict}
                  lang={lang}
                  connected
                  oauthAvailable={githubConfigured}
                />
              </>
            ) : (
              <div className="flex w-full flex-wrap items-center justify-between gap-3">
                {githubConfigured && (
                  <p className="text-xs text-muted-foreground">{dict.settings.githubNotLinked}</p>
                )}
                <GithubActions
                  dict={dict}
                  lang={lang}
                  connected={false}
                  oauthAvailable={githubConfigured}
                />
              </div>
            )}
          </CardContent>
        </Card>

        <UsageCard
          lang={lang}
          series={usageSeries}
          labels={{
            title: dict.settings.tokenUsage,
            daily: dict.settings.usageDaily,
            monthly: dict.settings.usageMonthly,
            yearly: dict.settings.usageYearly,
            prompt: dict.settings.promptTokens,
            completion: dict.settings.completionTokens,
            total: dict.settings.usageTotal,
            period: dict.settings.usagePeriod,
            empty: dict.settings.usageEmpty,
            note: dict.settings.usageNote,
          }}
        />
      </div>

      <ByokManager
        providers={providers.map(plan)}
        apiKeys={apiKeys.map((k) => ({
          id: k.id,
          providerCode: k.providerCode,
          keyMasked: k.keyMasked,
          label: k.label,
          baseUrl: k.baseUrl,
          isActive: k.isActive,
        }))}
        models={models.map((m) => ({
          id: m.id,
          providerCode: m.providerCode,
          modelName: m.modelName,
          temperature: m.temperature,
          maxTokens: m.maxTokens,
          isDefault: m.isDefault,
          apiKeyMasked: m.apiKey?.keyMasked ?? null,
        }))}
        dict={dict}
      />
    </div>
  );
}