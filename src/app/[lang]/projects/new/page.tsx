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
              <FuseLockup label={dict.app.name} variant="lockup" surface="dark" className="h-6 w-auto text-[#F4F7F5]" />
              <span className="rounded-md border border-[#2AC66A]/30 bg-[#04532B]/45 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-[#8DE0B4]">
                ISO/IEC 27001
              </span>
            </div>
            <h1 className="font-sans relative mt-6 text-2xl font-semibold tracking-[-0.025em] text-[#F4F7F5] sm:text-3xl">{dict.dashboard.newProject}</h1>
            <p className="relative mt-2 text-sm leading-relaxed text-[#A3B0A8]">{dict.dashboard.subtitle}</p>
            <div aria-hidden="true" className="relative my-5 h-px bg-gradient-to-r from-[#2AC66A]/45 via-[#A3B0A8]/20 to-transparent" />

            <ol className="relative space-y-2.5 before:pointer-events-none before:absolute before:bottom-6 before:left-[1.75rem] before:top-6 before:w-px before:bg-[#A3B0A8]/20">
              {GATE_ORDER.map((code, index) => (
                <li
                  key={code}
                  className={`relative flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors ${
                    index === 0
                      ? "border-[#2AC66A]/45 bg-[#0C502D]/32 font-medium text-[#F4F7F5] shadow-[inset_0_1px_0_rgb(141_224_180/0.16)]"
                      : "border-[#A3B0A8]/16 bg-[#16151A]/75 text-[#A3B0A8]"
                  }`}
                >
                  <span
                    className={`relative z-10 flex size-7 shrink-0 items-center justify-center rounded-lg ${
                      index === 0
                        ? "bg-[#04532B] text-[#8DE0B4] ring-1 ring-[#2AC66A]/40"
                        : "bg-[#1F2326] text-[#A3B0A8] ring-1 ring-[#A3B0A8]/15"
                    }`}
                  >
                    <Hallmark stage={(index + 1) as 1 | 2 | 3 | 4 | 5} className="size-3.5 shrink-0" />
                  </span>
                  <span
                    aria-hidden="true"
                    className={`font-mono text-xs tabular-nums ${
                      index === 0 ? "text-[#2AC66A]" : "text-[#A3B0A8]/75"
                    }`}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="leading-snug">{dict.stages[code].name}</span>
                </li>
              ))}
            </ol>

            <p className="relative mt-6 border-t border-[#A3B0A8]/15 pt-4 text-[11.5px] leading-relaxed text-[#A3B0A8]">
              {dict.app.frameworkNote}
            </p>
          </div>
        </aside>

        <NewProjectDialog dict={dict} lang={lang} preferredLanguage={user?.preferredLanguage ?? "en"} />
      </div>
    </div>
  );
}