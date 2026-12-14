import Link from "next/link";
import { auth } from "@/auth";
import { BookShelf } from "@/components/landing/books/book-shelf";
import { Corak } from "@/components/landing/corak";
import { Faq } from "@/components/landing/faq";
import { GateLoop } from "@/components/landing/loop/gate-loop";
import { COPY, langOf } from "@/components/landing/lorong/copy";
import { DeliverableCarousel3D } from "@/components/landing/lorong/deliverable-3d";
import { DELIVERABLE_FILES } from "@/components/landing/lorong/facts";
import { LorongSuite } from "@/components/landing/lorong/lorong-suite";
import { SecurityScanner3D } from "@/components/landing/lorong/scanner-3d";
import { MatrixDownload } from "@/components/landing/matrix-download";
import { primaryCta } from "@/components/landing/primary-cta";
import { ProductPreview } from "@/components/landing/product-preview";
import { StandardsStrip } from "@/components/landing/standards-strip";
import { PageTransition } from "@/components/page-transition";
import { fmt } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";
import { GATE_MAPPING, LANDING_FACTS, gateFacts } from "@/lib/landing-facts";

interface HomePageProps {
  params: Promise<{ lang: string }>;
}

const PREVIEW_FILES = [
  { src: "/landing/studio-workspace-chat.jpg", darkSrc: "/landing/studio-workspace-chat-dark.jpg", width: 2048, height: 1198 },
  { src: "/landing/security-scan-panel.jpg", darkSrc: "/landing/security-scan-panel-dark.jpg", width: 640, height: 1400 },
  { src: "/landing/compliance-mapping-panel.jpg", darkSrc: "/landing/compliance-mapping-panel-dark.jpg", width: 640, height: 1400 },
] as const;

