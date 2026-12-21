import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { writeAudit } from "@/lib/audit";
import { AdminNav } from "@/components/admin/admin-nav";
import { FuseLockup } from "@/components/brand/fuse-lockup";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { isAdmin } from "@/lib/admin";
import "@/components/admin/admin.css";

interface AdminLayoutProps {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}

export default async function AdminLayout({ children, params }: AdminLayoutProps) {
  const { lang } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect(`/${lang}/admin/login`);

  // Authoritative check: the role is read from the database, so a stale JWT can
  // never keep admin access after a demotion.
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true },
  });
  if (!isAdmin(user?.role)) redirect(`/${lang}/admin/login`);

  const dict = await getDictionary(lang as Locale);
  const base = `/${lang}/admin`;
  const items = [
    { href: base, label: dict.admin.overview, icon: "overview" as const },
    { href: `${base}/users`, label: dict.admin.users, icon: "users" as const },
    { href: `${base}/projects`, label: dict.admin.projects, icon: "projects" as const },
    { href: `${base}/security`, label: dict.admin.security, icon: "security" as const },
    { href: `${base}/usage`, label: dict.admin.usage, icon: "usage" as const },
    { href: `${base}/audit`, label: dict.admin.audit, icon: "audit" as const },
  ];

  return (
    <div className="admin-shell mx-auto flex w-full max-w-screen-2xl flex-1 flex-col lg:flex-row">
      <aside className="admin-sidebar flex shrink-0 flex-col gap-5 border-b px-4 py-4 lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:border-b-0 lg:border-e lg:py-6">
        <Link href={base} className="flex items-center gap-2">
          <FuseLockup label={dict.app.name} markOnly className="h-6 w-auto" />
          <span className="text-sm font-semibold">{dict.admin.title}</span>
        </Link>
        <AdminNav items={items} base={base} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="admin-topbar flex items-center justify-between gap-3 px-4 py-3 lg:px-8">
          <span className="truncate text-xs text-muted-foreground">{session.user.email}</span>
          <form
            action={async () => {
              "use server";
              const current = await auth();
              if (current?.user?.id) {
                await writeAudit(current.user.id, "LOGOUT", {});
              }
              await signOut({ redirectTo: `/${lang}/admin/login` });
            }}
          >
            <Button type="submit" size="sm" variant="outline">
              {dict.nav.signOut}
            </Button>
          </form>
        </div>
        <div className="admin-content min-w-0 flex-1 px-4 pt-6 pb-10 lg:px-8">{children}</div>
      </div>
    </div>
  );
}
