import type { Metadata } from "next";
import Link from "next/link";
import { COPY, langOf } from "@/components/landing/lorong/copy";
import { DELIVERABLE_FILES } from "@/components/landing/lorong/facts";
import { LorongSuite } from "@/components/landing/lorong/lorong-suite";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const en = langOf((await params).lang) === "en";
  return {
    title: en ? "Lab — Evidence Corridor" : "Lab — Lorong Bukti",
    description: en
      ? "FUSE 3D landing prototype: one corridor, five gates, the outputs of each stage."
      : "Prototipe landing 3D FUSE: satu lorong, lima tahap, hasil tiap tahap.",
    robots: { index: false, follow: false },
  };
}

export default async function LabLorongPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const { page, limits, scene } = COPY[langOf(lang)];

  return (
    <div className="landing bg-[#0A1533] text-[#F5F0EA]">
      <LorongSuite lang={lang} />

      <section id="masalah" className="border-t border-[#B9C3D8]/15 px-10 py-24 lg:px-14">
        <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#B9C3D8]/60">{page.problemKicker}</p>
        <div className="mt-6 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <h2 className="font-wide max-w-[24ch] text-[clamp(2rem,3.2vw,3.4rem)] leading-[1.02]">{page.problemTitle}</h2>
          <div className="max-w-[38rem] space-y-6 text-[#B9C3D8]">
            <p>
              <span className="text-4xl font-semibold text-[#F5F0EA]">45%</span> {page.problemStat}
            </p>
            <p>{page.problemBody}</p>
          </div>
        </div>
      </section>

      <section id="keluaran" className="border-t border-[#B9C3D8]/15 px-10 py-24 lg:px-14">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#B9C3D8]/60">{page.outputsKicker}</p>
            <h2 className="font-wide mt-4 max-w-[26ch] text-[clamp(2rem,3.2vw,3.4rem)] leading-[1.02]">{page.outputsTitle}</h2>
          </div>
          <p className="max-w-[30rem] text-[#B9C3D8]">{page.outputsBody}</p>
        </div>
        <ol className="mt-14 grid grid-cols-3 gap-x-10 gap-y-8">
          {DELIVERABLE_FILES.map((item, i) => (
            <li key={item.file} className="border-t border-[#B9C3D8]/20 pt-4">
              <span className="font-mono text-[10px] tracking-[0.2em] text-[#E0C58E]">
                {String(i + 1).padStart(2, "0")} · {item.kind}
              </span>
              <p className="mt-2 text-[0.95rem] leading-snug text-[#F5F0EA]">{scene.deliverables[i]}</p>
              <p className="mt-1 font-mono text-[11px] text-[#B9C3D8]/70">{item.file}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="batasan" className="border-t border-[#B9C3D8]/15 px-10 py-24 lg:px-14">
        <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#B9C3D8]/60">{page.limitsKicker}</p>
        <h2 className="font-wide mt-4 max-w-[26ch] text-[clamp(2rem,3.2vw,3.4rem)] leading-[1.02]">{page.limitsTitle}</h2>
        <ul className="mt-10 max-w-[52rem] divide-y divide-[#B9C3D8]/15">
          {limits.map((item) => (
            <li key={item} className="py-5 text-[#B9C3D8]">
              {item}
            </li>
          ))}
        </ul>
      </section>

      <section id="mulai" className="border-t border-[#B9C3D8]/15 px-10 py-28 lg:px-14">
        <div className="mx-auto max-w-[54rem] text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#B9C3D8]/60">{page.ctaKicker}</p>
          <h2 className="font-wide mt-4 text-[clamp(2.2rem,3.8vw,3.8rem)] leading-[1]">{page.ctaTitle}</h2>
          <p className="mx-auto mt-5 max-w-[40rem] text-[#B9C3D8]">{page.ctaBody}</p>
          <div className="mt-9 flex items-center justify-center gap-3">
            <Link
              href={`/${lang}/register`}
              className="inline-flex h-11 items-center rounded-full bg-[#E0C58E] px-6 text-sm font-semibold text-[#0A1533] transition-colors hover:bg-[#F0DCAD]"
            >
              {page.ctaPrimary}
            </Link>
            <Link
              href={`/${lang}#hasil`}
              className="inline-flex h-11 items-center rounded-full border border-[#B9C3D8]/30 px-6 text-sm font-medium transition-colors hover:border-[#E0C58E]"
            >
              {page.ctaSecondary}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
