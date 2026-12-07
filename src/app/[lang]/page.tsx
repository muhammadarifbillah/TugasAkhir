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
  { src: "/landing/studio-workspace-chat.jpg", width: 2880, height: 1684 },
  { src: "/landing/security-scan-panel.jpg", width: 640, height: 920 },
  { src: "/landing/compliance-mapping-panel.jpg", width: 640, height: 920 },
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
        <div className="border-t border-[#67779B]/18 py-10 md:py-12">
          <StandardsStrip label={l.stripLabel} items={l.stripItems} facts={stripFacts} />
        </div>

        {/* 3. Problem evidence on a Creamy Pearl / Deep Night deck beside the 3D vitrine. */}
        <section id="masalah" className="border-t border-[#67779B]/18 px-6 py-24 md:px-10 lg:px-14">
          <div data-entrance="">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#E0C58E]/80 bg-[#E0C58E]/28 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#112250] dark:border-[#E0C58E]/35 dark:bg-[#1C3163]/85 dark:text-[#E0C58E]">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-[#3B507D] dark:bg-[#E0C58E]" />
              {l.pills.problem}
            </p>
          </div>
          <div className="mt-6 grid gap-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] xl:items-center">
            <div>
              <h2 data-entrance="" className="font-wide max-w-[24ch] text-[clamp(2rem,3.2vw,3.4rem)] leading-[1.02]">{l.problemTitle}</h2>
              <div className="mt-8 max-w-[38rem] space-y-6 text-muted-foreground">
                <div className="fuse-atelier-deck relative overflow-hidden rounded-[1.5rem] border">
                  <div className="relative px-6 py-6">
                    <Corak variant="lipat" base={false} className="pointer-events-none absolute inset-0 opacity-75 dark:opacity-65" />
                    <p className="font-wide relative text-3xl tracking-tight text-foreground sm:text-4xl">{l.problemStat}</p>
                  </div>
                  <div className="satin-foil-rule w-full" aria-hidden="true" />
                  <div className="satin-plinth px-6 py-2.5">
                    <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--fuse-accent-text)]">{l.problemStatSource}</p>
                  </div>
                </div>
                <ul className="divide-y divide-[#67779B]/20">
                  {l.problemList.map((item, i) => (
                    <li key={item} className="flex items-baseline gap-4 py-3.5 first:pt-0 last:pb-0">
                      <span
                        aria-hidden="true"
                        className="shrink-0 rounded-md bg-[#E0C58E]/35 px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-[#112250] dark:bg-[#1C3163] dark:text-[#E0C58E]"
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
        <section id="tahap" className="fuse-stage-wall wall-band relative overflow-hidden border-t border-[#67779B]/22 py-24">
          <div className="satin-foil-rule absolute inset-x-0 top-0" aria-hidden="true" />
          <Corak variant="bidang" className="pointer-events-none absolute inset-0" />
          <div data-entrance="" className="relative px-6 md:px-10 lg:px-14">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#E0C58E]/80 bg-[#E0C58E]/28 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#112250] dark:border-[#E0C58E]/35 dark:bg-[#1C3163]/85 dark:text-[#E0C58E]">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-[#3B507D] dark:bg-[#E0C58E]" />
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
          <div className="fuse-double-frame pointer-events-none absolute inset-4 rounded-[1.5rem]" aria-hidden="true" />
          <div className="fuse-prism-beam absolute inset-0" aria-hidden="true" />
          <div className="relative mx-auto max-w-6xl">
            <div data-entrance="" className="mb-12 flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#E0C58E]">{l.pills.studio}</p>
                <h2 className="font-wide mt-4 max-w-[26ch] text-[clamp(2rem,3.2vw,3.4rem)] leading-[1.02] text-[#F5F0EA]">{l.previewTitle}</h2>
              </div>
              <p className="max-w-[34rem] text-[#B9C3D8]">{lab.page.studioLede}</p>
            </div>
            <ProductPreview shots={previewShots} figureLabels={figureLabels} />
          </div>
          <div className="stage-ramp absolute inset-x-0 bottom-0 h-[2px]" aria-hidden="true" />
        </section>

        {/* 6. 3D Deliverable Vault vitrine + open 6-book case + canonical FUSE prism CSV dock. */}
        <section id="hasil" className="border-t border-[#67779B]/18 px-6 py-24 md:px-10 lg:px-14">
          <div data-entrance="" className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-[#E0C58E]/80 bg-[#E0C58E]/28 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#112250] dark:border-[#E0C58E]/35 dark:bg-[#1C3163]/85 dark:text-[#E0C58E]">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-[#3B507D] dark:bg-[#E0C58E]" />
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

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#3B507D]/28 bg-[#FCF9F5] px-6 py-4 shadow-[var(--fuse-shadow-soft)] dark:border-[#E0C58E]/34 dark:bg-[#112250]">
            <div className="flex items-center gap-3">
              <svg aria-hidden="true" viewBox="28 28 44 44" className="size-6 shrink-0">
                <path d="M 50,50 L 30.8,50 Q 44.62,44.62 50,30.8 Z" fill="var(--fuse-prism-nw, #E0C58E)" />
                <path d="M 50,50 L 50,30.8 Q 55.38,44.62 69.2,50 Z" fill="var(--fuse-prism-mid, #3B507D)" />
                <path d="M 50,50 L 50,69.2 Q 44.62,55.38 30.8,50 Z" fill="var(--fuse-prism-mid, #3B507D)" />
                <path d="M 50,50 L 69.2,50 Q 55.38,55.38 50,69.2 Z" fill="var(--fuse-prism-se, #112250)" />
              </svg>
              <p className="text-sm text-muted-foreground">{l.mapNist} · {l.mapIso}</p>
            </div>
            <MatrixDownload rows={matrix} label={l.loop.download} />
          </div>
        </section>

        {/* 7. Swiss two-column editorial FAQ split with FUSE heritage aperture seal. */}
        <section id="faq" className="border-t border-[#67779B]/18 px-6 py-24 md:px-10 lg:px-14">
          <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.38fr)] lg:items-start">
            <div data-entrance="" className="lg:sticky lg:top-24">
              <p className="inline-flex items-center gap-2 rounded-full border border-[#E0C58E]/80 bg-[#E0C58E]/28 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#112250] dark:border-[#E0C58E]/35 dark:bg-[#1C3163]/85 dark:text-[#E0C58E]">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-[#3B507D] dark:bg-[#E0C58E]" />
                {l.pills.faq}
              </p>
              <h2 className="font-wide mt-4 text-balance text-[clamp(2rem,3vw,3.1rem)] leading-[1.04]">{l.faqHeading}</h2>
              <div className="fuse-instrument mt-8 hidden w-fit rounded-2xl border border-[#3B507D]/28 bg-[#FCF9F5] p-5 shadow-[var(--fuse-shadow-soft)] lg:block dark:border-[#67779B]/26 dark:bg-[#112250]">
                <svg aria-hidden="true" viewBox="0 0 100 100" className="size-24">
                  <circle cx="50" cy="50" r="46" fill="none" stroke="#67779B" strokeOpacity="0.32" strokeWidth="1" />
                  <circle cx="50" cy="50" r="37" fill="none" stroke="#112250" strokeOpacity="0.32" strokeWidth="1" strokeDasharray="2 5" />
                  <path d="M 50,50 L 24,50 Q 42.6,42.6 50,24 Z" fill="var(--fuse-prism-nw, #E0C58E)" />
                  <path d="M 50,50 L 50,24 Q 57.4,42.6 76,50 Z" fill="var(--fuse-prism-mid, #3B507D)" />
                  <path d="M 50,50 L 50,76 Q 42.6,57.4 24,50 Z" fill="var(--fuse-prism-mid, #3B507D)" />
                  <path d="M 50,50 L 76,50 Q 57.4,57.4 50,76 Z" fill="var(--fuse-prism-se, #112250)" />
                  <circle cx="50" cy="50" r="6" fill="var(--card)" stroke="#E0C58E" strokeWidth="1.75" />
                </svg>
              </div>
            </div>
            <div>
              <Faq items={l.faq} defaultOpen={0} />
            </div>
          </div>
        </section>

        {/* 8. Deep Night Blue & Warm Gold heritage closing chamber with Descending Arch Crest. */}
        <section id="mulai" className="border-t border-[#67779B]/18 px-6 py-24 md:px-10 lg:px-14">
          <div className="fuse-sapphire-chamber relative mx-auto max-w-[68rem] overflow-hidden rounded-[2rem]">
            <div className="fuse-prism-beam absolute inset-0" aria-hidden="true" />
            <div className="fuse-double-frame pointer-events-none absolute inset-3 rounded-[1.5rem]" aria-hidden="true" />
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
            <div className="relative px-6 pb-16 pt-8 text-center md:px-12 md:pb-20">
              <Corak variant="pita" base={false} className="pointer-events-none absolute inset-0 opacity-65" />
              <div className="relative">
                <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.26em] text-[#E0C58E]">
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 fill-none stroke-current" strokeWidth="1.5">
                    <path d="M12 2V22M2 12H22M5 5L19 19M19 5L5 19" />
                  </svg>
                  {l.pills.start}
                </p>
                <h2 className="font-wide mt-4 text-balance text-[clamp(2.2rem,3.8vw,3.8rem)] leading-[1.04] text-[#FCF9F5]">{l.closingTitle}</h2>
                <p className="mx-auto mt-5 max-w-[40rem] text-[#F5F0EA]">{l.closingLede}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 border-t border-[#E0C58E]/26 bg-[#0A1533]/42 px-6 py-6">
              <Link
                href={cta.href}
                className="inline-flex h-12 items-center rounded-full bg-[#E0C58E] px-7 text-sm font-semibold text-[#0A1533] shadow-[0_14px_30px_-14px_rgb(10_21_51/0.75)] transition-colors hover:bg-[#F0DCAD]"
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
        </section>
      </div>
    </PageTransition>
  );
}