export default async function HomePage({ params }: HomePageProps) {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  const l = dict.landing;
  const lab = COPY[langOf(lang)];
  const session = await auth();
  const cta = primaryCta(lang, Boolean(session?.user));

  const stageDict = dict.stages as unknown as Record<string, { name: string; steps: Record<string, { label: string }> }>;
  const stepLabel = (code: string, id: string) => stageDict[code]?.steps?.[id]?.label ?? id;
  const stageNames = {
    analysis: stageDict.analysis?.name ?? "Analysis",
    design: stageDict.design?.name ?? "Design",
    development: stageDict.development?.name ?? "Development",
    testing: stageDict.testing?.name ?? "Testing",
    handover: stageDict.handover?.name ?? "Handover",
  };

  const loopGates = gateFacts().map((g, i) => ({
    code: g.code,
    title: l.steps[i].title,
    why: l.steps[i].why,
    artifact: l.steps[i].artifact,
    nist: [GATE_MAPPING[i].nist],
    iso: [...GATE_MAPPING[i].iso],
    steps: g.steps.map((s) => ({ label: stepLabel(g.code, s.id), nist: s.nist, iso: s.iso })),
  }));
  const matrix = loopGates.flatMap((g) => g.steps.map((s) => ({ gate: g.title, subStep: s.label, nist: s.nist, iso: s.iso })));

  const stripFacts = [
    { label: l.statStages, value: LANDING_FACTS.stages },
    { label: l.statNist, value: LANDING_FACTS.nistTasks },
    { label: l.statSubsteps, value: LANDING_FACTS.subSteps },
    { label: l.statProviders, value: LANDING_FACTS.providers },
  ];

  const previewShots = PREVIEW_FILES.map((file, i) => ({
    ...file,
    alt: l.previewShots[i].alt,
    caption: l.previewShots[i].caption,
  }));
  const figureLabels = [1, 2, 3].map((n) => fmt(l.figure, { n }));

  const deliverableItems = DELIVERABLE_FILES.map((item, i) => ({
    indexLabel: String(i + 1).padStart(2, "0"),
    kind: item.kind,
    title: lab.scene.deliverables[i],
    file: item.file,
  }));

  return (
    <PageTransition>
      <div className="landing text-foreground">
        {/* 1. Interactive 3D Secure SDLC Corridor hero (with HUD exit button). */}
        <LorongSuite lang={lang} />

        {/* 2. Two-material standards crosswalk and real product numbers bridge. */}
        <div className="border-t border-[#3B507D]/16 bg-[#F5F0EA] py-10 md:py-12 dark:border-[#E0C58E]/16 dark:bg-[#0A1533]">
          <StandardsStrip label={l.stripLabel} items={l.stripItems} facts={stripFacts} />
        </div>

        {/* 3. Problem evidence on a Creamy Pearl / Deep Night deck beside the 3D vitrine. */}
        <section id="masalah" className="border-t border-[#3B507D]/16 bg-[#F5F0EA] px-6 py-24 md:px-10 lg:px-14 dark:border-[#E0C58E]/16 dark:bg-[#0A1533]">
          <div data-entrance="">
            <p className="inline-flex items-center gap-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#3B507D] dark:text-[#E0C58E]">
              <span aria-hidden="true" className="h-px w-6 bg-[#E0C58E]" />
              {l.pills.problem}
            </p>
          </div>
          <div className="mt-6 grid gap-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] xl:items-center">
            <div>
              <h2 data-entrance="" className="font-wide max-w-[24ch] text-[clamp(2rem,3.2vw,3.4rem)] leading-[1.02]">{l.problemTitle}</h2>
              <div className="mt-8 max-w-[38rem] space-y-6 text-muted-foreground">
                <div className="fuse-framed-shell">
                  <div className="fuse-framed-inner">
                    <div
                      className="relative px-6 py-6 dark:bg-[linear-gradient(148deg,#1C3163_0%,#112250_55%,#0A1533_100%)]"
                      style={{ "--corak-foil": "#E0C58E", "--corak-steel": "#3B507D", "--corak-accent": "#E0C58E" } as React.CSSProperties}
                    >
                      <Corak variant="lipat" base={false} className="pointer-events-none absolute inset-0 opacity-85" />
                      <p className="font-wide relative text-3xl tracking-tight text-foreground sm:text-4xl dark:text-[#F0DCAD]">{l.problemStat}</p>
                    </div>
                    <div className="flex items-center gap-2 border-t-2 border-[#E0C58E] bg-[#112250] px-6 py-3 dark:border-[#F0DCAD]/65 dark:bg-[#E0C58E]">
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 shrink-0 fill-none stroke-[#E0C58E] dark:stroke-[#0A1533]" strokeWidth="1.6">
                        <path d="M12 2V22M2 12H22M5 5L19 19M19 5L5 19" />
                      </svg>
                      <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#E0C58E] dark:text-[#0A1533]">
                        {l.problemStatSource}
                      </p>
                    </div>
                  </div>
                </div>
                <ul className="divide-y divide-[#67779B]/22">
                  {l.problemList.map((item, i) => (
                    <li key={item} className="flex items-baseline gap-4 py-3.5 first:pt-0 last:pb-0">
                      <span
                        aria-hidden="true"
                        className="shrink-0 rounded-md border border-[#E0C58E]/70 bg-[#112250] px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#E0C58E] dark:border-[#F0DCAD]/60 dark:bg-[#E0C58E] dark:text-[#0A1533]"
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <SecurityScanner3D lang={lang} />
          </div>
        </section>

        {/* 4. Clean five-stage forward gate rail inside an architectural gallery band. */}
        <section id="tahap" className="fuse-stage-wall wall-band relative overflow-hidden border-t border-[#3B507D]/20 py-24 dark:border-[#E0C58E]/22">
          <div className="satin-foil-rule absolute inset-x-0 top-0" aria-hidden="true" />
          <Corak variant="bidang" className="pointer-events-none absolute inset-0" />
          <div data-entrance="" className="relative px-6 md:px-10 lg:px-14">
            <p className="inline-flex items-center gap-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#3B507D] dark:text-[#E0C58E]">
              <span aria-hidden="true" className="h-px w-6 bg-[#E0C58E]" />
              {l.pills.gates}
            </p>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
              <h2 className="font-wide max-w-[26ch] text-[clamp(2rem,3.2vw,3.4rem)] leading-[1.02]">{l.loop.title}</h2>
              <p className="max-w-[34rem] text-muted-foreground">{l.loop.lede}</p>
            </div>
          </div>
          <div className="relative mt-14">
            <GateLoop gates={loopGates} labels={{ ...l.loop, nist: l.mapNist, iso: l.mapIso, artifact: l.mapArtifact }} matrix={matrix} />
          </div>
        </section>

        {/* 5. Dramatic Deep Night Blue studio chamber spotlighting the real workspace bezel. */}
        <section id="studio" className="fuse-monolith relative overflow-hidden border-t px-6 py-24 md:px-10 lg:px-14">
          <div className="stage-ramp absolute inset-x-0 top-0 h-[2px]" aria-hidden="true" />
          <div className="relative mx-auto max-w-6xl">
            <div data-entrance="" className="mb-12 flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="inline-flex items-center gap-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E0C58E]">
                  <span aria-hidden="true" className="h-px w-6 bg-[#E0C58E]" />
                  {l.pills.studio}
                </p>
                <h2 className="font-wide mt-4 max-w-[26ch] text-[clamp(2rem,3.2vw,3.4rem)] leading-[1.02] text-[#F5F0EA]">{l.previewTitle}</h2>
              </div>
              <p className="max-w-[34rem] text-[#B9C3D8]">{lab.page.studioLede}</p>
            </div>
            <ProductPreview shots={previewShots} figureLabels={figureLabels} />
          </div>
          <div className="stage-ramp absolute inset-x-0 bottom-0 h-[2px]" aria-hidden="true" />
        </section>

        {/* 6. 3D Deliverable Vault vitrine + open 6-book case + canonical FUSE prism CSV dock. */}
        <section id="hasil" className="border-t border-[#3B507D]/16 bg-[#F5F0EA] px-6 py-24 md:px-10 lg:px-14 dark:border-[#E0C58E]/20 dark:bg-[#0A1533]">
          <div data-entrance="" className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="inline-flex items-center gap-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#3B507D] dark:text-[#E0C58E]">
                <span aria-hidden="true" className="h-px w-6 bg-[#E0C58E]" />
                {lab.page.outputsKicker}
              </p>
              <h2 className="font-wide mt-4 max-w-[26ch] text-[clamp(2rem,3.2vw,3.4rem)] leading-[1.02]">{lab.page.outputsTitle}</h2>
            </div>
            <p className="max-w-[32rem] text-muted-foreground">{lab.page.outputsBody}</p>
          </div>

          <DeliverableCarousel3D lang={lang} items={deliverableItems} />

          <div className="satin-foil-rule mt-16 w-full" aria-hidden="true" />
          <div className="mt-12">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h3 className="font-wide text-2xl text-foreground md:text-3xl">{l.books.title}</h3>
                <p className="mt-2 max-w-[56ch] text-sm text-muted-foreground">{l.books.lede}</p>
              </div>
            </div>
            <BookShelf copy={l.books} stageNames={stageNames} />
          </div>

          <div className="fuse-framed-shell mt-10 border-[#7A5A22]/52 bg-[#E0C58E] p-[3px] shadow-[0_2px_4px_rgb(17_34_80/0.08),0_16px_32px_-18px_rgb(17_34_80/0.28)] dark:border-[#F0DCAD]/55 dark:bg-[linear-gradient(135deg,#F0DCAD_0%,#E0C58E_48%,#7A5A22_100%)] dark:p-[2px] dark:shadow-[0_20px_42px_-20px_rgb(10_21_51/0.92)]">
            <div
              className="fuse-framed-inner flex flex-wrap items-center justify-between gap-4 rounded-[11px] border-[#7A5A22]/40 bg-[#112250] px-5 py-3.5 text-[#FCF9F5] dark:rounded-[12px] dark:border-[#0A1533]/70 dark:bg-[linear-gradient(90deg,#1C3163_0%,#112250_65%,#0A1533_100%)]"
              style={{ "--fuse-btn-bg": "#E0C58E", "--fuse-btn-fg": "#0A1533", "--fuse-prism-nw": "#F0DCAD", "--fuse-prism-mid": "#E0C58E", "--fuse-prism-se": "#3B507D" } as React.CSSProperties}
            >
              <div className="flex items-center gap-3">
                <svg aria-hidden="true" viewBox="28 28 44 44" className="size-6 shrink-0">
                  <path d="M 50,50 L 30.8,50 Q 44.62,44.62 50,30.8 Z" fill="var(--fuse-prism-nw, #E0C58E)" />
                  <path d="M 50,50 L 50,30.8 Q 55.38,44.62 69.2,50 Z" fill="var(--fuse-prism-mid, #3B507D)" />
                  <path d="M 50,50 L 50,69.2 Q 44.62,55.38 30.8,50 Z" fill="var(--fuse-prism-mid, #3B507D)" />
                  <path d="M 50,50 L 69.2,50 Q 55.38,55.38 50,69.2 Z" fill="var(--fuse-prism-se, #112250)" />
                </svg>
                <p className="text-sm text-[#F5F0EA]">{l.mapNist} · {l.mapIso}</p>
              </div>
              <MatrixDownload rows={matrix} label={l.loop.download} />
            </div>
          </div>
        </section>

        {/* 7. Swiss two-column editorial FAQ split with integrated FUSE heritage seal row. */}
        <section id="faq" className="border-t border-[#3B507D]/18 bg-[#EAE2D7] px-6 py-24 md:px-10 lg:px-14 dark:border-[#E0C58E]/20 dark:bg-[#112250]">
          <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.38fr)] lg:items-start">
            <div data-entrance="" className="lg:sticky lg:top-24">
              <p className="inline-flex items-center gap-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#3B507D] dark:text-[#E0C58E]">
                <span aria-hidden="true" className="h-px w-6 bg-[#E0C58E]" />
                {l.pills.faq}
              </p>
              <h2 className="font-wide mt-4 text-balance text-[clamp(2rem,3vw,3.1rem)] leading-[1.04]">{l.faqHeading}</h2>
              <div className="mt-6 hidden items-center gap-3.5 border-t border-[#3B507D]/22 pt-5 lg:flex dark:border-[#E0C58E]/22">
                <svg aria-hidden="true" viewBox="20 20 60 60" className="size-10 shrink-0">
                  <path d="M 50,50 L 24,50 Q 42.6,42.6 50,24 Z" fill="var(--fuse-prism-nw, #E0C58E)" />
                  <path d="M 50,50 L 50,24 Q 57.4,42.6 76,50 Z" fill="var(--fuse-prism-mid, #3B507D)" />
                  <path d="M 50,50 L 50,76 Q 42.6,57.4 24,50 Z" fill="var(--fuse-prism-mid, #3B507D)" />
                  <path d="M 50,50 L 76,50 Q 57.4,57.4 50,76 Z" fill="var(--fuse-prism-se, #112250)" />
                </svg>
                <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#3B507D] dark:text-[#B9C3D8]">
                  ISO/IEC 27001 · NIST SSDF
                </span>
              </div>
            </div>
            <div>
              <Faq items={l.faq} defaultOpen={0} />
            </div>
          </div>
        </section>

        {/* 8. Deep Night Blue & Warm Gold heritage closing chamber with Descending Arch Crest. */}
        <section id="mulai" className="border-t border-[#3B507D]/18 bg-[#F5F0EA] px-6 py-24 md:px-10 lg:px-14 dark:border-[#E0C58E]/18 dark:bg-[#0A1533]">
          <div className="fuse-sapphire-chamber relative mx-auto max-w-[68rem] overflow-hidden rounded-[16px] p-1.5">
            <div className="relative overflow-hidden rounded-[11px] border border-[#E0C58E]/34 bg-[#112250] dark:rounded-[13px] dark:border-[#0A1533]/70 dark:bg-[linear-gradient(155deg,#3B507D_0%,#1C3163_40%,#0A1533_100%)] dark:shadow-[inset_0_1px_0_rgb(240_220_173/0.24)]">
              <Corak variant="pita" base={false} className="pointer-events-none absolute inset-0 opacity-75" />
              <div className="relative flex justify-center">
                <div className="fuse-arch-crest">
                  <svg aria-hidden="true" viewBox="24 24 52 52" className="size-7">
                    <path d="M 50,50 L 30.8,50 Q 44.62,44.62 50,30.8 Z" fill="#F0DCAD" />
                    <path d="M 50,50 L 50,30.8 Q 55.38,44.62 69.2,50 Z" fill="#E0C58E" />
                    <path d="M 50,50 L 50,69.2 Q 44.62,55.38 30.8,50 Z" fill="#E0C58E" />
                    <path d="M 50,50 L 69.2,50 Q 55.38,55.38 50,69.2 Z" fill="#3B507D" />
                  </svg>
                </div>
              </div>
              <div className="relative px-6 pb-14 pt-8 text-center md:px-12 md:pb-16">
                <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.26em] text-[#E0C58E]">
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 fill-none stroke-current" strokeWidth="1.5">
                    <path d="M12 2V22M2 12H22M5 5L19 19M19 5L5 19" />
                  </svg>
                  {l.pills.start}
                </p>
                <h2 className="font-wide mt-4 text-balance text-[clamp(2.2rem,3.8vw,3.8rem)] leading-[1.04] text-[#FCF9F5]">{l.closingTitle}</h2>
                <p className="mx-auto mt-5 max-w-[40rem] text-[#F5F0EA]">{l.closingLede}</p>
              </div>
              <div className="relative flex flex-wrap items-center justify-center gap-3 border-t border-[#E0C58E]/20 bg-[#0A1533]/55 px-6 py-6">
                <Link
                  href={cta.href}
                  className="inline-flex h-12 items-center rounded-full bg-[#E0C58E] px-7 text-sm font-semibold text-[#0A1533] shadow-[0_12px_24px_-14px_rgb(10_21_51/0.75)] transition-colors hover:bg-[#F0DCAD]"
                >
                  {l[cta.label]}
                </Link>
                <Link
                  href="#tahap"
                  className="inline-flex h-12 items-center rounded-full border border-[#E0C58E]/55 bg-[#0A1533]/42 px-7 text-sm font-medium text-[#FCF9F5] transition-colors hover:border-[#FCF9F5] hover:bg-[#0A1533]/65"
                >
                  {l.ctaGates}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </PageTransition>
  );
}
