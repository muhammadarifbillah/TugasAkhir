import Link from "next/link";
import { ArrowLeft, ChevronRight, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDictionary, type Locale } from "@/lib/i18n";

const TYPES = ["users", "projects", "audit"] as const;
type ExportType = (typeof TYPES)[number];

export default async function AdminExportPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  const sp = (await searchParams) ?? {};
  const type = typeof sp.type === "string" ? sp.type : "";
  const labels: Record<ExportType, string> = {
    users: dict.admin.users,
    projects: dict.admin.projects,
    audit: dict.admin.audit,
  };
  if (!TYPES.includes(type as ExportType)) {
    return (
      <div className="max-w-xl space-y-3">
        <h1 className="text-xl font-semibold">{dict.admin.exportCsv}</h1>
        <ul className="admin-card divide-y">
          {TYPES.map((item) => (
            <li key={item}>
              <Link
                href={`/${lang}/admin/export?type=${item}`}
                className="flex items-center justify-between px-4 py-3 text-sm hover:bg-muted/50"
              >
                {labels[item]}
                <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const exportType = type as ExportType;
  const hidden = Object.entries(sp).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string" && entry[1] !== "",
  );

  return (
    <div className="max-w-xl space-y-4">
      <header className="space-y-1">
        <Link
          href={`/${lang}/admin/${exportType}`}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          {dict.admin.exportCancel}
        </Link>
        <h1 className="text-xl font-semibold">
          {dict.admin.exportConfirmTitle.replace("{type}", labels[exportType])}
        </h1>
        <p className="text-sm text-muted-foreground">{dict.admin.exportConfirmBody}</p>
      </header>

      <form
        method="post"
        action={`/${lang}/admin/export/download`}
        className="admin-card space-y-3 p-4"
      >
        {hidden.map(([key, value]) => (
          <input key={key} type="hidden" name={key} value={value} />
        ))}

        <label htmlFor="reason" className="block text-sm font-medium">
          {dict.admin.exportReason}
        </label>
        <textarea
          id="reason"
          name="reason"
          rows={3}
          required
          minLength={8}
          maxLength={500}
          placeholder={dict.admin.exportReasonPlaceholder}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
        />
        {sp.error === "reason" && (
          <p role="alert" className="text-xs text-destructive">
            {dict.admin.exportReasonRequired}
          </p>
        )}

        <p className="text-xs text-muted-foreground">{dict.admin.exportLimit}</p>
        <p className="text-xs text-muted-foreground">{dict.admin.exportRetention}</p>

        <div className="flex items-center gap-2 pt-1">
          <Button type="submit" size="sm">
            <Download aria-hidden="true" className="size-3.5" />
            {dict.admin.exportDownload}
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href={`/${lang}/admin/${exportType}`} className="text-muted-foreground">
              {dict.admin.reset}
            </Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
