"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { AlertTriangle, CheckCircle2, CircleDashed, GitPullRequestArrow, Lightbulb, ListPlus, Loader2, Pencil, ScanSearch, ShieldAlert, Sparkles, Trash2, X, type LucideIcon } from "lucide-react";
import { smallButton } from "@/components/new-project/option-group";
import { FINDING_FIELDS } from "@/components/studio/brief-sheet";
import { RecommendationCard, type RecommendationRow } from "@/components/studio/studio-views";
import type { StageOneCheck } from "@/components/studio/use-stage-one-check";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { BriefFinding, BriefTab } from "@/lib/brief-findings";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { MAX_APPLIED_RECS, isSeriousFinding } from "@/lib/recommendation-meta";
import { severityRank } from "@/lib/severity";
import type { WaitingBrief } from "@/lib/stage-one";
import type { ProposalItem } from "@/lib/stage-one-check";
import { cn } from "@/lib/utils";
import { fieldLabel } from "@/lib/wizard-detail";
import { optionCopy } from "@/lib/wizard-options";

export const FINDINGS_ID = "stage-one-findings";
export const FINDINGS_NOTICE_ID = "stage-one-findings-notice";
const CHECK_ID = "stage-one-check";

/** Focuses the first of these suggestions, out of its fold if it is in one; the heading when none of them can be chosen. */
export function focusFinding(ids: readonly string[]) {
  const box = [...document.querySelectorAll<HTMLInputElement>("input[data-suggestion]:enabled")].find((el) => ids.includes(el.dataset.suggestion!));
  const fold = box?.closest("details");
  if (fold) fold.open = true;
  (box ?? document.getElementById(FINDINGS_ID))?.focus();
  box?.scrollIntoView({ block: "center" });
}

/** As in stage-one-check, which would bring the prompt and every dictionary to the browser. */
export const PROPOSAL_STEPS: readonly ProposalItem["step"][] = ["scope", "stack", "security", "data"];
/** Shown before the rest is folded away. */
const SHOWN_EXTRA = 5;
const SHOWN_CHANGES = 8;

type AdditionKind = "requirements" | "data";

export interface StageOneFindingsProps {
  lang: string;
  dict: Dictionary;
  findings: BriefFinding[];
  /** The suggested changes that are still open. */
  items: ProposalItem[];
  recommendations: RecommendationRow[];
  /** Accepted suggestions the brief has no place for. */
  additions: Record<AdditionKind, string[]>;
  checkedAt: string | null;
  /** There was a check, and this has changed since. */
  outdated: "brief" | "additions" | null;
  check: StageOneCheck;
  hasModel: boolean;
  /** Another request about Stage 1 runs, or its result is on the way. */
  busy: boolean;
  readOnly: boolean;
  approved: boolean;
  waiting: WaitingBrief | null;
  /** Something is still empty that Stage 1 cannot be approved without. */
  blocked: boolean;
  notice: string | null;
  error: string | null;
  /** Of the ticks at the extra suggestions, which are saved by themselves. */
  extraError: string | null;
  /** The suggested changes that are ticked but not applied. */
  ticked: ReadonlySet<string>;
  onTick: (ids: ReadonlySet<string>) => void;
  onAccept: (ids: string[]) => void;
  onIgnore: (ids: string[]) => void;
  onFix: (tab: BriefTab, field?: string) => void;
  onToggleExtra: (rec: RecommendationRow) => void;
  onRemove: (kind: AdditionKind, text: string) => void;
}

const muted = "text-xs leading-relaxed text-muted-foreground";
const row = "flex flex-wrap items-start justify-between gap-x-3 gap-y-2 rounded-lg border border-[var(--border-subtle)] bg-background p-3 text-xs";
const foldLink = "w-fit cursor-pointer rounded-md text-xs font-medium text-[var(--accent-ink)] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
/** Not `disabled`: focus would fall away, and the keyboard would skip the button. */
const waits = "aria-disabled:cursor-not-allowed aria-disabled:opacity-60";

