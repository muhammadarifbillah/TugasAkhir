import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { FuseLockup } from "@/components/brand/fuse-lockup";
import { Corak } from "@/components/landing/corak";
import { Hallmark } from "@/components/landing/hallmark";
import { NewProjectDialog } from "@/components/new-project-dialog";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";

interface NewProjectProps {
  params: Promise<{ lang: string }>;
}

const GATE_ORDER = ["analysis", "design", "development", "testing", "handover"] as const;

export default async function NewProjectPage({ params }: NewProjectProps) {
  const { lang } = await params;
  const locale = lang as Locale;
  const dict = await getDictionary(locale);
  const session = await auth();
  if (!session?.user?.id) redirect(`/${lang}/login`);

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { preferredLanguage: true },
  });

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <div className="mb-5">
        <Link
          href={`/${lang}/dashboard`}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-[var(--accent-mid)] hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>{dict.studio.back}</span>
        </Link>
      </div>
      <div className="grid gap-7 lg:grid-cols-[0.82fr_1.18fr] lg:items-start">
        <aside className="fuse-sovereign-shell lg:sticky lg:top-20">
          <div className="fuse-sovereign-inner p-7">
            <Corak variant="serpih" base={false} className="pointer-events-none absolute inset-0 opacity-20" />
            <div className="relative flex items-center justify-between gap-3">
              <FuseLockup label={dict.app.name} variant="lockup" surface="dark" className="h-6 w-auto text-[#F4F7FC]" />
              <span className="rounded-md border border-[#6AA8FF]/30 bg-[#1E40AF]/45 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-[#93C0FF]">
                ISO/IEC 27001
              </span>
            </div>
            <h1 className="font-sans relative mt-6 text-2xl font-semibold tracking-[-0.025em] text-[#F4F7FC] sm:text-3xl">{dict.dashboard.newProject}</h1>
            <p className="relative mt-2 text-sm leading-relaxed text-[#9FB3D4]">{dict.dashboard.subtitle}</p>
            <div aria-hidden="true" className="relative my-5 h-px bg-gradient-to-r from-[#6AA8FF]/45 via-[#9FB3D4]/20 to-transparent" />

            <ol className="relative space-y-2.5 before:pointer-events-none before:absolute before:bottom-6 before:left-[1.75rem] before:top-6 before:w-px before:bg-[#9FB3D4]/20">
              {GATE_ORDER.map((code, index) => (
                <li
                  key={code}
                  className={`relative flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors ${
                    index === 0
                      ? "border-[#6AA8FF]/45 bg-[#1E40AF]/32 font-medium text-[#F4F7FC] shadow-[inset_0_1px_0_rgb(147_192_255/0.18)]"
                      : "border-[#9FB3D4]/16 bg-[#111C33]/75 text-[#9FB3D4]"
                  }`}
                >
                  <span
                    className={`relative z-10 flex size-7 shrink-0 items-center justify-center rounded-lg ${
                      index === 0
                        ? "bg-[#1E40AF] text-[#93C0FF] ring-1 ring-[#6AA8FF]/40"
                        : "bg-[#1A2947] text-[#9FB3D4] ring-1 ring-[#9FB3D4]/15"
                    }`}
                  >
                    <Hallmark stage={(index + 1) as 1 | 2 | 3 | 4 | 5} className="size-3.5 shrink-0" />
                  </span>
                  <span
                    aria-hidden="true"
                    className={`font-mono text-xs tabular-nums ${
                      index === 0 ? "text-[#6AA8FF]" : "text-[#9FB3D4]/75"
                    }`}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="leading-snug">{dict.stages[code].name}</span>
                </li>
              ))}
            </ol>

            <p className="relative mt-6 border-t border-[#9FB3D4]/15 pt-4 text-[11.5px] leading-relaxed text-[#9FB3D4]">
              {dict.app.frameworkNote}
            </p>
          </div>
        </aside>

        <NewProjectDialog dict={dict} lang={lang} preferredLanguage={user?.preferredLanguage ?? "en"} />
      </div>
    </div>
  );
}