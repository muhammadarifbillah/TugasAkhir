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
        className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-[#3B507D]/32 bg-card px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-[#112250] hover:text-foreground dark:border-[#E0C58E]/28"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" /> {dict.databases.back}
      </Link>

      <div className="mb-5 flex items-start gap-3.5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-[#E0C58E]/50 bg-[#112250] text-[#E0C58E] dark:bg-[#E0C58E] dark:text-[#0A1533]">
          <Database className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="display-type text-2xl">{dict.databases.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{dict.databases.subtitle}</p>
        </div>
      </div>
      <div className="satin-foil-rule mb-6 w-full" aria-hidden="true" />

      <Card>
        <CardHeader className="border-b-2 border-[#E0C58E] bg-[#3B507D] pb-4 text-[#FCF9F5] dark:border-[#E0C58E] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
          <CardTitle className="text-base">{dict.databases.provisioned}</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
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