export function proposalText({ target, value }: ProposalItem, dict: Dictionary): string {
  if (typeof value === "object" && !Array.isArray(value)) {
    return Object.entries(value).map(([field, v]) => `${fieldLabel(dict, `needs.stack.${field}`)}: ${v}`).join(" · ");
  }
  const name = (text: string) =>
    target === "roles" ? optionCopy(dict, "roles", text).name : target === "dataTags" ? optionCopy(dict, "data", text).name : text;
  const text = [value].flat().map(name).join(", ");
  return target.startsWith("idea.") ? `${fieldLabel(dict, target)}: ${text}` : text;
}

/** What accepting a suggested change does. */
function effectText({ target }: ProposalItem, dict: Dictionary): string {
  const { effects } = dict.studio.findings;
  return target.startsWith("idea.") ? fmt(effects.idea, { field: fieldLabel(dict, target) }) : effects[target as Exclude<keyof typeof effects, "idea">];
}

/** Suggested changes in the order of the sub-steps; those for one and the same place, of which only one fits, together. */
function byPlace(items: readonly ProposalItem[]): ProposalItem[][] {
  const places: ProposalItem[][] = [];
  for (const item of [...items].sort((a, b) => PROPOSAL_STEPS.indexOf(a.step) - PROPOSAL_STEPS.indexOf(b.step))) {
    const one = item.target === "stack" || item.target.startsWith("idea.");
    const same = one && places.find(([first]) => first.target === item.target);
    if (same) same.push(item);
    else places.push([item]);
  }
  return places;
}

function Group({ icon: Icon, title, count, children }: { icon: LucideIcon; title: string; count: number; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2.5 border-t border-[var(--border-subtle)] pt-4">
      <h4 id={id} className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Icon className="size-4 shrink-0 text-[var(--accent-mid)]" aria-hidden="true" />
        {title}
        <Badge variant="secondary" className="tabular-nums">{count}</Badge>
      </h4>
      {children}
    </section>
  );
}

function CheckRow({ lang, dict, checkedAt, outdated, check, hasModel, busy, readOnly, waiting, clean }: Omit<StageOneFindingsProps, "findings"> & { clean: boolean }) {
  const { studio: s } = dict;
  const f = s.findings;
  const { running, outcome } = check;
  const steps = s.stageSteps as Record<string, string>;
  const time = checkedAt && new Date(checkedAt).toLocaleString(lang, { dateStyle: "medium", timeStyle: "short" });
  const state = running
    ? running === "all" ? f.checking : fmt(f.checkingStep, { step: steps[running] })
    : outcome?.kind === "cancelled"
      ? f.cancelled
      : outcome?.kind === "incomplete"
        ? f.incomplete
        : outcome?.kind === "done" && outcome.step
          ? fmt(f.stepDone, { step: steps[outcome.step] })
          : time
            ? fmt(clean ? f.clean : f.checked, { time })
            : outcome?.kind === "done" ? f.changedMeanwhile : outdated === "brief" ? f.outdated : outdated ? f.outdatedContent : f.unchecked;
  const good = !running && time !== null && (!outcome || outcome.kind === "done");
  const warn = !running && (outcome?.kind === "incomplete" || (outcome?.kind === "done" && !outcome.step && !time) || (outdated !== null && !time));
  const Icon = running ? Loader2 : good ? CheckCircle2 : warn ? AlertTriangle : CircleDashed;
  // Who has checked before knows what it does.
  const hinted = !readOnly && !running && (waiting !== null || !hasModel || (!time && !outcome));

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-3 rounded-lg border p-3",
        good && clean ? "border-success/35 bg-[var(--success-surface)]" : warn ? "border-warning/35 bg-[var(--warning-surface)]" : "border-[var(--border-subtle)] bg-[var(--surface-inset)]",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-60 items-start gap-2">
          <Icon
            className={cn("mt-0.5 size-4 shrink-0", running ? "animate-spin text-[var(--accent-mid)] motion-reduce:animate-none" : good ? "text-success" : warn ? "text-warning" : "text-muted-foreground")}
            aria-hidden="true"
          />
          {/* The server may be in another time zone. */}
          <p role="status" suppressHydrationWarning className="text-[13px] font-medium leading-relaxed text-foreground">{state}</p>
        </div>
        {!readOnly && (!waiting || running) && (
          <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
            <Button
              id={CHECK_ID}
              type="button"
              size="sm"
              variant="outline"
              disabled={!hasModel}
              aria-disabled={running !== null || busy}
              aria-busy={running !== null}
              aria-describedby={hinted ? `${CHECK_ID}-hint` : undefined}
              onClick={() => running === null && !busy && void check.run()}
              className={cn(waits, "max-sm:flex-1")}
            >
              <Sparkles aria-hidden="true" />
              {time || outdated || outcome ? f.checkAgain : f.check}
            </Button>
            {check.cancel && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  // This button leaves the page with the check, and so does the other one while a change waits.
                  document.getElementById(waiting ? FINDINGS_ID : CHECK_ID)?.focus();
                  check.cancel?.();
                }}
              >
                <X aria-hidden="true" /> {dict.workspace.cancelTurn}
              </Button>
            )}
          </div>
        )}
      </div>
      {hinted && (
        <div id={`${CHECK_ID}-hint`} className={muted}>
          {waiting ? (
            f.checkWaits
          ) : !hasModel ? (
            <>
              {s.noModel} {s.briefSheet.aiOptional}{" "}
              <Link href={`/${lang}/settings`} className="font-semibold text-[var(--accent-ink)] underline underline-offset-2">{s.addApiKey}</Link>
            </>
          ) : (
            f.checkHint
          )}
        </div>
      )}
      {outcome?.kind === "failed" && !running && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-xs font-medium text-danger">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 basis-48">{outcome.error}</span>
          {/* For the whole brief the button above does the same. */}
          {outcome.step && !readOnly && !waiting && (
            <button type="button" onClick={() => !busy && void check.run(outcome.step)} className={smallButton}>{dict.errors.tryAgain}</button>
          )}
        </div>
      )}
    </div>
  );
}

