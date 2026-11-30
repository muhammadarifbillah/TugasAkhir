import Link from "next/link";
import { Info } from "lucide-react";
import { auth } from "@/auth";
import { Faq } from "@/components/landing/faq";
import { Corak } from "@/components/landing/corak";
import { GateLoop } from "@/components/landing/loop/gate-loop";
import { LorongSuite } from "@/components/landing/lorong/lorong-suite";
import { COPY, langOf } from "@/components/landing/lorong/copy";
import { DELIVERABLE_FILES } from "@/components/landing/lorong/facts";
import { MatrixDownload } from "@/components/landing/matrix-download";
import { primaryCta } from "@/components/landing/primary-cta";
import { PageTransition } from "@/components/page-transition";
import { getDictionary } from "@/lib/i18n";
import { GATE_MAPPING, gateFacts } from "@/lib/landing-facts";

interface HomePageProps {
  params: Promise<{ lang: string }>;
}

export default async function HomePage({ params }: HomePageProps) {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  const l = dict.landing;
  const lab = COPY[langOf(lang)];
  const session = await auth();
  const cta = primaryCta(lang, Boolean(session?.user));

  const stageDict = dict.stages as unknown as Record<string, { name: string; steps: Record<string, { label: string }> }>;
  const stepLabel = (code: string, id: string) => stageDict[code]?.steps?.[id]?.label ?? id;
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

  return (
    <PageTransition>
      <div className="landing text-foreground">
        {/* The corridor is the hero: five stages you walk through, not a shelf you scroll past. */}
        <LorongSuite lang={lang} />

        <section id="masalah" className="border-t border-[#9aa9b8]/12 px-6 py-24 md:px-10 lg:px-14">
          <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-muted-foreground/60">{l.pills.problem}</p>
          <div className="mt-6 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <h2 className="font-wide max-w-[24ch] text-[clamp(2rem,3.2vw,3.4rem)] leading-[1.02]">{l.problemTitle}</h2>
            <div className="max-w-[38rem] space-y-5 text-muted-foreground">
              <p>
                <span className="text-4xl font-semibold text-foreground">{l.problemStat}</span>{" "}
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground/60">{l.problemStatSource}</span>
              </p>
              <ul className="space-y-3">
                {l.problemList.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <Info className="mt-0.5 size-4 shrink-0 text-[#65798c]" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Workflow kept whole: the five stages, their NIST tasks and ISO controls. It is painted on the
            corridor's first wall, so the band bleeds to the right edge instead of floating in a card. */}
        <section id="tahap" className="wall-band relative overflow-hidden border-t border-[#9aa9b8]/12 py-24">
          <Corak variant="bidang" className="pointer-events-none absolute inset-0" />
          <div className="relative px-6 md:px-10 lg:px-14">
            <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-muted-foreground/60">{l.pills.gates}</p>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
              <h2 className="font-wide max-w-[26ch] text-[clamp(2rem,3.2vw,3.4rem)] leading-[1.02]">{l.loop.title}</h2>
              <p className="max-w-[34rem] text-muted-foreground">{l.loop.lede}</p>
            </div>
          </div>
          {/* Full bleed: the lane enters at the left wall and leaves through the right wall. */}
          <div className="relative mt-14">
            <GateLoop gates={loopGates} labels={{ ...l.loop, nist: l.mapNist, iso: l.mapIso, artifact: l.mapArtifact }} matrix={matrix} />
          </div>
        </section>

        <section id="hasil" className="border-t border-[#9aa9b8]/12 px-6 py-24 md:px-10 lg:px-14">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-muted-foreground/60">{lab.page.outputsKicker}</p>
              <h2 className="font-wide mt-4 max-w-[26ch] text-[clamp(2rem,3.2vw,3.4rem)] leading-[1.02]">{lab.page.outputsTitle}</h2>
            </div>
            <p className="max-w-[30rem] text-muted-foreground">{lab.page.outputsBody}</p>
          </div>
          <ol className="mt-14 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {DELIVERABLE_FILES.map((item, i) => (
              <li key={item.file} className="border-t border-[#9aa9b8]/20 pt-4">
                <span className="font-mono text-[10px] tracking-[0.2em] text-[#65798c]">
                  {String(i + 1).padStart(2, "0")} · {item.kind}
                </span>
                <p className="mt-2 text-[0.95rem] leading-snug text-foreground">{lab.scene.deliverables[i]}</p>
                <p className="mt-1 font-mono text-[11px] text-muted-foreground/70">{item.file}</p>
              </li>
            ))}
          </ol>
          <div className="mt-12 flex flex-wrap items-center gap-4 border-t border-[#9aa9b8]/20 pt-8">
            <MatrixDownload rows={matrix} label={l.loop.download} />
            <p className="text-sm text-muted-foreground">{l.mapNist} · {l.mapIso}</p>
          </div>
        </section>

        <section id="batasan" className="border-t border-[#9aa9b8]/12 px-6 py-24 md:px-10 lg:px-14">
          <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-muted-foreground/60">{l.pills.limits}</p>
          <h2 className="font-wide mt-4 max-w-[32ch] text-[clamp(2rem,3.2vw,3.4rem)] leading-[1.02]">{l.limitsSectionTitle}</h2>
          <div className="mt-10 grid gap-12 lg:grid-cols-2">
            <div>
              <h3 className="text-lg font-semibold">{l.limitsTitle}</h3>
              <ul className="mt-4 divide-y divide-[#9aa9b8]/12">
                {l.limits.map((item) => (
                  <li key={item} className="flex items-start gap-3 py-3.5 text-muted-foreground">
                    <Info className="mt-0.5 size-4 shrink-0 text-[#65798c]" aria-hidden="true" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-semibold">{l.faqHeading}</h3>
              <div className="mt-4">
                <Faq items={l.faq} defaultOpen={0} />
              </div>
            </div>
          </div>
        </section>

        <section id="mulai" className="border-t border-[#9aa9b8]/12 px-6 py-28 md:px-10 lg:px-14">
          <div className="mx-auto max-w-[54rem] text-center">
            <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-muted-foreground/60">{l.pills.start}</p>
            <h2 className="font-wide mt-4 text-balance text-[clamp(2.2rem,3.8vw,3.8rem)] leading-[1]">{l.closingTitle}</h2>
            <p className="mx-auto mt-5 max-w-[40rem] text-muted-foreground">{l.closingLede}</p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={cta.href}
                className="inline-flex h-11 items-center rounded-full bg-[#a50018] px-6 text-sm font-semibold text-foreground transition-colors hover:bg-[#586a79]"
              >
                {l[cta.label]}
              </Link>
              <Link
                href="#tahap"
                className="inline-flex h-11 items-center rounded-full border border-[#9aa9b8]/30 px-6 text-sm font-medium transition-colors hover:border-[#9aa9b8]/70"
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
