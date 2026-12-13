import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Activity } from "lucide-react";
import { auth } from "@/auth";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";

interface ActivityPageProps {
  params: Promise<{ lang: string; projectId: string }>;
}

const MAX_DETAIL_KEYS = 3;
const MAX_DETAIL_LENGTH = 60;

/** Turns a JSON `details` value into short `key: value` lines, never a raw dump. */
function summarizeDetails(details: unknown): string[] {
  if (!details || typeof details !== "object" || Array.isArray(details)) return [];
  return Object.entries(details as Record<string, unknown>)
    .filter(([key]) => key !== "projectId")
    .slice(0, MAX_DETAIL_KEYS)
    .map(([key, value]) => {
      const text = typeof value === "string" ? value : JSON.stringify(value);
      const short = text.length > MAX_DETAIL_LENGTH ? `${text.slice(0, MAX_DETAIL_LENGTH)}…` : text;
      return `${key}: ${short}`;
    });
}

export default async function ActivityPage(props: ActivityPageProps) {
  const { lang, projectId } = await props.params;
  const dict = await getDictionary(lang as Locale);
  const session = await auth();
  if (!session?.user?.id) redirect(`/${lang}/login`);

  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project || project.userId !== session.user.id) notFound();

  const logs = await prisma.auditLog.findMany({
    where: {
      userId: session.user.id,
      details: { path: ["projectId"], equals: projectId },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const activity = dict.studio.activity;
  const actionLabels = activity.actions as Record<string, string>;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <nav className="inline-flex items-center gap-2 rounded-full border border-[#3B507D]/32 bg-card px-3.5 py-1 text-xs text-muted-foreground dark:border-[#E0C58E]/28">
        <Link href={`/${lang}/studio/${projectId}`} className="hover:text-foreground">
          {activity.back}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-foreground">{activity.title}</span>
      </nav>

      <div className="fuse-framed-shell mt-4 border-[#7A5A22]/52 bg-[#E0C58E] p-[3px] shadow-[0_2px_4px_rgb(17_34_80/0.08),0_16px_32px_-18px_rgb(17_34_80/0.28)] dark:border-[#F0DCAD]/55 dark:bg-[linear-gradient(135deg,#F0DCAD_0%,#E0C58E_48%,#7A5A22_100%)] dark:p-[2px]">
        <div className="fuse-framed-inner rounded-[11px] border-[#7A5A22]/40 bg-[#112250] bg-[linear-gradient(135deg,#112250_0%,#1C3163_75%,#3B507D_100%)] p-6 text-[#FCF9F5] dark:rounded-[12px] dark:border-[#0A1533]/70 dark:bg-[#112250] dark:bg-[linear-gradient(135deg,#3B507D_0%,#1C3163_46%,#0A1533_100%)]">
          <h1 className="display-type text-2xl text-[#FCF9F5] sm:text-3xl">{activity.title}</h1>
          <p className="mt-1.5 text-sm text-[#F5F0EA]">{activity.subtitle}</p>
          <p className="mt-2 text-xs text-[#B9C3D8]">{activity.note}</p>
        </div>
      </div>

      {logs.length === 0 ? (
        <EmptyState icon={Activity} description={activity.empty} className="mt-6" />
      ) : (
        <ul className="card-elevated mt-6 divide-y divide-[#3B507D]/18 overflow-hidden rounded-[14px] border border-[#3B507D]/36 bg-card dark:divide-[#E0C58E]/20 dark:border-[#E0C58E]/75">
          {logs.map((log) => {
            const details = summarizeDetails(log.details);
            return (
              <li key={log.id} className="p-4 transition-colors hover:bg-muted/25">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="font-mono text-[11px]">
                      {log.action}
                    </Badge>
                    <span className="text-sm font-medium text-foreground">
                      {actionLabels[log.action] ?? log.action}
                    </span>
                  </div>
                  <time
                    dateTime={log.createdAt.toISOString()}
                    className="font-mono text-xs tabular-nums text-muted-foreground"
                  >
                    {log.createdAt.toLocaleString(lang)}
                  </time>
                </div>
                {details.length > 0 ? (
                  <p className="mt-1.5 font-mono text-xs text-muted-foreground">{details.join(" · ")}</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
