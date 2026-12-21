import { auth } from "@/auth";
import { LiveSecuritySandbox } from "@/components/landing/live-security-sandbox";
import { COPY, langOf } from "@/components/landing/lorong/copy";
import { BOOKS } from "@/components/landing/lorong/facts";
import { LorongSuite } from "@/components/landing/lorong/lorong-suite";
import { LazySecurityScanner3D } from "@/components/landing/scanner-3d-lazy";
import { primaryCta } from "@/components/landing/primary-cta";
import { ClosingSection } from "@/components/landing/sections/closing-section";
import { FaqSection } from "@/components/landing/sections/faq-section";
import { GatesSection } from "@/components/landing/sections/gates-section";
import { KeyFacts } from "@/components/landing/sections/key-facts";
import { ProblemSection } from "@/components/landing/sections/problem-section";
import { ResultsSection } from "@/components/landing/sections/results-section";
import { StudioSection } from "@/components/landing/sections/studio-section";
import { StandardsStrip } from "@/components/landing/standards-strip";
import { PageTransition } from "@/components/page-transition";
import { getDictionary } from "@/lib/i18n";
import { AI_PROVIDERS, GATE_MAPPING, gateFacts } from "@/lib/landing-facts";
import {
  SCANNER_NAMES,
  buildDeliverables,
  buildKeyFacts,
  buildLoopGates,
  buildMatrix,
  buildPreviewShots,
  fillComparison,
  scoreFormula,
} from "@/components/landing/landing-data";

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
  const loopGates = buildLoopGates(
    gateFacts(),
    GATE_MAPPING,
    l.steps,
    (code, id) => stageDict[code]?.steps?.[id]?.label ?? id,
  );
  const matrix = buildMatrix(loopGates);
  const keyFacts = buildKeyFacts(l.facts);
  const previewShots = buildPreviewShots(l.previewShots);
  const comparison = {
    caption: l.comparison.caption,
    columns: l.comparison.columns as [string, string, string],
    rows: fillComparison(l.comparison.rows, { scanners: SCANNER_NAMES.join(", "), formula: scoreFormula(l.comparison.severity) }),
  };
  const deliverables = buildDeliverables(BOOKS, lab.scene.deliverables, l.deliverableSummaries);

  const gateLabels = {
    hint: l.loop.hint,
    substeps: l.loop.substeps,
    substepsTitle: l.loop.substepsTitle,
    statusPass: l.gates.statusPass,
    statusFail: l.gates.statusFail,
    statusLocked: l.gates.statusLocked,
    exampleNote: l.gates.exampleNote,
    nist: l.mapNist,
    iso: l.mapIso,
    artifact: l.mapArtifact,
    returnLabel: l.loop.returnLabel,
    returnNote: l.loop.returnNote,
  };

  return (
    <PageTransition>
      <div className="landing landing-audit text-foreground">
        <LorongSuite lang={lang} primary={session?.user ? { href: cta.href, label: l.ctaDashboard } : undefined} />
        <StandardsStrip label={l.stripLabel} items={l.stripItems} tools={SCANNER_NAMES} />
        <ProblemSection
          title={l.problemTitle}
          lede={l.problemLede}
          stat={l.problemStat}
          source={l.problemStatSource}
          sourceUrl={l.problemStatUrl}
          newTab={l.newTab}
          comparison={comparison}
          sandboxLead={l.sandboxLead}
        >
          <LiveSecuritySandbox lang={lang} scannerSlot={<LazySecurityScanner3D lang={lang} />} />
        </ProblemSection>
        <KeyFacts title={l.facts.title} lede={l.factsLede} facts={keyFacts} />
        <GatesSection title={l.loop.title} lede={l.loop.lede} gates={loopGates} labels={gateLabels} />
        <StudioSection
          title={l.previewTitle}
          lede={lab.page.studioLede}
          shots={previewShots}
          surfaceLabels={{ label: dict.settings.themeTitle, dark: dict.settings.themeDark, light: dict.settings.themeLight }}
        />
        <ResultsSection
          title={lab.page.outputsTitle}
          body={lab.page.outputsBody}
          deliverables={deliverables}
          matrix={matrix}
          downloadLabel={l.loop.download}
        />
        <FaqSection heading={l.faqHeading} lede={l.faqLede} scope={l.faqScope} help={{ ...l.faqHelp, href: `/${lang}/guide` }} items={l.faq} providers={AI_PROVIDERS} scanners={SCANNER_NAMES} />
        <ClosingSection
          problem={l.closingProblem}
          title={l.closingTitle}
          lede={l.closingLede}
          highlights={l.closingHighlights}
          cta={{ href: cta.href, label: l[cta.label] }}
          secondaryLabel={l.ctaGates}
        />
      </div>
    </PageTransition>
  );
}
