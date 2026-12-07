import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { auth } from "@/auth";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";

interface AuditPageProps {
  params: Promise<{ lang: string }>;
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
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link
        href={`/${lang}/settings`}
        className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-border/25 bg-card px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" /> {dict.audit.back}
      </Link>

      <div className="mb-5 flex items-start gap-3.5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#0A1533] text-[#F0DCAD] dark:bg-[#1C3163]">
          <ShieldCheck className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="display-type text-2xl">{dict.audit.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{dict.audit.subtitle}</p>
        </div>
      </div>
      <div className="satin-foil-rule mb-6 w-full" aria-hidden="true" />

      <Card className="card-elevated rounded-2xl border-border/25">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-base">{dict.audit.recent}</CardTitle>
          <Badge variant="outline" className="font-mono tabular-nums">
            {logs.length}
          </Badge>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <EmptyState icon={ShieldCheck} description={dict.audit.empty} className="border-0 py-8" />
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
