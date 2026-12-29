import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { auth } from "@/auth";
import { Hallmark } from "@/components/landing/hallmark";
import { PixelEmpty } from "@/components/pixel/pixel-empty";
import { PixelPageHead } from "@/components/pixel/pixel-page-head";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { CHECK_PROMPT } from "@/lib/chat-display";
import { fmt } from "@/lib/format";
import { pageTitle } from "@/lib/page-title";

interface HistoryPageProps {
  params: Promise<{ lang: string }>;
}

export async function generateMetadata({ params }: HistoryPageProps): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  return { title: pageTitle(dict.app.name, dict.history.title) };
}

/** Read-only view of every project and its stage/session history. */
export default async function HistoryPage({ params }: HistoryPageProps) {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  const session = await auth();
  if (!session?.user?.id) redirect(`/${lang}/login`);

  const projects = await prisma.project.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      name: true,
      status: true,
      currentVersion: true,
      createdAt: true,
      projectStages: {
        orderBy: { stage: { orderIndex: "asc" } },
        select: {
          id: true,
          status: true,
          completedAt: true,
          stage: { select: { code: true } },
          chats: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              createdAt: true,
              _count: { select: { messages: true } },
              // The last thing the user said; a check of Stage 1 is written by the app.
              messages: {
                where: { role: "user", NOT: { content: { startsWith: CHECK_PROMPT } } },
                orderBy: { createdAt: "desc" },
                take: 1,
                select: { createdAt: true },
              },
            },
          },
        },
      },
    },
  });
  const checks = await prisma.message.groupBy({
    by: ["chatId"],
    where: { role: "user", content: { startsWith: CHECK_PROMPT }, chat: { userId: session.user.id } },
    _count: true,
  });
  /** Each check is a prompt and its reply. */
  const checkMessages = new Map(checks.map(({ chatId, _count }) => [chatId, 2 * _count]));

  const stageName = (code: string) => (dict.stages as Record<string, { name: string }>)[code]?.name ?? code;
  const date = (value: Date) =>
    new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short" }).format(value);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link
        href={`/${lang}/settings`}
        className="mb-5 inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/55 hover:text-foreground border-[var(--border-strong)]"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" /> {dict.history.back}
      </Link>

      <div className="mb-6">
        <PixelPageHead bar={dict.settings.title} title={dict.history.title} lede={dict.history.subtitle} icon="file" />
      </div>

      {projects.length === 0 ? (
        <PixelEmpty icon="file" text={dict.history.empty} next={dict.history.emptyNext} />
      ) : (
        <div className="space-y-4">
          {projects.map((project) => {
            const status =
              project.status === "completed"
                ? { variant: "success" as const, text: dict.dashboard.statusCompleted }
                : project.status === "draft"
                  ? { variant: "muted" as const, text: dict.dashboard.statusDraft }
                  : { variant: "default" as const, text: dict.dashboard.statusInProgress };
            const done = project.projectStages.filter((s) => s.status === "completed").length;
            const sessions = project.projectStages
              .flatMap((stage) => stage.chats.map((chat) => ({ chat, stage, count: chat._count.messages - (checkMessages.get(chat.id) ?? 0) })))
              .filter(({ count }) => count > 0)
              .sort(
                (a, b) =>
                  (b.chat.messages[0]?.createdAt ?? b.chat.createdAt).getTime() -
                  (a.chat.messages[0]?.createdAt ?? a.chat.createdAt).getTime(),
              );
            return (
              <Card key={project.id}>
                <CardHeader className="fuse-card-header pb-3.5">
                  <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                    <span className="min-w-0 truncate">{project.name}</span>
                    <span className="rounded-md p-0.5 bg-background">
                      <Badge variant={status.variant}>{status.text}</Badge>
                    </span>
                    <Badge variant="outline" className="border-[var(--border-strong)] bg-card font-mono text-[11px] tabular-nums text-[var(--accent-ink)]">
                      {project.currentVersion}
                    </Badge>
                    <span className="ms-auto text-xs font-normal tabular-nums text-[var(--accent-ink)]">
                      {dict.history.createdAt}: {date(project.createdAt)}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pt-4 text-sm">
                  <div>
                    <p className="mb-2 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground tabular-nums">
                      {dict.history.stages} ({done}/{project.projectStages.length})
                    </p>
                    <ul className="grid gap-1.5 sm:grid-cols-2">
                      {project.projectStages.map((stage, idx) => (
                        <li
                          key={stage.id}
                          className="flex items-center gap-2 rounded-lg border border-border/20 bg-muted/25 px-2.5 py-1.5 text-xs"
                        >
                          <Hallmark stage={((idx % 5) + 1) as 1 | 2 | 3 | 4 | 5} className="size-3.5 shrink-0" />
                          <span
                            className={`size-1.5 shrink-0 rounded-full ${
                              stage.status === "completed" ? "bg-success" : "bg-muted-foreground/40"
                            }`}
                            aria-hidden="true"
                          />
                          <Link
                            href={`/${lang}/studio/${project.id}/${stage.stage.code}`}
                            className="truncate font-medium hover:text-primary hover:underline"
                          >
                            {stageName(stage.stage.code)}
                          </Link>
                          {stage.completedAt && (
                            <span className="ms-auto shrink-0 tabular-nums text-muted-foreground">
                              {date(stage.completedAt)}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="satin-foil-rule w-full" aria-hidden="true" />

                  <div>
                    <p className="mb-1.5 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                      {dict.history.chatSessions}
                    </p>
                    {sessions.length === 0 ? (
                      <p className="text-xs text-muted-foreground">{dict.history.noChatSessions}</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {sessions.map(({ chat, stage, count }) => (
                          <li key={chat.id} className="flex items-center gap-2 text-xs">
                            <Link
                              href={`/${lang}/studio/${project.id}/${stage.stage.code}`}
                              className="truncate font-medium hover:text-primary hover:underline"
                            >
                              {stageName(stage.stage.code)}
                            </Link>
                            <span className="shrink-0 tabular-nums text-muted-foreground">
                              {fmt(dict.history.messageCount, { count })}
                            </span>
                            <span className="ms-auto shrink-0 tabular-nums text-muted-foreground">
                              {date(chat.messages[0]?.createdAt ?? chat.createdAt)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="pt-1">
                    <Link
                      href={`/${lang}/studio/${project.id}/${project.projectStages[0]?.stage.code ?? "analysis"}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      {dict.history.open}
                      <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
