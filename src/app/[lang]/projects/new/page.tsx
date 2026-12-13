import { redirect } from "next/navigation";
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
    <div className="mx-auto w-full max-w-5xl px-4 py-10">
      <div className="grid gap-6 lg:grid-cols-[0.84fr_1.16fr] lg:items-start">
        <aside className="fuse-sovereign-shell lg:sticky lg:top-20">
          <div className="fuse-sovereign-inner p-7">
            <Corak variant="serpih" base={false} className="pointer-events-none absolute inset-0 opacity-40" />
            <FuseLockup label={dict.app.name} className="relative h-6 w-auto text-[#FCF9F5]" />
            <h1 className="display-type relative mt-6 text-2xl text-[#FCF9F5] sm:text-3xl">{dict.dashboard.newProject}</h1>
            <p className="relative mt-2 text-sm leading-relaxed text-[#B9C3D8]">{dict.dashboard.subtitle}</p>

            <ol className="relative mt-6 space-y-2">
              {GATE_ORDER.map((code, index) => (
                <li
                  key={code}
                  className={`flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-sm ${
                    index === 0
                      ? "border-[#E0C58E]/70 bg-[#1C3163] font-medium text-[#FCF9F5]"
                      : "border-[#E0C58E]/20 bg-[#0A1533]/60 text-[#B9C3D8]"
                  }`}
                >
                  <Hallmark stage={(index + 1) as 1 | 2 | 3 | 4 | 5} className="size-4 shrink-0" />
                  <span
                    aria-hidden="true"
                    className={`font-mono text-xs tabular-nums ${
                      index === 0 ? "text-[#E0C58E]" : "text-[#B9C3D8]/75"
                    }`}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>{dict.stages[code].name}</span>
                </li>
              ))}
            </ol>
          </div>
        </aside>

        <NewProjectDialog dict={dict} lang={lang} preferredLanguage={user?.preferredLanguage ?? "en"} />
      </div>
    </div>
  );
}