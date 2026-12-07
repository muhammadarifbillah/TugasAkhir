import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n";
import { PAGE_SIZE, queryString } from "@/lib/admin-query";

/** Range text plus prev/next, all rebuilt from the current query params. */
export function Pager({
  page,
  pages,
  total,
  params,
  basePath,
  dict,
}: {
  page: number;
  pages: number;
  total: number;
  params: Record<string, string | number | undefined>;
  basePath: string;
  dict: Dictionary;
}) {
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);
  const label = dict.admin.showing
    .replace("{from}", String(from))
    .replace("{to}", String(to))
    .replace("{total}", String(total));

  const disabledClass = "pointer-events-none opacity-40";

  return (
    <nav className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground" aria-label={label}>
      <span>{label}</span>
      <span className="flex items-center gap-2">
        <Button asChild variant="outline" size="sm" className={page <= 1 ? disabledClass : undefined}>
          <Link
            href={`${basePath}?${queryString({ ...params, page: page - 1 })}`}
            aria-disabled={page <= 1}
            tabIndex={page <= 1 ? -1 : undefined}
          >
            <ChevronLeft aria-hidden="true" className="size-3.5" />
            {dict.admin.prev}
          </Link>
        </Button>
        <span className="tabular-nums">
          {dict.admin.pageOf.replace("{page}", String(page)).replace("{pages}", String(pages))}
        </span>
        <Button asChild variant="outline" size="sm" className={page >= pages ? disabledClass : undefined}>
          <Link
            href={`${basePath}?${queryString({ ...params, page: page + 1 })}`}
            aria-disabled={page >= pages}
            tabIndex={page >= pages ? -1 : undefined}
          >
            {dict.admin.next}
            <ChevronRight aria-hidden="true" className="size-3.5" />
          </Link>
        </Button>
      </span>
    </nav>
  );
}
