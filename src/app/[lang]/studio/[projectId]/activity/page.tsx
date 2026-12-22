import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { PixelEmpty } from "@/components/pixel/pixel-empty";
import { PixelPageHead } from "@/components/pixel/pixel-page-head";
import {
  ActivityFeed,
  type ActivityDetailItem,
  type SerializedActivityLog,
} from "@/components/studio/activity-feed";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";
import { ownedProjectName } from "@/lib/project-title";

interface ActivityPageProps {
  params: Promise<{ lang: string; projectId: string }>;
}

export async function generateMetadata({ params }: ActivityPageProps): Promise<Metadata> {
  const { lang, projectId } = await params;
  const dict = await getDictionary(lang as Locale);
  return { title: pageTitle(dict.app.name, await ownedProjectName(projectId), dict.studio.activity.title) };
}

const MAX_DETAIL_KEYS = 4;
const MAX_DETAIL_LENGTH = 72;

function safeHttpsUrl(raw: string): string | undefined {
  if (!raw.startsWith("https://")) return undefined;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}

/** Turns a JSON `details` value into human-readable key/value items, never a raw dump. */
function serializeDetails(details: unknown): ActivityDetailItem[] {
  if (!details || typeof details !== "object" || Array.isArray(details)) return [];
  return Object.entries(details as Record<string, unknown>)
    .filter(([key]) => key !== "projectId")
    .slice(0, MAX_DETAIL_KEYS)
    .map(([key, value]) => {
      let text: string;
      let href: string | undefined;
      if (Array.isArray(value)) {
        text = value.map((v) => (typeof v === "string" ? v : JSON.stringify(v))).join(", ");
      } else if (typeof value === "string") {
        text = value;
        href = safeHttpsUrl(value);
      } else {
        text = JSON.stringify(value);
      }
      const short = text.length > MAX_DETAIL_LENGTH ? `${text.slice(0, MAX_DETAIL_LENGTH)}...` : text;
      return { key, value: short, href };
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

  const serializedLogs: SerializedActivityLog[] = logs.map((log) => ({
    id: log.id,
    action: log.action,
    label: actionLabels[log.action] ?? log.action,
    timestampIso: log.createdAt.toISOString(),
    timestampDisplay: log.createdAt.toLocaleString(lang),
    details: serializeDetails(log.details),
  }));

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <nav className="inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-1 text-xs text-muted-foreground border-[var(--border-strong)]">
        <Link href={`/${lang}/studio/${projectId}`} className="-my-1 inline-flex min-h-6 items-center hover:text-foreground">
          {activity.back}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-foreground">{activity.title}</span>
      </nav>

      <div className="mt-4">
        <PixelPageHead bar={project.name} title={activity.title} lede={activity.subtitle} icon="scanner">
          <p className="mt-2 text-xs text-muted-foreground">{activity.note}</p>
        </PixelPageHead>
      </div>

      {serializedLogs.length === 0 ? (
        <PixelEmpty icon="scanner" text={activity.empty} next={activity.emptyNext} className="mt-6" />
      ) : (
        <ActivityFeed logs={serializedLogs} labels={activity} />
      )}
    </div>
  );
}
