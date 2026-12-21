import type { MatrixRow } from "@/lib/matrix-csv";
import { Award, BookOpen, FileCode2, FileText, GitBranch, ShieldCheck } from "lucide-react";
import { SectionTitle } from "../landing-section";
import type { Deliverable } from "../landing-data";
import { MatrixDownload } from "../matrix-download";

const DELIVERABLE_ICONS: Record<Deliverable["id"], typeof FileText> = {
  manual: BookOpen,
  iso: ShieldCheck,
  matrix: FileText,
  source: FileCode2,
  repo: GitBranch,
  badge: Award,
};

/** The two documents get the large cells; their chapter list is the real table of contents. */
const LARGE: readonly Deliverable["id"][] = ["manual", "iso"];

function Cell({ d, matrix, downloadLabel }: { d: Deliverable; matrix: MatrixRow[]; downloadLabel: string }) {
  const Icon = DELIVERABLE_ICONS[d.id] ?? FileText;
  const large = LARGE.includes(d.id);
  return (
    <li
      data-bento={large ? "lg" : "sm"}
      data-bento-id={d.id}
      className={`landing-bento-card flex flex-col rounded-2xl border-2 border-border/55 p-6 text-foreground ${
        large ? "syn-band-dark syn-surface-dark sm:col-span-2 lg:row-span-2 sm:p-7" : "syn-card-paper"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/55 bg-primary/12 text-primary">
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <span className="truncate font-mono text-xs text-muted-foreground">{d.file}</span>
        </span>
        <span className="shrink-0 rounded-md border border-border/55 bg-secondary/75 px-2.5 py-0.5 text-xs font-semibold text-foreground">{d.kind}</span>
      </div>
      <h3 className={`mt-4 font-semibold tracking-[-0.02em] text-foreground ${large ? "text-xl" : "text-lg"}`}>{d.title}</h3>
      {d.summary && <p className="mt-2 text-base leading-relaxed text-muted-foreground sm:text-sm">{d.summary}</p>}

      {large && d.chapters.length > 0 && (
        <ol className="mt-6 divide-y divide-border/25 rounded-xl border border-border/45 bg-fuse-ink/80 shadow-[var(--fuse-sheen,none)]">
          {d.chapters.map((c, i) => (
            <li key={c.title} className="flex items-baseline gap-3 px-4 py-2.5 font-mono text-sm transition-colors hover:bg-primary/10">
              <span className="tabular-nums text-primary">{String(i + 1).padStart(2, "0")}</span>
              <span className="text-foreground">{c.title}</span>
            </li>
          ))}
        </ol>
      )}

      {d.id === "matrix" && (
        <div className="mt-auto pt-6">
          <MatrixDownload rows={matrix} label={downloadLabel} />
        </div>
      )}
    </li>
  );
}

export function ResultsSection({
  title,
  body,
  deliverables,
  matrix,
  downloadLabel,
}: {
  title: string;
  body: string;
  deliverables: readonly Deliverable[];
  matrix: MatrixRow[];
  downloadLabel: string;
}) {
  return (
    <section id="hasil" data-visual="audit-pack" className="landing-dots syn-band-light syn-band-light-wash scroll-mt-0 border-t border-border/30 bg-background py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6 sm:px-8">
        <div className="max-w-[44rem]">
          <SectionTitle>{title}</SectionTitle>
          <p className="mt-4 max-w-[56ch] text-base leading-relaxed text-muted-foreground sm:text-lg">{body}</p>
        </div>

        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {deliverables.map((d) => (
            <Cell key={d.id} d={d} matrix={matrix} downloadLabel={downloadLabel} />
          ))}
        </ul>
      </div>
    </section>
  );
}
