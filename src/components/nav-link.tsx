"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Desktop nav entry: ghost button that also marks itself when its href is the current page. */
export function NavLink({ href, label }: { href: string; label: string }) {
  const pathname = usePathname();
  const active =
    pathname === href ||
    (href.endsWith("/settings") && pathname.startsWith(`${href}/`));
  return (
    <Button
      asChild
      variant="ghost"
      size="sm"
      className={cn(
        "relative",
        active
          ? "font-semibold after:absolute after:inset-x-2.5 after:bottom-0 after:h-[2px] after:rounded-full hover:bg-secondary bg-accent/70 text-foreground after:bg-primary"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Link href={href} aria-current={active ? "page" : undefined}>
        {label}
      </Link>
    </Button>
  );
}
