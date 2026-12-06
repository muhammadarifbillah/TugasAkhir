import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { LoginForm } from "@/components/auth/login-form";
import { FuseLockup } from "@/components/brand/fuse-lockup";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { isAdmin } from "@/lib/admin";
import "@/components/admin/admin.css";

interface AdminLoginPageProps {
  params: Promise<{ lang: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminLoginPage({ params, searchParams }: AdminLoginPageProps) {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  const sp = (await searchParams) ?? {};
  const error = typeof sp.error === "string" ? sp.error : undefined;

  const session = await auth();
  if (session?.user?.id) {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { role: true },
    });
    if (isAdmin(user?.role)) redirect(`/${lang}/admin`);
    // A developer session cannot sign in someone else; it has to end first.
  }

  return (
    <div className="admin-shell mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
      <div className="admin-card p-6">
        <div className="flex items-center gap-3">
          <FuseLockup label={dict.app.name} markOnly className="h-8 w-auto" />
          <div>
            <h1 className="text-lg font-semibold">{dict.admin.title}</h1>
            <p className="text-xs text-muted-foreground">{dict.admin.loginSubtitle}</p>
          </div>
        </div>

        {session?.user && (
          <div className="mt-5 rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">{dict.admin.forbiddenBody}</p>
            <form
              className="mt-3"
              action={async () => {
                "use server";
                await signOut({ redirectTo: `/${lang}/admin/login` });
              }}
            >
              <Button type="submit" size="sm" variant="outline">
                {dict.nav.signOut}
              </Button>
            </form>
          </div>
        )}

        <div className="mt-6">
          <LoginForm lang={lang} dict={dict} callbackUrl={`/${lang}/admin`} error={error} />
        </div>
      </div>
    </div>
  );
}
