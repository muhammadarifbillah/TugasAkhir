import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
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
      <nav className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href={`/${lang}/studio/${projectId}`} className="hover:text-foreground">
          {activity.back}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate">{activity.title}</span>
      </nav>

      <div className="mt-4">
        <h1 className="text-2xl font-semibold">{activity.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{activity.subtitle}</p>
        <p className="mt-2 text-xs text-muted-foreground">{activity.note}</p>
      </div>

      {logs.length === 0 ? (
        <p className="mt-6 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
          {activity.empty}
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-border rounded-lg border border-border bg-card">
          {logs.map((log) => {
            const details = summarizeDetails(log.details);
            return (
              <li key={log.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium">
                    {actionLabels[log.action] ?? log.action}
                  </span>
                  <time
                    dateTime={log.createdAt.toISOString()}
                    className="text-xs text-muted-foreground"
                  >
                    {log.createdAt.toLocaleString(lang)}
                  </time>
                </div>
                {details.length > 0 ? (
                  <p className="mt-1 text-xs text-muted-foreground">{details.join(" · ")}</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
