import Link from "next/link";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

/** The filtered CSV download, styled like the rest of the app's buttons. */
export function ExportLink({ href, label, note }: { href: string; label: string; note?: string }) {
  return (
    <div className="flex flex-col items-end gap-1">
      <Button asChild variant="outline" size="sm">
        <Link href={href}>
          <Download aria-hidden="true" className="size-3.5" />
          {label}
        </Link>
      </Button>
      {note && <span className="text-[11px] text-muted-foreground">{note}</span>}
    </div>
  );
}
