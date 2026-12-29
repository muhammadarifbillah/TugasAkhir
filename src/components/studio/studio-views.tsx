"use client";

import { useState } from "react";
import { CheckCircle2, ChevronRight, Circle, ExternalLink, Loader2, Pencil, Wand2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { CodeViewer } from "@/components/studio/code-editor";
import { fmt } from "@/lib/format";
import { levelBadgeClass, severityRank, severityVariant } from "@/lib/severity";
import { scoreBadgeVariant, scoreBand, scoreBgClass } from "@/lib/project-stats";
import { recommendationStep, splitInnovation } from "@/lib/recommendation-meta";
import { findingHoldsStage, isUxFinding } from "@/lib/stages";
import type { Dictionary } from "@/lib/i18n";

export interface RecommendationRow {
  id: string;
  category: string;
  severity: string;
  title: string;
  content: string;
  suggestedCode: string | null;
  filePath: string | null;
  isApplied: boolean;
  nistControl: { taskCode: string; iso27001Mapping: string[] } | null;
  basis?: string[];
  /** The choices in `basis` as the user knows them; without the ones that have no name any more. */
  basisNames?: string[];
}

type WorkspaceDict = Dictionary["workspace"];

const LEVEL_KEYS: Record<string, keyof WorkspaceDict> = {
  low: "levelLow",
  medium: "levelMedium",
  high: "levelHigh",
  critical: "levelCritical",
  sensitive: "levelSensitive",
  restricted: "levelRestricted",
  confidential: "levelConfidential",
  public: "levelPublic",
  internal: "levelInternal",
};

/** Localised label for a severity / likelihood / classification value. */
export function levelLabel(level: string, dict: Dictionary): string {
  const key = LEVEL_KEYS[level.toLowerCase()];
  return key ? dict.workspace[key] : level;
}

export function SeverityBadge({ level, dict }: { level: string; dict: Dictionary }) {
  return <Badge variant={severityVariant(level)}>{levelLabel(level, dict)}</Badge>;
}

function LevelChip({ level, dict }: { level: string; dict: Dictionary }) {
  if (!level) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={`inline-block rounded border px-1.5 py-0.5 text-[11px] font-medium ${levelBadgeClass(level)}`}>
      {levelLabel(level, dict)}
    </span>
  );
}

/** Title + one-line summary used on the Overview tab of the step-result dialog. */
export function OverviewSummary({ title, text }: { title: string; text: string }) {
  return (
    <div className="space-y-2 text-sm">
      <h4 className="font-semibold text-foreground">{title}</h4>
      <p className="text-muted-foreground">{text}</p>
    </div>
  );
}

export function EmptyResult({ text }: { text: string }) {
  return <p className="text-sm italic text-muted-foreground">{text}</p>;
}

