import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { FuseLockup } from "@/components/brand/fuse-lockup";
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
        <aside className="fuse-atelier-deck relative overflow-hidden rounded-[1.5rem] border p-7 lg:sticky lg:top-20">
          <div className="fuse-prism-beam absolute inset-0 opacity-40 dark:opacity-85" aria-hidden="true" />
          <FuseLockup label={dict.app.name} className="relative h-6 w-auto text-foreground" />
          <h1 className="display-type relative mt-6 text-2xl text-foreground sm:text-3xl">{dict.dashboard.newProject}</h1>
          <p className="relative mt-2 text-sm leading-relaxed text-muted-foreground">{dict.dashboard.subtitle}</p>

          <ol className="relative mt-6 space-y-2">
            {GATE_ORDER.map((code, index) => (
              <li
                key={code}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm ${
                  index === 0
                    ? "border-primary/40 bg-primary/10 font-medium text-foreground dark:border-[#E0C58E]/45 dark:bg-[#1C3163]"
                    : "border-border/25 bg-card/75 text-muted-foreground dark:bg-[#0A1533]/45"
                }`}
              >
                <Hallmark stage={(index + 1) as 1 | 2 | 3 | 4 | 5} className="size-4 shrink-0" />
                <span
                  aria-hidden="true"
                  className={`font-mono text-xs tabular-nums ${
                    index === 0 ? "text-primary dark:text-[#F0DCAD]" : "text-muted-foreground"
                  }`}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span>{dict.stages[code].name}</span>
              </li>
            ))}
          </ol>

          <div className="stage-ramp absolute inset-x-0 bottom-0 h-[2px]" aria-hidden="true" />
        </aside>

        <NewProjectDialog dict={dict} lang={lang} preferredLanguage={user?.preferredLanguage ?? "en"} />
      </div>
    </div>
  );
}