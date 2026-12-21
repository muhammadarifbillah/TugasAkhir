import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Activity } from "lucide-react";
import { auth } from "@/auth";
import {
  ActivityFeed,
  type ActivityDetailItem,
  type SerializedActivityLog,
} from "@/components/studio/activity-feed";
import { EmptyState } from "@/components/ui/empty-state";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";

interface ActivityPageProps {
  params: Promise<{ lang: string; projectId: string }>;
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
        <Link href={`/${lang}/studio/${projectId}`} className="hover:text-foreground">
          {activity.back}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-foreground">{activity.title}</span>
      </nav>

      <div className="fuse-hero-banner mt-4 p-6 sm:p-7">
        <h1 className="display-type text-2xl text-[#F4F7FC] sm:text-3xl">{activity.title}</h1>
        <p className="mt-1.5 text-sm text-[#F4F7FC]">{activity.subtitle}</p>
        <p className="mt-2 text-xs text-[#9FB3D4]">{activity.note}</p>
      </div>

      {serializedLogs.length === 0 ? (
        <EmptyState icon={Activity} description={activity.empty} className="mt-6" />
      ) : (
        <ActivityFeed logs={serializedLogs} labels={activity} />
      )}
    </div>
  );
}
