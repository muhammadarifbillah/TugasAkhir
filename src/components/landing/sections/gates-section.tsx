import { SectionTitle } from "../landing-section";
import type { LoopGate } from "../landing-data";
import { VerdictBoard, type VerdictBoardLabels } from "./verdict-board";

export function GatesSection({
  title,
  lede,
  gates,
  labels,
}: {
  title: string;
  lede: string;
  gates: readonly LoopGate[];
  labels: VerdictBoardLabels;
}) {
  return (
    <section id="tahap" className="landing-grid-light syn-band-light syn-band-light-wash scroll-mt-0 border-t border-border/30 bg-background py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6 sm:px-8">
        <div className="max-w-[44rem]">
          <SectionTitle>{title}</SectionTitle>
          <p className="mt-4 max-w-[56ch] text-base leading-relaxed text-muted-foreground sm:text-lg">{lede}</p>
        </div>
        <div className="mt-12">
          <VerdictBoard gates={gates} labels={labels} />
        </div>
      </div>
    </section>
  );
}