export function NumberedList({
  items,
  tone = "primary",
}: {
  items: string[];
  tone?: "primary" | "success" | "info";
}) {
  const toneClass = {
    primary: "bg-[var(--accent-soft)] text-[var(--accent-ink)]",
    success: "bg-success/15 text-success",
    info: "bg-info/15 text-info",
  }[tone];
  return (
    <ol className="space-y-2">
      {items.map((item, i) => (
        <li
          key={i}
          className="flex items-start gap-2.5 rounded-[10px] border p-2.5 border-[var(--border-subtle)] bg-card"
        >
          <span
            className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${toneClass}`}
            aria-hidden="true"
          >
            {i + 1}
          </span>
          <p className="min-w-0 text-sm text-muted-foreground wrap-anywhere">{item}</p>
        </li>
      ))}
    </ol>
  );
}

export type RecommendationEdit = {
  title?: string;
  content?: string;
  suggestedCode?: string;
};

export function RecommendationCard({
  rec,
  dict,
  onToggleApplied,
  onApply,
  onAutoFix,
  onEdit,
  showNotApplied,
  defaultEditing = false,
  stageCode,
  optionalCheck = false,
  hideCategory = false,
}: {
  rec: RecommendationRow;
  dict: Dictionary;
  onToggleApplied?: (rec: RecommendationRow) => void;
  /** Applies the recommendation's patch now; the chip turns into the action. */
  onApply?: (rec: RecommendationRow) => void | Promise<unknown>;
  onAutoFix?: (rec: RecommendationRow) => void;
  onEdit?: (rec: RecommendationRow, patch: RecommendationEdit) => void;
  /** Read-only view: an unapplied recommendation gets a muted label instead of a toggle. */
  showNotApplied?: boolean;
  defaultEditing?: boolean;
  stageCode?: string;
  /** Stage 1: a checkbox marks optional preferences for later AI context, not a code patch. */
  optionalCheck?: boolean;
  /** The category is the AI's own word, in English; where the choices are named it says nothing more. */
  hideCategory?: boolean;
}) {
  const [editing, setEditing] = useState(defaultEditing);
  const { innovation, title: displayTitle } = splitInnovation(rec.title);
  const stepLabels = optionalCheck && stageCode
    ? recommendationStep(rec.nistControl?.taskCode, stageCode)
        // That is the list the card is in.
        .filter((s) => s !== "recommendations")
        .map((s) => (dict.studio.stageSteps as Record<string, string>)[s] ?? s)
    : [];
  const fromCatalog = Boolean(rec.basis?.includes("catalog"));
  // The form needs a live onEdit; the draft state below is kept so it is back if the stage is reopened.
  const showForm = editing && !!onEdit;
  const [applying, setApplying] = useState(false);
  const [title, setTitle] = useState(rec.title);
  const [content, setContent] = useState(rec.content);
  const [code, setCode] = useState(rec.suggestedCode ?? "");

  function startEdit() {
    setTitle(rec.title);
    setContent(rec.content);
    setCode(rec.suggestedCode ?? "");
    setEditing(true);
  }

  function save() {
    const patch: RecommendationEdit = {};
    if (title.trim() && title !== rec.title) patch.title = title.trim();
    if (content.trim() && content !== rec.content) patch.content = content.trim();
    if (rec.suggestedCode !== null && code !== rec.suggestedCode) patch.suggestedCode = code;
    if (Object.keys(patch).length > 0) onEdit?.(rec, patch);
    setEditing(false);
  }

  return (
    <div className="card-elevated min-w-0 rounded-[12px] border p-3 border-[var(--border-strong)] bg-card">
      <div className="mb-1 flex flex-wrap items-center gap-1.5">
        <SeverityBadge level={rec.severity} dict={dict} />
        {!hideCategory && <Badge variant="muted">{rec.category}</Badge>}
        {rec.nistControl && (
          <Badge variant="outline" className="font-mono text-[11px]">
            {rec.nistControl.taskCode}
          </Badge>
        )}
        {stepLabels.map((label) => (
          <Badge key={label} variant="muted" className="text-[11px]">
            {label}
          </Badge>
        ))}
        {innovation && (
          <Badge variant="info" className="text-[11px]">
            {dict.studio.innovationBadge}
          </Badge>
        )}
        {fromCatalog && (
          <Badge variant="outline" className="text-[11px]">
            {dict.studio.catalogBasis}
          </Badge>
        )}
        {!optionalCheck && onEdit && !showForm && (
          <button
            type="button"
            onClick={startEdit}
            aria-label={dict.studio.editRecommendation}
            title={dict.studio.editRecommendation}
            className="ms-auto inline-flex items-center rounded-md border border-border/35 p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Pencil className="size-3.5" />
          </button>
        )}
        {optionalCheck ? null : onToggleApplied ? (
          <button
            type="button"
            onClick={() => {
              if (onApply && !rec.isApplied) {
                setApplying(true);
                void Promise.resolve(onApply(rec)).finally(() => setApplying(false));
                return;
              }
              onToggleApplied(rec);
            }}
            disabled={applying}
            aria-pressed={rec.isApplied}
            title={rec.isApplied ? dict.studio.markNotApplied : dict.studio.markApplied}
            className={`${onEdit && !showForm ? "" : "ms-auto "}inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
              rec.isApplied
                ? "border-success/40 bg-success/10 text-success hover:bg-success/15"
                : "border-border/35 text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            {applying ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : rec.isApplied ? (
              <CheckCircle2 className="size-3.5" />
            ) : (
              <Circle className="size-3.5" />
            )}
            {applying
              ? dict.studio.applying
              : rec.isApplied
                ? dict.workspace.applied
                : onApply
                  ? dict.studio.applyFix
                  : dict.workspace.notApplied}
          </button>
        ) : (
          <>
            {rec.isApplied && (
              <Badge variant="success" className="ms-auto">
                {dict.workspace.applied}
              </Badge>
            )}
            {!rec.isApplied && showNotApplied && (
              <span className="ms-auto text-[11px] text-muted-foreground">{dict.workspace.notApplied}</span>
            )}
          </>
        )}
      </div>
      {showForm ? (
        <div className="mt-1 space-y-2">
          <div className="space-y-1">
            <label htmlFor={`rec-title-${rec.id}`} className="text-[11px] font-medium text-muted-foreground">
              {dict.studio.editTitle}
            </label>
            <Input
              id={`rec-title-${rec.id}`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={`rec-content-${rec.id}`} className="text-[11px] font-medium text-muted-foreground">
              {dict.studio.editContent}
            </label>
            <Textarea
              id={`rec-content-${rec.id}`}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={4}
              className="text-xs"
            />
          </div>
          {rec.suggestedCode !== null && (
            <div className="space-y-1">
              <label htmlFor={`rec-code-${rec.id}`} className="text-[11px] font-medium text-muted-foreground">
                {dict.studio.editCode}
              </label>
              <Textarea
                id={`rec-code-${rec.id}`}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                rows={6}
                className="font-mono text-[11px]"
              />
            </div>
          )}
          <div className="flex gap-2">
            <Button size="sm" onClick={save}>
              {dict.studio.saveEdit}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setEditing(false)}>
              {dict.studio.cancelEdit}
            </Button>
          </div>
        </div>
      ) : (
        <>
          {optionalCheck ? (
            <label className="flex cursor-pointer items-start gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-primary"
                data-suggestion={rec.id}
                checked={rec.isApplied}
                disabled={!onToggleApplied}
                aria-label={displayTitle}
                onChange={() => onToggleApplied?.(rec)}
              />
              <span className="min-w-0 wrap-anywhere">{displayTitle}</span>
            </label>
          ) : (
            <p className="text-sm font-medium wrap-anywhere">{displayTitle}</p>
          )}
          <p className="mt-1 whitespace-pre-line text-xs text-muted-foreground wrap-anywhere">{rec.content}</p>
          {optionalCheck && rec.basisNames && rec.basisNames.length > 0 && (
            <p className="mt-1.5 text-[11px] text-foreground wrap-anywhere">{fmt(dict.studio.findings.related, { names: rec.basisNames.join(", ") })}</p>
          )}
          {rec.filePath && <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">{rec.filePath}</p>}
          {onAutoFix && rec.suggestedCode && rec.filePath && (
            <Button size="sm" variant="outline" className="mt-2" onClick={() => onAutoFix(rec)}>
              <Wand2 className="size-3" /> {dict.studio.autoFix}
            </Button>
          )}
        </>
      )}
    </div>
  );
}

