import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowUpRight, History } from "lucide-react";
import { auth } from "@/auth";
import { Hallmark } from "@/components/landing/hallmark";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { fmt } from "@/lib/format";

interface HistoryPageProps {
  params: Promise<{ lang: string }>;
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
          stage: { select: { code: true, name: true } },
          chats: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              createdAt: true,
              _count: { select: { messages: true } },
              messages: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
            },
          },
        },
      },
      revisions: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          version: true,
          revisionSummary: true,
          status: true,
          createdAt: true,
        },
      },
    },
  });

  const date = (value: Date) =>
    new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short" }).format(value);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link
        href={`/${lang}/settings`}
        className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-[#3B507D]/32 bg-card px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-[#112250] hover:text-foreground dark:border-[#E0C58E]/28"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" /> {dict.history.back}
      </Link>

      <div className="mb-5 flex items-start gap-3.5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-[#E0C58E]/50 bg-[#112250] text-[#E0C58E] dark:bg-[#E0C58E] dark:text-[#0A1533]">
          <History className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="display-type text-2xl">{dict.history.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{dict.history.subtitle}</p>
        </div>
      </div>
      <div className="satin-foil-rule mb-6 w-full" aria-hidden="true" />

      {projects.length === 0 ? (
        <EmptyState icon={History} description={dict.history.empty} />
      ) : (
        <div className="space-y-4">
          {projects.map((project) => {
            const status =
              project.status === "completed"
                ? { variant: "success" as const, text: dict.dashboard.statusCompleted }
                : project.status === "in_revision"
                  ? { variant: "warning" as const, text: dict.dashboard.statusInRevision }
                  : project.status === "draft"
                    ? { variant: "muted" as const, text: dict.dashboard.statusDraft }
                    : { variant: "default" as const, text: dict.dashboard.statusInProgress };
            const done = project.projectStages.filter((s) => s.status === "completed").length;
            const sessions = project.projectStages
              .flatMap((stage) => stage.chats.map((chat) => ({ chat, stage })))
              .sort(
                (a, b) =>
                  (b.chat.messages[0]?.createdAt ?? b.chat.createdAt).getTime() -
                  (a.chat.messages[0]?.createdAt ?? a.chat.createdAt).getTime(),
              );
            return (
              <Card key={project.id}>
                <CardHeader className="border-b-2 border-[#E0C58E] bg-[#3B507D] pb-3.5 text-[#FCF9F5] dark:border-[#E0C58E] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
                  <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                    <span className="min-w-0 truncate">{project.name}</span>
                    <span className="rounded-md bg-[#FCF9F5] p-0.5 dark:bg-[#0A1533]">
                      <Badge variant={status.variant}>{status.text}</Badge>
                    </span>
                    <Badge variant="outline" className="border-[#E0C58E]/50 bg-[#112250] font-mono text-[11px] tabular-nums text-[#F0DCAD]">
                      {project.currentVersion}
                    </Badge>
                    <span className="ms-auto text-xs font-normal tabular-nums text-[#F0DCAD]">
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
                            {stage.stage.name}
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
                      {dict.history.revisions}
                    </p>
                    {project.revisions.length === 0 ? (
                      <p className="text-xs text-muted-foreground">{dict.history.noRevisions}</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {project.revisions.map((revision) => (
                          <li key={revision.id} className="flex items-center gap-2 text-xs">
                            <Badge variant="outline" className="font-mono text-[11px] tabular-nums">{revision.version}</Badge>
                            <span className="min-w-0 truncate">{revision.revisionSummary}</span>
                            <span className="ms-auto shrink-0 tabular-nums text-muted-foreground">
                              {date(revision.createdAt)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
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
                        {sessions.map(({ chat, stage }) => (
                          <li key={chat.id} className="flex items-center gap-2 text-xs">
                            <Link
                              href={`/${lang}/studio/${project.id}/${stage.stage.code}`}
                              className="truncate font-medium hover:text-primary hover:underline"
                            >
                              {stage.stage.name}
                            </Link>
                            <span className="shrink-0 tabular-nums text-muted-foreground">
                              {fmt(dict.history.messageCount, { count: chat._count.messages })}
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
