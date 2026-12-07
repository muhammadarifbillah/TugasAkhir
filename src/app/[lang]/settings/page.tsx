import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Database, History, ShieldCheck } from "lucide-react";
import { auth, githubConfigured } from "@/auth";
import { Corak } from "@/components/landing/corak";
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
      <div className="fuse-atelier-deck mb-6 overflow-hidden rounded-[1.5rem] border">
        <div className="relative px-6 py-6 md:px-8">
          <Corak variant="lipat" base={false} className="pointer-events-none absolute inset-0 opacity-40 dark:opacity-55" />
          <div className="relative">
            <h1 className="display-type text-2xl text-foreground sm:text-3xl">{dict.settings.title}</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">{dict.settings.aiModelsSubtitle}</p>
          </div>
        </div>
        <div className="satin-foil-rule w-full" aria-hidden="true" />
        <div className="satin-plinth grid gap-2.5 p-4 sm:grid-cols-3">
          <Link
            href={`/${lang}/settings/audit`}
            className="group flex items-center gap-3 rounded-xl border border-border/25 bg-card/90 px-4 py-3 text-sm font-medium transition-all hover:-translate-y-0.5 hover:border-primary/45"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#112250] text-[#E0C58E] dark:bg-[#1C3163] dark:text-[#F0DCAD]">
              <ShieldCheck className="size-4" aria-hidden="true" />
            </span>
            <span className="truncate">{dict.audit.title}</span>
            <ChevronRight className="ms-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
          </Link>
          <Link
            href={`/${lang}/settings/databases`}
            className="group flex items-center gap-3 rounded-xl border border-border/25 bg-card/90 px-4 py-3 text-sm font-medium transition-all hover:-translate-y-0.5 hover:border-primary/45"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#112250] text-[#E0C58E] dark:bg-[#1C3163] dark:text-[#F0DCAD]">
              <Database className="size-4" aria-hidden="true" />
            </span>
            <span className="truncate">{dict.databases.title}</span>
            <ChevronRight className="ms-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
          </Link>
          <Link
            href={`/${lang}/settings/history`}
            className="group flex items-center gap-3 rounded-xl border border-border/25 bg-card/90 px-4 py-3 text-sm font-medium transition-all hover:-translate-y-0.5 hover:border-primary/45"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#112250] text-[#E0C58E] dark:bg-[#1C3163] dark:text-[#F0DCAD]">
              <History className="size-4" aria-hidden="true" />
            </span>
            <span className="truncate">{dict.history.title}</span>
            <ChevronRight className="ms-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
          </Link>
        </div>
        <div className="stage-ramp h-[2px] w-full" aria-hidden="true" />
      </div>

      <div className="mb-6 flex flex-col gap-6">
        <Card className="card-elevated rounded-2xl border-border/25">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <GithubIcon className="size-4" /> {dict.settings.githubTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 text-sm">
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
                <p className="text-xs text-muted-foreground">{dict.settings.githubNotLinked}</p>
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