export function RecommendationList({
  recommendations,
  dict,
  onToggleApplied,
  onApply,
  onAutoFix,
  onEdit,
  showNotApplied,
  stageCode,
  optionalCheck,
}: {
  recommendations: RecommendationRow[];
  dict: Dictionary;
  onToggleApplied?: (rec: RecommendationRow) => void;
  onApply?: (rec: RecommendationRow) => void | Promise<unknown>;
  onAutoFix?: (rec: RecommendationRow) => void;
  onEdit?: (rec: RecommendationRow, patch: RecommendationEdit) => void;
  showNotApplied?: boolean;
  stageCode?: string;
  optionalCheck?: boolean;
}) {
  const sorted = [...recommendations].sort((a, b) => severityRank(a.severity) - severityRank(b.severity));
  return (
    <div className="flex flex-col gap-2">
      {optionalCheck && (
        <>
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent-ink)]">
            {dict.studio.aiMade}
          </p>
          <p className="text-[11px] text-muted-foreground">{dict.studio.selectedRecsHint}</p>
        </>
      )}
      {sorted.map((r) => (
        <RecommendationCard
          key={r.id}
          rec={r}
          dict={dict}
          onToggleApplied={onToggleApplied}
          onApply={onApply}
          onAutoFix={onAutoFix}
          onEdit={onEdit}
          showNotApplied={showNotApplied}
          stageCode={stageCode}
          optionalCheck={optionalCheck}
        />
      ))}
    </div>
  );
}

