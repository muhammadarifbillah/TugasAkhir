"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Desktop nav entry: ghost button that also marks itself when its href is the current page. */
export function NavLink({ href, label }: { href: string; label: string }) {
  const pathname = usePathname();
  const active = pathname === href;
  return (
    <Button
      asChild
      variant="ghost"
      size="sm"
      className={cn(active && "bg-[#a50018] text-[#f3f5f8] hover:bg-[#a50018] hover:text-[#f3f5f8]")}
    >
      <Link href={href} aria-current={active ? "page" : undefined}>
        {label}
      </Link>
    </Button>
  );
}