function Attention({ dict, findings, readOnly, blocked, onFix }: StageOneFindingsProps) {
  const f = dict.studio.findings;
  if (findings.length === 0) {
    return (
      <p className="flex items-start gap-2 border-t border-[var(--border-subtle)] pt-4 text-xs leading-relaxed text-foreground">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
        {f.noAttention}
      </p>
    );
  }
  // Without a stack Stage 1 cannot be approved, so that comes before everything the user may leave.
  const must = ({ id }: BriefFinding) => id === "stack" || id === "emptyStack";
  const sorted = [...findings.filter(must), ...findings.filter((finding) => !must(finding))];
  return (
    <Group icon={AlertTriangle} title={f.attention} count={findings.length}>
      <p className={muted}>{f.attentionHint}{!blocked && !readOnly && ` ${f.attentionOptional}`}</p>
      <ul className="grid grid-cols-1 gap-2">
        {sorted.map(({ id, kind, text: found, tab }) => {
          const text = kind === "conflict" ? found : id === "stack" ? f.missingStack : fmt(f.missing, { name: found });
          const warn = kind === "conflict" || id === "stack";
          return (
            <li key={id} className={cn(row, "items-center", warn && "border-warning/35 bg-[var(--warning-surface)]")}>
              <span className="flex min-w-0 flex-1 basis-60 items-start gap-2 leading-relaxed text-foreground">
                {warn ? (
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
                ) : (
                  <CircleDashed className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                )}
                {text}
              </span>
              {!readOnly && (
                <button type="button" aria-label={`${f.fix}: ${text}`} onClick={() => onFix(tab, FINDING_FIELDS[id])} className={smallButton}>
                  <Pencil className="size-3" aria-hidden="true" /> {f.fix}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </Group>
  );
}

function Changes({ dict, items, busy, readOnly, approved, waiting, ticked, onTick, onAccept, onIgnore }: StageOneFindingsProps) {
  const id = useId();
  const f = dict.studio.findings;
  const unreadable = waiting !== null && waiting.changes === null;
  const places = byPlace(items);
  const chosen = places.flat().map((item) => item.id).filter((item) => ticked.has(item));
  const off = busy || unreadable || chosen.length === 0;
  // Those for one place are never split by the fold.
  let shown = 0;
  while (shown < places.length && places.slice(0, shown).flat().length < SHOWN_CHANGES) shown++;
  const folded = places.slice(shown);

  /** Goes on with the suggestion after it, else the one before it: the button that was pressed is gone. */
  const ignore = (item: ProposalItem) => {
    const order = places.flat();
    const at = order.indexOf(item);
    flushSync(() => onIgnore([item.id]));
    for (const near of [...order.slice(at + 1), ...order.slice(0, at).reverse()]) {
      const box = document.getElementById(`${id}-${near.id}`);
      box?.focus();
      // One inside the fold cannot take focus.
      if (box && document.activeElement === box) return;
    }
    document.getElementById(FINDINGS_ID)?.focus();
  };

  const choose = (item: ProposalItem | null, place: ProposalItem[], on: boolean) => {
    const next = new Set(ticked);
    for (const other of place) next.delete(other.id);
    if (item && on) next.add(item.id);
    onTick(next);
  };
  const option = (item: ProposalItem, place: ProposalItem[]) => {
    const single = place.length === 1;
    // The line above it names the field already.
    const text = item.target.startsWith("idea.") ? [item.value].flat().join(", ") : proposalText(item, dict);
    return (
      <li key={item.id} className={cn(row, "has-[input:checked]:border-[var(--accent-mid)] has-[input:checked]:bg-[var(--accent-soft)]")}>
        <label className={cn("flex min-w-0 flex-1 basis-52 items-start gap-2.5", !readOnly && "cursor-pointer")}>
          {!readOnly && (
            <input
              id={`${id}-${item.id}`}
              type={single ? "checkbox" : "radio"}
              name={single ? undefined : `${id}-${item.target}`}
              value={item.id}
              data-suggestion={item.id}
              checked={ticked.has(item.id)}
              onChange={() => choose(item, place, !single || !ticked.has(item.id))}
              // Not behind the buttons at the bottom when it takes focus.
              className="mt-0.5 size-4 shrink-0 scroll-mb-44 accent-primary"
            />
          )}
          <span className="grid min-w-0 grid-cols-1 gap-0.5">
            {single && <span className="text-[11px] leading-snug text-muted-foreground">{effectText(item, dict)}</span>}
            <span className="text-[13px] font-medium leading-relaxed text-foreground wrap-anywhere">{text}</span>
          </span>
        </label>
        {!readOnly && (
          <button type="button" aria-label={`${f.ignore}: ${proposalText(item, dict)}`} onClick={() => ignore(item)} className={cn(smallButton, "scroll-mb-44 max-sm:ms-6")}>
            {f.ignore}
          </button>
        )}
      </li>
    );
  };

  const cards = (list: ProposalItem[][]) =>
    list.map((place) =>
      place.length === 1 ? (
        <ul key={place[0].id}>{option(place[0], place)}</ul>
      ) : (
        <fieldset key={place[0].target} className="grid min-w-0 grid-cols-1 gap-2 rounded-lg border border-dashed border-[var(--border-strong)] px-3 pb-3 pt-1">
          <legend className="px-1 text-xs font-semibold text-foreground">{readOnly ? effectText(place[0], dict) : fmt(f.pickOne, { effect: effectText(place[0], dict) })}</legend>
          <ul className="grid grid-cols-1 gap-2">{place.map((item) => option(item, place))}</ul>
          {!readOnly && (
            <label className="flex cursor-pointer items-center gap-2.5 px-3 text-xs text-foreground">
              <input
                type="radio"
                name={`${id}-${place[0].target}`}
                value=""
                checked={!place.some((item) => ticked.has(item.id))}
                onChange={() => choose(null, place, false)}
                className="size-4 shrink-0 scroll-mb-44 accent-primary"
              />
              {f.pickNone}
            </label>
          )}
        </fieldset>
      ),
    );

  return (
    <Group icon={GitPullRequestArrow} title={f.changes} count={items.length}>
      {readOnly ? <p className={muted}>{f.changesClosed}</p> : !unreadable && <p className={muted}>{f.changesHint}</p>}
      {cards(places.slice(0, shown))}
      {folded.length > 0 && (
        <details>
          <summary className={foldLink}>{fmt(f.more, { n: folded.flat().length })}</summary>
          <div className="mt-2 grid grid-cols-1 gap-2.5">{cards(folded)}</div>
        </details>
      )}
      {!readOnly && (
        // In reach however long the list is.
        <div className="sticky bottom-0 z-10 -mx-4 grid grid-cols-1 gap-2 border-t border-[var(--border-subtle)] bg-card px-4 py-3">
          {(approved || waiting) && (
            <p className="flex items-start gap-2 rounded-lg border border-warning/35 bg-[var(--warning-surface)] px-3 py-2 text-xs leading-relaxed text-foreground">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
              {unreadable ? f.changesUnreadable : waiting ? f.changesWaiting : f.changesApproved}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" aria-disabled={off} onClick={() => !off && onAccept(chosen)} className={cn(waits, "max-sm:flex-1")}>
              {chosen.length > 0 ? fmt(f.applyCount, { n: chosen.length }) : f.apply}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                document.getElementById(FINDINGS_ID)?.focus();
                onIgnore(items.map((item) => item.id));
              }}
            >
              {f.ignoreAll}
            </Button>
          </div>
        </div>
      )}
    </Group>
  );
}

/** What the AI found, with the ticks that later stages go by: the serious findings, all in view, or the extra suggestions. */
function Recommendations({ dict, rows, serious, readOnly, error, onToggle }: Pick<StageOneFindingsProps, "dict" | "readOnly"> & { rows: RecommendationRow[]; serious: boolean; error: string | null; onToggle: (rec: RecommendationRow) => void }) {
  const f = dict.studio.findings;
  const sorted = [...rows].sort((a, b) => severityRank(a.severity) - severityRank(b.severity));
  const cards = (list: RecommendationRow[]) =>
    list.map((rec) => <RecommendationCard key={rec.id} rec={rec} dict={dict} stageCode="analysis" optionalCheck hideCategory onToggleApplied={readOnly ? undefined : onToggle} />);
  const shown = serious ? sorted.length : SHOWN_EXTRA;
  const folded = sorted.slice(shown);
  return (
    <Group icon={serious ? ShieldAlert : Lightbulb} title={serious ? f.serious : f.extra} count={rows.length}>
      {!readOnly && <p className={muted}>{serious ? f.seriousHint : f.extraHint}</p>}
      {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
      <div className="grid grid-cols-1 gap-2">{cards(sorted.slice(0, shown))}</div>
      {folded.length > 0 && (
        <details>
          <summary className={foldLink}>{fmt(f.more, { n: folded.length })}</summary>
          <div className="mt-2 grid grid-cols-1 gap-2">{cards(folded)}</div>
        </details>
      )}
    </Group>
  );
}

function Additions({ dict, additions, readOnly, waiting, onRemove }: StageOneFindingsProps) {
  const { studio: s } = dict;
  const f = s.findings;
  const [asked, setAsked] = useState<{ kind: AdditionKind; text: string } | null>(null);
  const steps = { requirements: s.stageSteps.security, data: s.stageSteps.data };
  const list = (["requirements", "data"] as const).flatMap((kind) => additions[kind].map((text) => ({ kind, text })));
  return (
    <Group icon={ListPlus} title={f.additions} count={list.length}>
      {!readOnly && <p className={muted}>{f.additionsHint}</p>}
      <ul className="grid grid-cols-1 gap-2">
        {list.map(({ kind, text }) => (
          <li key={`${kind} ${text}`} className={row}>
            <span className="grid min-w-0 flex-1 basis-52 grid-cols-1 gap-0.5">
              <span className="text-[11px] text-muted-foreground">{steps[kind]}</span>
              <span className="text-[13px] leading-relaxed text-foreground wrap-anywhere">{text}</span>
            </span>
            {!readOnly && (
              <button type="button" aria-label={`${f.remove}: ${text}`} onClick={() => setAsked({ kind, text })} className={smallButton}>
                <Trash2 className="size-3" aria-hidden="true" /> {f.remove}
              </button>
            )}
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={asked !== null}
        onOpenChange={(open) => !open && setAsked(null)}
        title={f.removeTitle}
        description={asked && <span className="wrap-anywhere">{`${fmt(f.removeText, { text: asked.text, step: steps[asked.kind] })}${waiting ? ` ${f.removeWaiting}` : ""}`}</span>}
        confirmLabel={f.remove}
        cancelLabel={s.cancelEdit}
        closeLabel={dict.common.close}
        variant="destructive"
        onConfirm={() => {
          if (asked) onRemove(asked.kind, asked.text);
        }}
      />
    </Group>
  );
}

/** What the built-in rules and the AI say about the brief, in the order the user has to deal with it. */
export function StageOneFindings(props: StageOneFindingsProps) {
  const { dict, findings, items, recommendations, additions, readOnly, notice, error, extraError, onToggleExtra } = props;
  const f = dict.studio.findings;
  /** Whether the last tick was at a serious finding: what went wrong with it is told there. */
  const [atSerious, setAtSerious] = useState(false);
  const serious = recommendations.filter(isSeriousFinding);
  const extra = recommendations.filter((rec) => !isSeriousFinding(rec));
  const used = recommendations.filter((rec) => rec.isApplied).length;
  const toggle = (here: boolean) => (rec: RecommendationRow) => {
    setAtSerious(here);
    onToggleExtra(rec);
  };
  const errorAt = (here: boolean) => (atSerious === here ? extraError : null);
  return (
    <section aria-labelledby={FINDINGS_ID} // Clipped, not hidden: that would be the box the buttons stick to.
    className="card-elevated overflow-clip rounded-[12px] border border-[var(--border-subtle)] bg-card">
      <div className="fuse-card-header flex items-center gap-2 px-4 py-2.5">
        <ScanSearch className="size-4 shrink-0 text-[var(--accent-mid)]" aria-hidden="true" />
        <h3
          id={FINDINGS_ID}
          tabIndex={-1}
          className="-mx-1 rounded-sm px-1 text-xs font-semibold uppercase tracking-[0.12em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {dict.studio.stageSteps.recommendations}
        </h3>
      </div>
      <div className="grid grid-cols-1 gap-4 p-4">
        <CheckRow {...props} clean={findings.length + items.length + recommendations.length === 0} />
        {/* Always mounted, so that the result is announced. */}
        <div
          id={FINDINGS_NOTICE_ID}
          role="status"
          className={notice ? "flex items-start gap-2 rounded-lg border border-success/35 bg-[var(--success-surface)] px-3 py-2 text-xs leading-relaxed text-success" : "sr-only"}
        >
          {notice && <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />}
          {notice}
        </div>
        {error && (
          <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-danger">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}
        <Attention {...props} />
        {serious.length > 0 && <Recommendations dict={dict} readOnly={readOnly} serious rows={serious} error={errorAt(true)} onToggle={toggle(true)} />}
        {items.length > 0 && <Changes {...props} />}
        {extra.length > 0 && <Recommendations dict={dict} readOnly={readOnly} serious={false} rows={extra} error={errorAt(false)} onToggle={toggle(false)} />}
        {used > MAX_APPLIED_RECS && (
          <p role="status" className="flex items-start gap-2 rounded-lg border border-warning/35 bg-[var(--warning-surface)] px-3 py-2 text-xs leading-relaxed text-foreground">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
            {fmt(f.tooMany, { n: used, max: MAX_APPLIED_RECS })}
          </p>
        )}
        {additions.requirements.length + additions.data.length > 0 && <Additions {...props} />}
      </div>
    </section>
  );
}