export function ThreatModelView({
  threats,
  dict,
  showHeatMap = true,
}: {
  threats: Record<string, unknown>[];
  dict: Dictionary;
  showHeatMap?: boolean;
}) {
  const w = dict.workspace;
  return (
    <div className="space-y-4">
      {showHeatMap && (
        <div>
          <h5 className="mb-2 text-sm font-semibold">{w.heatMap}</h5>
          <div className="grid grid-cols-3 gap-2">
            {(["low", "medium", "high"] as const).map((level) => {
              const count = threats.filter((t) => String(t.likelihood ?? "").toLowerCase() === level).length;
              return (
                <div key={level} className={`rounded-lg border p-2 text-center ${levelBadgeClass(level)}`}>
                  <p className="text-lg font-bold tabular-nums">{count}</p>
                  <p className="text-[11px]">{fmt(w.likelihoodOf, { level: levelLabel(level, dict) })}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <div>
        {showHeatMap && <h5 className="mb-2 text-sm font-semibold">{w.threatTable}</h5>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-xs">
            <thead>
              <tr className="border-b text-muted-foreground">
                <th scope="col" className="py-1.5 pe-2 font-medium">{w.colThreat}</th>
                <th scope="col" className="py-1.5 pe-2 font-medium">{w.colLikelihood}</th>
                <th scope="col" className="py-1.5 pe-2 font-medium">{w.colImpact}</th>
                <th scope="col" className="py-1.5 font-medium">{w.colMitigation}</th>
              </tr>
            </thead>
            <tbody>
              {threats.map((t, i) => (
                <tr key={i} className="border-b last:border-0 odd:bg-muted/20">
                  <td className="py-1.5 pe-2 align-top">{String(t.threat ?? "")}</td>
                  <td className="py-1.5 pe-2 align-top">
                    <LevelChip level={String(t.likelihood ?? "")} dict={dict} />
                  </td>
                  <td className="py-1.5 pe-2 align-top">
                    <LevelChip level={String(t.impact ?? "")} dict={dict} />
                  </td>
                  <td className="py-1.5 align-top text-muted-foreground">{String(t.mitigation ?? "—")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/**
 * Classification of a free-text data category from Indonesian or English labels, most restrictive first.
 * An unknown label is returned as written (the text after the last colon), or "" when there is none.
 */
export function classifyData(item: string): string {
  // The brief's own statement that there is no personal data names the very label it rules out.
  if (/^(?:none:|tidak ada data pribadi\b).*\(publi[ck]\)$/i.test(item)) return "public";
  // With "description: label", only the label decides ("Data non-pribadi: rahasia" is Rahasia). A web address is no label.
  const colon = item.search(/:(?!\/\/)(?:[^:]|:(?=\/\/))*$/);
  const written = colon >= 0 ? item.slice(colon + 1).trim() : "";
  const lower = (colon >= 0 ? written : item).toLowerCase();
  // Negations first: only "not public" maps safely (Internal); any other negated label is shown as written.
  const negated = /\b(?:tidak|bukan|non|not)[\s-]+(publik|public|sensitif|sensitive|rahasia|confidential|pribadi|personal|internal|terbatas|restricted|pii|phi)\b/.exec(lower);
  if (negated) return /^publi[ck]$/.test(negated[1]) ? "internal" : written || negated[0];
  if (/\b(phi|health|kesehatan|terbatas|restricted)\b/.test(lower)) return "restricted";
  if (/\b(confidential|rahasia)\b/.test(lower)) return "confidential";
  if (/\b(pii|personal|pribadi|sensitive|sensitif)\b/.test(lower)) return "sensitive";
  if (/\binternal\b/.test(lower)) return "internal";
  if (/\b(public|publik)\b/.test(lower)) return "public";
  return written;
}

export function DataClassificationTable({ items, dict }: { items: string[]; dict: Dictionary }) {
  const w = dict.workspace;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b text-muted-foreground">
            <th scope="col" className="py-1.5 pe-3 font-medium">#</th>
            <th scope="col" className="py-1.5 pe-3 font-medium">{w.colDataType}</th>
            <th scope="col" className="py-1.5 font-medium">{w.colClassification}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((d, i) => (
            <tr key={i} className="border-b last:border-0 odd:bg-muted/20">
              <td className="py-1.5 pe-3 tabular-nums text-muted-foreground">{i + 1}</td>
              <td className="py-1.5 pe-3 font-medium wrap-anywhere">{d}</td>
              <td className="py-1.5">
                <LevelChip level={classifyData(d)} dict={dict} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function severityBreakdown(findings: Record<string, unknown>[]) {
  const count = (sev: string) => findings.filter((f) => String(f.severity ?? "").toLowerCase() === sev).length;
  return {
    critical: count("critical"),
    high: count("high"),
    medium: count("medium"),
    low: count("low"),
    total: findings.length,
  };
}

/** How many findings are about accessibility and UX; "" when none is. */
export function uxFindingsNote(findings: Record<string, unknown>[], dict: Dictionary): string {
  const count = findings.filter(isUxFinding).length;
  return count > 0 ? fmt(dict.workspace.uxFindingsNote, { count }) : "";
}

export function ScoreSummary({
  score,
  findings,
  dict,
}: {
  score: number;
  findings: Record<string, unknown>[];
  dict: Dictionary;
}) {
  const w = dict.workspace;
  const band = scoreBand(score);
  const bandLabel = band === "good" ? w.bandGood : band === "fair" ? w.bandFair : w.bandPoor;
  const b = severityBreakdown(findings);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Badge variant={scoreBadgeVariant(score)} className="px-3 py-1 text-lg tabular-nums">
          {score} / 100
        </Badge>
        <span className="text-sm text-muted-foreground">{bandLabel}</span>
      </div>
      <Progress value={score} indicatorClassName={scoreBgClass(score)} />
      <p className="text-xs text-muted-foreground tabular-nums">
        {b.total > 0 ? fmt(w.scoreBasis, b) : w.noFindingsYet} {uxFindingsNote(findings, dict)}
      </p>
    </div>
  );
}

export function FindingsView({ findings, fixed, dict }: { findings: Record<string, unknown>[]; fixed: Record<string, string> | null; dict: Dictionary }) {
  const b = severityBreakdown(findings);
  const sorted = [...findings].sort((x, y) => severityRank(String(x.severity)) - severityRank(String(y.severity)));
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(["critical", "high", "medium", "low"] as const).map((sev) => (
          <div key={sev} className={`rounded-lg border p-2 text-center ${levelBadgeClass(sev)}`}>
            <p className="text-lg font-bold tabular-nums">{b[sev]}</p>
            <p className="text-[11px]">{levelLabel(sev, dict)}</p>
          </div>
        ))}
      </div>
      {sorted.map((f, i) => (
        <div key={i} className="rounded-xl border border-border/25 bg-card p-3">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <SeverityBadge level={String(f.severity ?? "")} dict={dict} />
            {isUxFinding(f) && <Badge variant="outline">{dict.workspace.uxFinding}</Badge>}
            <span className="text-sm font-medium">{String(f.title ?? "")}</span>
          </div>
          <p className="text-xs text-muted-foreground">{String(f.description ?? "")}</p>
          {typeof f.fix === "string" && <p className="mt-1 text-xs text-success">{f.fix}</p>}
          {findingHoldsStage(f, fixed) && <p className="mt-1 text-xs font-medium text-foreground">{dict.workspace.findingHolds}</p>}
        </div>
      ))}
    </div>
  );
}

/**
 * File list with lazily-mounted, syntax-highlighted previews (Monaco is only
 * created for expanded rows) and an "open in editor" shortcut.
 */
export function CodeFileList({
  files,
  dict,
  onOpenFile,
}: {
  files: [string, string][];
  dict: Dictionary;
  onOpenFile?: (path: string) => void;
}) {
  const [open, setOpen] = useState<Set<string>>(() => new Set(files.length === 1 ? [files[0][0]] : []));
  const w = dict.workspace;
  return (
    <div className="space-y-2">
      {files.map(([path, content]) => {
        const expanded = open.has(path);
        return (
          <div key={path} className="rounded-md border">
            <div className="flex items-center gap-2 px-2 py-1.5">
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() =>
                  setOpen((prev) => {
                    const next = new Set(prev);
                    if (next.has(path)) next.delete(path);
                    else next.add(path);
                    return next;
                  })
                }
                className="flex min-w-0 flex-1 items-center gap-1.5 rounded text-start hover:text-foreground"
                title={w.showCode}
              >
                <ChevronRight className={`size-3.5 shrink-0 transition-transform ${expanded ? "rotate-90" : ""}`} />
                <span className="truncate font-mono text-xs font-medium">{path}</span>
                <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                  {fmt(w.lines, { count: content.split("\n").length })}
                </span>
              </button>
              {onOpenFile && (
                <Button size="sm" variant="ghost" className="h-7 shrink-0 px-2 text-[11px]" onClick={() => onOpenFile(path)}>
                  <ExternalLink className="size-3" /> {w.openInEditor}
                </Button>
              )}
            </div>
            {expanded && (
              <div className="border-t p-2">
                <CodeViewer value={content} path={path} height={260} loadingLabel={dict.studio.loadingEditor} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
