import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { PixelEmpty } from "@/components/pixel/pixel-empty";
import { PixelPageHead } from "@/components/pixel/pixel-page-head";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";

interface AuditPageProps {
  params: Promise<{ lang: string }>;
}

export async function generateMetadata({ params }: AuditPageProps): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  return { title: pageTitle(dict.app.name, dict.audit.title) };
}

export default async function AuditPage({ params }: AuditPageProps) {
  const { lang } = await params;
  const locale = lang as Locale;
  const dict = await getDictionary(locale);
  const session = await auth();
  if (!session?.user?.id) redirect(`/${lang}/login`);

  const logs = await prisma.auditLog.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="mx-auto w-full min-w-0 max-w-4xl px-4 py-8">
      <Link
        href={`/${lang}/settings`}
        className="mb-5 inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/55 hover:text-foreground border-[var(--border-strong)]"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" /> {dict.audit.back}
      </Link>

      <div className="mb-6">
        <PixelPageHead bar={dict.settings.title} title={dict.audit.title} lede={dict.audit.subtitle} icon="shield" />
      </div>

      <Card>
        <CardHeader className="fuse-card-header flex flex-row items-center justify-between gap-2 pb-4">
          <CardTitle className="text-base">{dict.audit.recent}</CardTitle>
          <Badge variant="outline" className="border-primary/50 bg-background font-mono tabular-nums text-primary">
            {logs.length}
          </Badge>
        </CardHeader>
        <CardContent className="pt-4">
          {logs.length === 0 ? (
            <PixelEmpty icon="shield" text={dict.audit.empty} next={dict.audit.emptyNext} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead>
                  <tr className="border-b border-border/25 text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">{dict.audit.action}</th>
                    <th className="py-2 pr-3 font-medium">{dict.audit.details}</th>
                    <th className="py-2 pr-3 font-medium">{dict.audit.ip}</th>
                    <th className="py-2 font-medium">{dict.audit.time}</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => {
                    const serialized = log.details ? JSON.stringify(log.details) : null;
                    return (
                      <tr key={log.id} className="border-b border-border/20 last:border-0 odd:bg-muted/20 transition-colors hover:bg-muted/40">
                        <td className="py-2.5 pr-3">
                          <Badge variant="secondary" className="font-mono text-[11px]">
                            {log.action}
                          </Badge>
                        </td>
                        <td className="max-w-[280px] py-2.5 pr-3" title={serialized ?? undefined}>
                          <span className="line-clamp-1 font-mono text-[11px] text-muted-foreground">
                            {serialized ?? "—"}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[11px] tabular-nums text-muted-foreground">
                          {log.ipAddress ?? "—"}
                        </td>
                        <td className="whitespace-nowrap py-2.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                          {log.createdAt.toISOString().replace("T", " ").slice(0, 19)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
