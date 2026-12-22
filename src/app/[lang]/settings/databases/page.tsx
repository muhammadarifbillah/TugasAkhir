import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { PixelPageHead } from "@/components/pixel/pixel-page-head";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DatabaseList, type DatabaseRow } from "@/components/settings/database-list";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";

interface DatabasesPageProps {
  params: Promise<{ lang: string }>;
}

export async function generateMetadata({ params }: DatabasesPageProps): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  return { title: pageTitle(dict.app.name, dict.databases.title) };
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
        className="mb-5 inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/55 hover:text-foreground border-[var(--border-strong)]"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" /> {dict.databases.back}
      </Link>

      <div className="mb-6">
        <PixelPageHead bar={dict.settings.title} title={dict.databases.title} lede={dict.databases.subtitle} icon="terminal" />
      </div>

      <Card>
        <CardHeader className="fuse-card-header pb-4">
          <CardTitle className="text-base">{dict.databases.provisioned}</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <DatabaseList
            rows={rows}
            labels={{
              empty: dict.databases.empty,
              emptyNext: dict.databases.emptyNext,
              delete: dict.databases.delete,
              deleteTitle: dict.databases.deleteTitle,
              deleteDesc: dict.databases.deleteDesc,
              cancel: dict.databases.cancel,
              close: dict.common.close,
              failed: dict.databases.deleteFailed,
              networkError: dict.studio.networkError,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
