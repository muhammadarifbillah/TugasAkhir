import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n";

/**
 * A plain GET form: every list filter lives in the URL, so state survives
 * refresh, back/forward and sharing. Children own their own fields.
 */
export function FilterBar({
  action,
  resetHref,
  dict,
  children,
}: {
  action: string;
  resetHref: string;
  dict: Dictionary;
  children: ReactNode;
}) {
  return (
    <form method="get" action={action} className="admin-filter">
      {children}
      <Button type="submit" size="sm" className="min-h-11 sm:min-h-8">
        {dict.admin.apply}
      </Button>
      <Button asChild variant="ghost" size="sm" className="min-h-11 sm:min-h-8">
        <Link href={resetHref} className="text-muted-foreground">
          {dict.admin.reset}
        </Link>
      </Button>
    </form>
  );
}

export function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
      {label}
      {children}
    </label>
  );
}

export const filterInputClass =
  "h-11 rounded-md border bg-background px-3 text-sm sm:h-8 sm:px-2 sm:text-xs";
