import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { FuseLockup } from "@/components/brand/fuse-lockup";
import { Corak } from "@/components/landing/corak";
import { Hallmark } from "@/components/landing/hallmark";
import { NewProjectDialog, type LastChoices } from "@/components/new-project-dialog";
import { getDictionary, getWizardHelp, type Locale } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";
import { prisma } from "@/lib/prisma";

interface NewProjectProps {
  params: Promise<{ lang: string }>;
}

const GATE_ORDER = ["analysis", "design", "development", "testing", "handover"] as const;

export async function generateMetadata({ params }: NewProjectProps): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  return { title: pageTitle(dict.app.name, dict.dashboard.newProject) };
}

export default async function NewProjectPage({ params }: NewProjectProps) {
  const { lang } = await params;
  const locale = lang as Locale;
  const dict = await getDictionary(locale);
  const help = await getWizardHelp(locale);
  const session = await auth();
  if (!session?.user?.id) redirect(`/${lang}/login`);

  // H6: last project's choices seed the quick-start button; brand identity and AI notes are never copied.
  const last = await prisma.project.findFirst({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
    select: { template: true, features: true, theme: true, targets: true, needs: true, designPrefs: true, uxPrefs: true, security: true, outputLanguage: true },
  });
  const lastTheme = last?.theme && typeof last.theme === "object" && !Array.isArray(last.theme) ? (last.theme as Record<string, unknown>) : null;
  const lastChoices: LastChoices | null =
    last?.template && typeof lastTheme?.themeId === "string" && typeof lastTheme?.paletteId === "string"
      ? {
          template: last.template,
          features: Array.isArray(last.features) ? last.features.filter((f): f is string => typeof f === "string") : null,
          theme: {
            themeId: lastTheme.themeId,
            paletteId: lastTheme.paletteId,
            ...(typeof lastTheme.layoutId === "string" ? { layoutId: lastTheme.layoutId } : {}),
          },
          targets: Array.isArray(last.targets) ? last.targets : ["web"],
          needs: last.needs,
          designPrefs: last.designPrefs,
          uxPrefs: last.uxPrefs,
          security: last.security,
          outputLanguage: last.outputLanguage,
        }
      : null;

  return (
    <div data-wizard-page className="mx-auto w-full max-w-6xl px-4 py-4 sm:py-8">
      <div className="mb-3 grid gap-3 sm:mb-5 sm:gap-5 later-step:flex later-step:items-center later-step:gap-3">
        <Link
          href={`/${lang}/dashboard`}
          className="inline-flex shrink-0 items-center justify-self-start gap-1.5 rounded-full border border-[var(--border-strong)] bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-[var(--accent-mid)] hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>{dict.studio.back}</span>
        </Link>
        {/* From step 2 on the title stands for the banner, beside the link back, so that the step starts high on the page. One of the two is shown. */}
        <h1 className="hidden min-w-0 truncate text-base font-semibold leading-normal text-foreground later-step:block">{dict.dashboard.newProject}</h1>
        <header data-wizard-banner className="fuse-sovereign-shell later-step:hidden">
          <div className="fuse-sovereign-inner p-4 sm:p-6">
            <Corak variant="serpih" base={false} className="pointer-events-none absolute inset-0 opacity-20" />
            <div className="relative flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
              <div className="min-w-0">
                <FuseLockup label={dict.app.name} variant="lockup" surface="dark" className="h-5 w-auto text-[#F4F7FC]" />
                <h1 className="font-sans mt-2 text-xl font-semibold tracking-[-0.025em] text-[#F4F7FC] sm:mt-3 sm:text-2xl">{dict.dashboard.newProject}</h1>
                <p className="mt-1 text-[13px] leading-snug text-[#9FB3D4] sm:text-sm sm:leading-relaxed">{dict.dashboard.subtitle}</p>
              </div>
              <span className="hidden rounded-md border border-[#6AA8FF]/30 bg-[#1E40AF]/45 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-[#93C0FF] sm:inline">
                ISO/IEC 27001
              </span>
            </div>

            {/* Phones: only logo, title and subtitle, so the wizard starts on the first screen. */}
            <ol className="relative mt-4 hidden flex-wrap gap-2 sm:flex">
              {GATE_ORDER.map((code, index) => (
                <li
                  key={code}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                    index === 0
                      ? "border-[#6AA8FF]/45 bg-[#1E40AF]/32 font-medium text-[#F4F7FC] shadow-[inset_0_1px_0_rgb(147_192_255/0.18)]"
                      : "border-[#9FB3D4]/16 bg-[#111C33]/75 text-[#9FB3D4]"
                  }`}
                >
                  <span
                    className={`flex size-5 shrink-0 items-center justify-center rounded-md ${
                      index === 0
                        ? "bg-[#1E40AF] text-[#93C0FF] ring-1 ring-[#6AA8FF]/40"
                        : "bg-[#1A2947] text-[#9FB3D4] ring-1 ring-[#9FB3D4]/15"
                    }`}
                  >
                    <Hallmark stage={(index + 1) as 1 | 2 | 3 | 4 | 5} className="size-3 shrink-0" />
                  </span>
                  <span aria-hidden="true" className={`font-mono tabular-nums ${index === 0 ? "text-[#6AA8FF]" : "text-[#9FB3D4]/75"}`}>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="leading-snug">{dict.stages[code].name}</span>
                </li>
              ))}
            </ol>

            <p className="relative mt-3 hidden text-[11.5px] leading-relaxed text-[#9FB3D4] sm:block">{dict.app.frameworkNote}</p>
          </div>
        </header>
      </div>
      <div className="grid gap-3 sm:gap-5">
        <NewProjectDialog dict={dict} help={help} lang={lang} userId={session.user.id} lastChoices={lastChoices} />
        <p className="px-1 text-[11.5px] leading-relaxed text-muted-foreground sm:hidden later-step:block">{dict.app.frameworkNote}</p>
      </div>
    </div>
  );
}