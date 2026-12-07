import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Database } from "lucide-react";
import { auth } from "@/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DatabaseList, type DatabaseRow } from "@/components/settings/database-list";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";

interface DatabasesPageProps {
  params: Promise<{ lang: string }>;
}

export default async function DatabasesPage({ params }: DatabasesPageProps) {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  const session = await auth();
  if (!session?.user?.id) redirect(`/${lang}/login`);

  const projects = await prisma.project.findMany({
    where: { userId: session.user.id },
    select: { id: true, name: true, database: true },
  });

  const rows: DatabaseRow[] = [];
  for (const project of projects) {
    const db = project.database as Record<string, unknown> | null;
    if (!db || typeof db.service !== "string") continue;
    rows.push({
      projectId: project.id,
      projectName: project.name,
      service: db.service,
      hostPort: Number(db.hostPort ?? 0),
      status: String(db.status ?? "ready"),
    });
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link
        href={`/${lang}/settings`}
        className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-border/25 bg-card px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" /> {dict.databases.back}
      </Link>

      <div className="mb-5 flex items-start gap-3.5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#0A1533] text-[#F0DCAD] dark:bg-[#1C3163]">
          <Database className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="display-type text-2xl">{dict.databases.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{dict.databases.subtitle}</p>
        </div>
      </div>
      <div className="satin-foil-rule mb-6 w-full" aria-hidden="true" />

      <Card className="card-elevated rounded-2xl border-border/25">
        <CardHeader>
          <CardTitle className="text-base">{dict.databases.provisioned}</CardTitle>
        </CardHeader>
        <CardContent>
          <DatabaseList
            rows={rows}
            labels={{
              empty: dict.databases.empty,
              delete: dict.databases.delete,
              failed: dict.databases.deleteFailed,
              networkError: dict.studio.networkError,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
