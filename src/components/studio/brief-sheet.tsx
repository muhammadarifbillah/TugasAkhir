"use client";

import { useId, type ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Clock3,
  Globe,
  Layers,
  Loader2,
  Minus,
  Pencil,
  Plus,
  ShieldCheck,
  Smartphone,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { smallButton } from "@/components/new-project/option-group";
import { StageOneCompare } from "@/components/studio/stage-one-compare";
import { StageSection } from "@/components/studio/stage-section";
import { ThemePreview } from "@/components/new-project/theme-preview";
import { TypeSkeleton } from "@/components/new-project/type-skeleton";
import { CategoryIcon } from "@/components/site-art/category-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { EditBriefProject } from "@/lib/brief-edit";
import { briefFindings, type BriefFinding, type BriefTab } from "@/lib/brief-findings";
import { projectBriefView } from "@/lib/brief-view";
import { defaultDesignPrefs, parseDesignPrefs } from "@/lib/design-prefs";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { ownStack } from "@/lib/language-plan";
import { isLayoutId } from "@/lib/layout-styles";
import { normalizeTargets } from "@/lib/platform";
import { parseNeeds } from "@/lib/project-needs";
import { safeParse } from "@/lib/safe-parse";
import { parseSecurity } from "@/lib/security-controls";
import { categoryForTemplate, type CategoryId } from "@/lib/site-categories";
import { findTheme } from "@/lib/site-themes";
import { record, type BriefChange } from "@/lib/stage-one";
import { cn } from "@/lib/utils";
import { parseUxPrefs } from "@/lib/ux-prefs";
import { controlName, fieldLabel, fieldValue, templateText } from "@/lib/wizard-detail";
import { overridesFromSaved } from "@/lib/wizard-model";
import { optionCopy, ownEntry } from "@/lib/wizard-options";

/**
 * "changed" waits beside a Stage 1 the user approved; "waiting" beside one nobody approved, left behind by a brief that
 * could not be read.
 */
export type BriefSheetState = "unused" | "used" | "changed" | "waiting";

/** Where the Edit brief dialog asks for these. */
export const STACK_FIELD = '[data-field="needs.stack.mode"]';
export const FINDING_FIELDS: Partial<Record<BriefFinding["id"], string>> = {
  "idea.problem": "#editBriefIdea-problem",
  "idea.audience": "#editBriefIdea-audience",
  "idea.auto": "#editBriefIdea-problem",
  stack: STACK_FIELD,
};

const TARGET_ICONS = { web: Globe, mobile: Smartphone };
/** Differences shown before the rest is folded away; a replaced value is never split from its new one. */
const SHOWN_CHANGES = 6;

/** A part of the brief to fill or fix, and where; `field` is a selector on that tab. */
interface OpenPart {
  tab: BriefTab;
  name: string;
  field?: string;
}
type EditAt = (tab?: BriefTab, field?: string) => void;

/** What is stored, never the suggestions that stand in for it elsewhere. */
function readBrief(brief: EditBriefProject, dict: Dictionary) {
  const { wizard: w } = dict;
  const category = categoryForTemplate(brief.template)?.id ?? null;
  const design = safeParse(() => parseDesignPrefs(brief.designPrefs));
  const ux = safeParse(() => parseUxPrefs(brief.uxPrefs));
  const needs = safeParse(() => parseNeeds(brief.needs));
  const security = safeParse(() => parseSecurity(brief.security));
  const targets = normalizeTargets(brief.targets);
  const theme = record(brief.theme);
  const later = new Set(needs?.laterFeatures);
  const names = (ids: string[]) => ids.map((id) => optionCopy(dict, "laterFeatures", String(id), category).name);
  const sections: { tab: BriefTab; name: string; raw: unknown; read: unknown }[] = [
    { tab: "design", name: w.stepDesign, raw: brief.designPrefs, read: design },
    { tab: "ux", name: w.stepUx, raw: brief.uxPrefs, read: ux },
    { tab: "needs", name: w.stepNeeds, raw: brief.needs, read: needs },
    { tab: "security", name: w.stepSecurity, raw: brief.security, read: security },
  ];
  const unread = sections.filter((section) => section.read === null);
  return {
    category,
    design,
    ux,
    needs,
    security,
    targets,
    idea: overridesFromSaved(brief).idea,
    theme: findTheme(String(theme.themeId), String(theme.paletteId)),
    layoutId: isLayoutId(theme.layoutId) ? theme.layoutId : undefined,
    type: templateText(dict, brief.template) || brief.template || w.notFilled,
    now: names(brief.features.filter((id) => !later.has(id))),
    later: names(brief.features.filter((id) => later.has(id))),
    empty: unread.filter(({ raw }) => (raw ?? null) === null),
    unreadable: unread.filter(({ raw }) => (raw ?? null) !== null),
  };
}
type ReadBrief = ReturnType<typeof readBrief>;

/** What the brief says about each part of Stage 1, in a few words. */
export function briefSays(brief: EditBriefProject, dict: Dictionary): Record<"scope" | "stack" | "security" | "data", string> {
  const { wizard: w, studio: s } = dict;
  const { type, needs, security } = readBrief(brief, dict);
  const own = Object.values(ownStack(needs) ?? {}).filter((value) => typeof value === "string" && value);
  return {
    scope: `${type}, ${fmt(s.briefSheet.featureCount, { n: brief.features.length })}`,
    stack: own.length > 0 ? own.join(", ") : needs?.stack.mode === "ai" ? s.parts.leftToAi : w.notFilled,
    security: security ? `${w.security.level.items[security.level].name}, ${fmt(s.parts.controls, { n: security.controls.length })}` : w.notFilled,
    data: !security ? w.notFilled : security.data.length > 0 ? security.data.map((tag) => optionCopy(dict, "data", tag).name).join(", ") : s.briefSheet.noPersonalData,
  };
}

function Cell({ title, icon: Icon, className, children }: { title: string; icon: LucideIcon; className?: string; children: ReactNode }) {
  return (
    <div className={cn("grid min-w-0 content-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3", className)}>
      <h5 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
        <Icon className="size-3.5 shrink-0 text-[var(--accent-mid)]" aria-hidden="true" />
        {title}
      </h5>
      {children}
    </div>
  );
}

function Chips({ names, icon: Icon, planned }: { names: string[]; icon: LucideIcon; planned?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {names.map((name, i) => (
        <li
          key={i}
          className={cn(
            "inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-xs leading-snug",
            planned ? "border-dashed border-[var(--border-strong)] text-muted-foreground" : "border-[var(--accent-ring)] bg-[var(--accent-soft)] text-foreground",
          )}
        >
          <Icon className="size-3 shrink-0" aria-hidden="true" />
          <span className="min-w-0 wrap-anywhere">{name}</span>
        </li>
      ))}
    </ul>
  );
}

const muted = "text-xs leading-relaxed text-muted-foreground";

/** The parts of the stack as layers, the one the visitor sees on top. */
function StackCell({ dict, read: { needs }, state, chosen, readOnly }: { dict: Dictionary; read: ReadBrief; state: BriefSheetState; chosen: boolean; readOnly: boolean }) {
  const { wizard: w, studio: s } = dict;
  const open = needs?.stack.mode === "ai" && !chosen;
  const stack = ownStack(needs);
  const layers = stack
    ? ["framework", "language", "database", "hosting"].flatMap((field) => (stack[field] ? [{ field, value: String(stack[field]) }] : []))
    : [];
  return (
    <Cell title={w.coverage.stack} icon={Layers}>
      {layers.length > 0 ? (
        <ul className="grid gap-1">
          {layers.map(({ field, value }) => (
            <li key={field} className="grid gap-x-2 rounded-md border border-[var(--accent-ring)] bg-[var(--accent-soft)] px-2 py-1">
              <span className="text-[11px] text-muted-foreground">{stackField(dict, field)}</span>
              <span className="min-w-0 text-xs font-semibold text-foreground wrap-anywhere">{value}</span>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <span aria-hidden="true" className="grid gap-1">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-3 rounded border border-dashed border-[var(--border-strong)]" />
            ))}
          </span>
          <p className={muted}>
            {open ? `${s.briefSheet.stackUndecided}${readOnly ? "" : ` ${s.briefSheet.stackWays[state]}`}` : needs?.stack.mode === "ai" ? s.briefSheet.stackByAi : w.notFilled}
          </p>
        </>
      )}
    </Cell>
  );
}

/** One mark per control: filled when active, open when its risk was accepted. */
function SecurityCell({ dict, read: { security } }: { dict: Dictionary; read: ReadBrief }) {
  const { wizard: w, studio: s } = dict;
  return (
    <Cell title={w.summarySecurity} icon={ShieldCheck}>
      {security ? (
        <>
          <p className="grid gap-0.5 text-xs text-foreground">
            <span className="font-semibold">{`${w.security.level.label}: ${w.security.level.items[security.level].name}`}</span>
            <span>{fmt(s.briefSheet.securityCount, { n: security.controls.length, m: security.waived.length })}</span>
            {security.off?.length ? <span className="wrap-anywhere">{fmt(s.briefSheet.securityOff, { n: security.off.length, names: security.off.map((id) => controlName(dict, id)).join(", ") })}</span> : null}
          </p>
          <span aria-hidden="true" className="flex flex-wrap gap-1">
            {security.controls.map((id) => (
              <span key={id} className="size-2.5 rounded-[3px] border border-transparent bg-success" />
            ))}
            {security.waived.map((id) => (
              <span key={id} className="size-2.5 rounded-[3px] border-2 border-warning!" />
            ))}
          </span>
        </>
      ) : (
        <p className={muted}>{w.notFilled}</p>
      )}
    </Cell>
  );
}

function SheetBody({
  dict,
  brief,
  read,
  state,
  stackChosen,
  readOnly,
  onEdit,
  children,
}: {
  dict: Dictionary;
  brief: EditBriefProject;
  read: ReadBrief;
  state: BriefSheetState;
  stackChosen: boolean;
  readOnly: boolean;
  onEdit: EditAt;
  /** The main action, beside the name. */
  children?: ReactNode;
}) {
  const { studio: s, wizard: w } = dict;
  const { category, design, ux, needs, targets, theme, idea } = read;
  const themeIds = theme && { themeId: theme.theme.id, paletteId: theme.palette.id };
  const roles = needs ? [...needs.roles.map((id) => optionCopy(dict, "roles", id).name), ...needs.customRoles] : [];
  const shownDesign = design ?? defaultDesignPrefs(category, themeIds, targets);
  const told = (["problem", "audience"] as const).filter((field) => idea?.[field]?.trim());
  const empty: OpenPart[] = [
    ...(targets.length === 0 ? [{ tab: "details" as const, name: w.targets.label, field: '[data-field="targets"]' }] : []),
    ...(category && brief.features.length === 0 ? [{ tab: "details" as const, name: w.summaryFeatures }] : []),
    ...(needs && roles.length === 0 ? [{ tab: "needs" as const, name: w.needs.roles.label, field: '[data-field="needs.roles"]' }] : []),
    ...briefFindings(brief, dict)
      // Without the needs as a whole, the stack is not a gap of its own.
      .filter(({ id, kind }) => kind === "missing" && (id !== "stack" || (needs !== null && !stackChosen)))
      .map(({ id, tab, text }) => ({ tab, name: text, field: FINDING_FIELDS[id] })),
    ...read.empty,
  ];

  const openParts = (title: string, parts: OpenPart[], tone?: string) =>
    parts.length > 0 && (
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className={cn("me-0.5 font-semibold", tone ?? "text-foreground")}>{title}</span>
        {parts.map(({ tab, name, field }) =>
          readOnly ? (
            <span key={name} className="rounded-md border border-dashed border-[var(--border-strong)] px-2 py-1 text-[11px] text-muted-foreground">{name}</span>
          ) : (
            <button key={name} type="button" aria-label={`${w.summaryEdit}: ${name}`} onClick={() => onEdit(tab, field)} className={cn(smallButton, "border-dashed")}>
              <Plus className="size-3" aria-hidden="true" />
              {name}
            </button>
          ),
        )}
      </div>
    );

  return (
    <div className="@container grid gap-4">
      <div className="grid gap-4 @lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] @lg:gap-5">
        <div className="grid min-w-0 content-start gap-3">
          <div className="grid gap-1.5">
            <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent-ink)]">
              <CategoryIcon id={category} className="size-4 shrink-0" />
              {read.type}
            </p>
            {/* In the site's own typeface, as its visitors will read it. */}
            <h4 className="line-clamp-3 text-2xl font-bold leading-tight text-foreground wrap-anywhere" style={{ fontFamily: theme?.theme.tokens.font }}>
              {brief.name}
            </h4>
            {design?.brand.tagline && <p className="text-sm text-muted-foreground wrap-anywhere">{design.brand.tagline}</p>}
          </div>
          {targets.length > 0 && (
            <ul className="flex flex-wrap items-center gap-1.5">
              {targets.map((target) => {
                const Icon = TARGET_ICONS[target];
                return (
                  <li key={target}>
                    <Badge variant="outline">
                      <Icon className="size-3" aria-hidden="true" />
                      {optionCopy(dict, "targets", target).name}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          )}
          {brief.description.trim() && <p className="line-clamp-4 text-[13px] leading-relaxed text-foreground wrap-anywhere">{brief.description.trim()}</p>}
          {told.length > 0 && (
            <dl className="grid gap-2 border-s-2 border-[var(--accent-ring)] ps-3 text-xs">
              {told.map((field) => (
                <div key={field}>
                  <dt className="text-[11px] text-muted-foreground">{w.idea[field].label}</dt>
                  <dd className="line-clamp-3 text-foreground wrap-anywhere">{idea![field]}</dd>
                </div>
              ))}
            </dl>
          )}
          {children}
        </div>
        <div className="min-w-0">
          {themeIds ? (
            <ThemePreview
              category={category}
              {...themeIds}
              layoutId={read.layoutId}
              dict={dict}
              design={{ ...shownDesign, brand: { ...shownDesign.brand, name: shownDesign.brand.name || brief.name } }}
              ux={ux ?? undefined}
              targets={targets}
              outputLanguage={brief.outputLanguage}
            />
          ) : (
            <div className="grid gap-2">
              <div className="h-44 overflow-hidden rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-inset)]">
                {category && <TypeSkeleton category={category} />}
              </div>
              <p className="text-xs text-muted-foreground">{`${w.summaryTheme}: ${w.notFilled}`}</p>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-3 @2xl:grid-cols-5">
        <Cell title={category ? s.briefSheet.firstRelease : w.summaryFeatures} icon={Check} className={read.later.length > 0 ? "@2xl:col-span-3" : "@2xl:col-span-5"}>
          {read.now.length > 0 ? <Chips names={read.now} icon={Check} /> : <p className={muted}>{category ? w.notFilled : w.summaryFeaturesNone}</p>}
        </Cell>
        {read.later.length > 0 && (
          <Cell title={w.needs.later.label} icon={Clock3} className="@2xl:col-span-2">
            <Chips names={read.later} icon={Clock3} planned />
          </Cell>
        )}
      </div>

      <div className="grid gap-3 @lg:grid-cols-3">
        <Cell title={w.needs.roles.label} icon={UserRound}>
          {roles.length > 0 ? <Chips names={roles} icon={UserRound} /> : <p className={muted}>{w.notFilled}</p>}
        </Cell>
        <StackCell dict={dict} read={read} state={state} chosen={stackChosen} readOnly={readOnly} />
        <SecurityCell dict={dict} read={read} />
      </div>

      {openParts(s.briefSheet.unreadable, read.unreadable, "text-warning")}
      {openParts(w.notFilled, empty)}

      <details className="group/all rounded-xl border border-[var(--border-subtle)]">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open/all:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
          {s.briefSheet.allChoices}
        </summary>
        <dl className="grid gap-x-6 gap-y-4 border-t border-[var(--border-subtle)] p-3 text-xs @lg:grid-cols-2">
          {projectBriefView(brief, dict).map((section) => (
            <div key={section.id} className="min-w-0">
              <dt className="font-semibold text-foreground">{section.title}</dt>
              <dd className="mt-1.5 grid gap-2">
                {section.rows.map((row) => (
                  <div key={row.key} className="grid gap-0.5">
                    <span className="text-[11px] text-muted-foreground">{row.label}</span>
                    <span className="whitespace-pre-line leading-relaxed text-foreground wrap-anywhere">{row.value}</span>
                  </div>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}

function stackField(dict: Dictionary, field: string): string {
  return (ownEntry(dict.wizard.needs.stack.fields, field) as { label: string } | undefined)?.label ?? field;
}

/** One value of a change as the user knows it, after the name of what it belongs to. */
function changeText(dict: Dictionary, category: CategoryId | null, { step, part }: BriefChange, value: string): string {
  if (!part) return value;
  if (part === "security.data") return value === "none" ? dict.studio.briefSheet.noPersonalData : fieldValue(dict, category, part, value);
  const label =
    part === "summary" ? dict.workspace.scopeTitle : step === "stack" ? stackField(dict, part.slice("needs.stack.".length)) : fieldLabel(dict, part);
  return `${label}: ${fieldValue(dict, category, part, value)}`;
}

const WAYS = ["removed", "added"] as const;
type Way = (typeof WAYS)[number];
const LISTS = ["targets", "features", "needs.laterFeatures", "needs.roles", "security.waived", "security.data"];
/** One value in the place of another, such as a new description. */
const replaces = ({ part, added, removed }: BriefChange) => part !== undefined && !LISTS.includes(part) && added.length === 1 && removed.length === 1;

function Changes({ dict, category, changes }: { dict: Dictionary; category: CategoryId | null; changes: BriefChange[] }) {
  const { studio: s } = dict;
  const steps = [...new Set(changes.map(({ step }) => step))].map((step) => {
    const own = changes.filter((change) => change.step === step);
    const lines = (way: Way) => own.filter((change) => !replaces(change)).flatMap((change) => change[way].map((value) => [{ way, text: changeText(dict, category, change, value) }]));
    // What was replaced stays beside what replaced it; then what goes away, which the user could miss, and last what comes.
    const groups = [
      ...own.filter(replaces).map((change) => WAYS.map((way) => ({ way, text: changeText(dict, category, change, change[way][0]) }))),
      ...lines("removed"),
      ...lines("added"),
    ];
    let shown = 0;
    while (shown < groups.length && groups.slice(0, shown).flat().length < SHOWN_CHANGES) shown++;
    return { step, open: groups.slice(0, shown).flat(), folded: groups.slice(shown).flat(), language: own.find((change) => change.rewritten)?.rewritten };
  });
  if (steps.length === 0) return <p className="text-xs text-foreground">{s.briefSheet.sameContent}</p>;

  type Items = { way: Way; text: string }[];
  const counts = (items: Items) =>
    WAYS.map((way) => [way, items.filter((item) => item.way === way).length] as const)
      .filter(([, n]) => n > 0)
      .map(([way, n]) => fmt(way === "removed" ? s.briefSheet.removedCount : s.briefSheet.addedCount, { n }))
      .join(", ");
  const list = (items: Items) => (
    <ul className="grid gap-1.5">
      {items.map(({ way, text }, i) => {
        const Icon = way === "added" ? Plus : Minus;
        return (
          <li key={i} className="grid gap-x-2 gap-y-1 text-xs @md:grid-cols-[6.5rem_minmax(0,1fr)]">
            <Badge variant={way === "added" ? "success" : "danger"} className="self-start justify-self-start text-[11px]">
              <Icon className="size-3" aria-hidden="true" />
              {s.briefSheet[way]}
            </Badge>
            <span className="min-w-0 whitespace-pre-line leading-relaxed text-foreground wrap-anywhere">{text}</span>
          </li>
        );
      })}
    </ul>
  );
  return (
    <div className="@container grid gap-2">
      {steps.map(({ step, open, folded, language }) => (
        <div key={step} data-change={step} className="grid gap-2 rounded-lg border border-[var(--border-subtle)] bg-card p-3">
          <h5 className="text-xs font-semibold text-foreground">
            {s.stageSteps[step]}
            {/* So that a list whose additions are folded away does not read as a loss only. */}
            {folded.length > 0 && <span className="font-normal text-muted-foreground">{` · ${counts([...open, ...folded])}`}</span>}
          </h5>
          {open.length > 0 && list(open)}
          {folded.length > 0 && (
            <details>
              <summary className="w-fit cursor-pointer rounded-md text-xs font-medium text-[var(--accent-ink)] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {fmt(s.briefSheet.more, { n: folded.length, counts: counts(folded) })}
              </summary>
              <div className="mt-2">{list(folded)}</div>
            </details>
          )}
          {language && (
            <p className="text-xs leading-relaxed text-foreground">
              {fmt(s.briefSheet.rewritten[step], { language: (ownEntry(dict.dashboard.languages, language) as string | undefined) ?? language })}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

/** The brief as a picture of the user's own site, with the one button that brings it into Stage 1. */
export function BriefSheet({
  dict,
  brief,
  state,
  canFill = false,
  notice,
  changes,
  stackChosen,
  busy,
  editing,
  error,
  readOnly,
  extra,
  onUse,
  onEdit,
}: {
  dict: Dictionary;
  brief: EditBriefProject;
  state: BriefSheetState;
  /** With "used": parts of Stage 1 are empty that this brief can fill. */
  canFill?: boolean;
  /** How the last request went, under the header: above it, it would push the Edit button away from the pointer. */
  notice?: ReactNode;
  /** What applying would change in Stage 1; null when the brief cannot be read. Only for "changed" and "waiting". */
  changes: BriefChange[] | null;
  /** Stage 1 has a stack, also when the brief leaves it to the AI. */
  stackChosen: boolean;
  busy: boolean;
  /** The Edit dialog waits for the saved brief. */
  editing: boolean;
  error: string | null;
  readOnly: boolean;
  /** Settings that go with the brief, at the bottom of its frame. */
  extra?: ReactNode;
  /** Also called while `busy`: the caller sends one request at a time. */
  onUse: () => void;
  onEdit: EditAt;
}) {
  const id = useId();
  const { studio: s } = dict;
  const b = s.briefSheet;
  const read = readBrief(brief, dict);
  const pending = state === "changed" || state === "waiting";
  const blocked = pending && changes === null;

  const action = !readOnly && (
    <div className="grid justify-items-start gap-2">
      <Button
        id="use-brief"
        type="button"
        // Not `disabled`: focus would fall away while the request runs.
        aria-disabled={busy}
        aria-busy={busy}
        aria-describedby={pending ? undefined : `${id}-hint`}
        onClick={blocked ? () => onEdit(read.unreadable[0]?.tab) : onUse}
        className="aria-disabled:cursor-progress aria-disabled:opacity-70 max-sm:w-full"
      >
        {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : blocked ? <Pencil aria-hidden="true" /> : <Check aria-hidden="true" />}
        {blocked ? b.fix : pending ? b.apply : b.use}
      </Button>
      {!pending && <p id={`${id}-hint`} className={muted}>{b.useHint}</p>}
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-danger">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
  const body = (children?: ReactNode) => (
    <SheetBody dict={dict} brief={brief} read={read} state={state} stackChosen={stackChosen} readOnly={readOnly} onEdit={onEdit}>
      {children}
    </SheetBody>
  );

  return (
    <StageSection
      id="stage-one-brief"
      number={1}
      title={s.briefCardTitle}
      purpose={s.parts.brief}
      bodyClassName=""
      badge={<Badge variant={state === "used" ? "success" : "warning"}>{state === "unused" ? b.stateUnused : pending ? b.statePending : b.stateUsed}</Badge>}
      action={!readOnly && (
        <Button type="button" size="sm" variant="outline" className="h-7 border-[var(--border-strong)]" onClick={() => onEdit()} aria-busy={editing}>
          {editing ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Pencil className="size-3.5" aria-hidden="true" />}
          {s.editBrief}
        </Button>
      )}
    >
      {notice}
      {state === "used" && canFill && action && <div className="border-b border-[var(--border-subtle)] p-4">{action}</div>}

      {pending && (
        <div className="grid gap-3 border-b border-[var(--border-subtle)] bg-[var(--warning-surface)] p-4">
          <div className="grid gap-1">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden="true" />
              {state === "changed" ? b.changedTitle : b.waitingTitle}
            </h4>
            <p className="text-xs leading-relaxed text-foreground">{blocked ? b.unreadableHint : state === "changed" ? b.changedHint : b.waitingHint}</p>
          </div>
          {changes && <Changes dict={dict} category={read.category} changes={changes} />}
          {action}
        </div>
      )}

      {state === "unused" ? (
        <div className="p-4">{body(action)}</div>
      ) : (
        <details className="group/sheet">
          <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-secondary/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)]"
              style={read.theme ? { background: read.theme.palette.bg, color: read.theme.palette.ink, boxShadow: `inset 0 -5px 0 ${read.theme.palette.accent}` } : undefined}
            >
              <CategoryIcon id={read.category} className="size-4" />
            </span>
            <span className="grid min-w-0 flex-1 gap-0.5">
              {pending && <span className="text-[11px] font-semibold text-warning">{b.newBrief}</span>}
              <span className="truncate text-sm font-semibold text-foreground">{brief.name}</span>
              <span className="text-xs text-muted-foreground">
                {[read.type, read.targets.map((target) => optionCopy(dict, "targets", target).name).join(", "), read.category && fmt(b.featureCount, { n: brief.features.length })]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              {read.unreadable.length > 0 && (
                <span className="text-xs font-medium text-warning">{`${b.unreadable}: ${read.unreadable.map(({ name }) => name).join(", ")}`}</span>
              )}
            </span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open/sheet:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
          </summary>
          <div className="border-t border-[var(--border-subtle)] p-4">{body()}</div>
        </details>
      )}
      <StageOneCompare dict={dict} folded={state !== "unused"} />
      {extra && <div className="border-t border-[var(--border-subtle)] px-4 py-3">{extra}</div>}
    </StageSection>
  );
}
