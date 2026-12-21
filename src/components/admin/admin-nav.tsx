"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartNoAxesColumn,
  FolderKanban,
  LayoutDashboard,
  ScrollText,
  ShieldAlert,
  Users,
} from "lucide-react";

const ICONS = {
  overview: LayoutDashboard,
  users: Users,
  projects: FolderKanban,
  security: ShieldAlert,
  usage: ChartNoAxesColumn,
  audit: ScrollText,
} as const;

export type AdminNavIcon = keyof typeof ICONS;

/** Sidebar links that mark themselves with aria-current for the current page. */
export function AdminNav({
  items,
  base,
}: {
  items: { href: string; label: string; icon: AdminNavIcon }[];
  base: string;
}) {
  const pathname = usePathname();
  return (
    <nav className="grid grid-cols-3 gap-1 lg:flex lg:flex-col" aria-label="Admin">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active =
          item.href === base
            ? pathname === base
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className="admin-nav-link min-h-11 flex-col justify-center px-2 py-2 text-xs lg:min-h-0 lg:flex-row lg:justify-start lg:gap-2.5 lg:px-3 lg:text-sm"
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
