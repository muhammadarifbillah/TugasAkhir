import Link from "next/link";
import { ChevronDown, ChevronUp, ChevronsUpDown } from "lucide-react";
import type { AdminParams } from "@/lib/admin-query";
import { queryString } from "@/lib/admin-query";
import type { Dictionary } from "@/lib/i18n";

/** Sortable column header that toggles the direction through the URL. */
export function SortHeader({
  column,
  label,
  params,
  basePath,
  dict,
  className,
}: {
  column: string;
  label: string;
  params: AdminParams;
  basePath: string;
  dict: Dictionary;
  className?: string;
}) {
  const active = params.sort === column;
  const dir = active && params.dir === "asc" ? "desc" : "asc";
  const path =
    `${basePath}?` +
    queryString({
      q: params.q,
      sort: column,
      dir,
      days: params.days,
      ...params.filters,
    });
  return (
    <th
      className={className}
      aria-sort={active ? (params.dir === "asc" ? "ascending" : "descending") : "none"}
    >
      <Link
        href={path}
        className="inline-flex items-center gap-1 hover:text-foreground"
      >
        {label}
        {active && (
          <span className="sr-only">
            , {params.dir === "asc" ? dict.admin.sortAscending : dict.admin.sortDescending}
          </span>
        )}
        {active ? (
          params.dir === "asc" ? (
            <ChevronUp aria-hidden="true" className="size-3.5" />
          ) : (
            <ChevronDown aria-hidden="true" className="size-3.5" />
          )
        ) : (
          <ChevronsUpDown aria-hidden="true" className="size-3.5 opacity-40" />
        )}
      </Link>
    </th>
  );
}
