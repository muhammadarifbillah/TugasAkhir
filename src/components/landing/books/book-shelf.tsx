"use client";

import { useCallback, useReducer, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { MotionConfig, m, useReducedMotion } from "motion/react";
import {
  Award, BookOpen, Database, Files, GitBranch, Grid3x3, History, MonitorSmartphone, Play, Radar, ShieldCheck, TriangleAlert, X,
} from "lucide-react";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { EASE } from "../motion";
import { BOOK_INITIAL, RESULT_BOOKS, bookReducer, booksOnShelf, type BookId, type ResultBook, type ShelfId, type StageCode } from "./book-list";

type Copy = Dictionary["landing"]["books"];
type Item = { title: string; explain: string; contents: string; format: string; when: string };

const itemOf = (copy: Copy, id: BookId) => (copy.items as Record<BookId, Item>)[id];

/** Cover tones: Obsidian Carbon & Gallery Alabaster bindings with Breguet Sapphire ribbons. */
const TONES = {
  ink: { bg: "#0A1533", fg: "#F5F0EA", ribbon: "#E0C58E", edge: "#E0C58E" },
  deep: { bg: "#112250", fg: "#F5F0EA", ribbon: "#F0DCAD", edge: "#B9C3D8" },
  mist: { bg: "#EAE2D7", fg: "#0A1533", ribbon: "#3B507D", edge: "#3B507D" },
  snow: { bg: "#F5F0EA", fg: "#0A1533", ribbon: "#E0C58E", edge: "#B9C3D8" },
} as const;
type Tone = keyof typeof TONES;
const TONE_ORDER: Tone[] = ["ink", "deep", "mist", "snow"];
const toneOf = (b: ResultBook): Tone => TONE_ORDER[RESULT_BOOKS.indexOf(b) % 4];

/** Page block: warm alabaster sheets between brushed platinum rules. */
const PAGES = "repeating-linear-gradient(90deg, #F5F0EA 0 2px, #B9C3D8 2px 3px)";
const PAGES_BOTTOM = "repeating-linear-gradient(180deg, #F5F0EA 0 2px, #B9C3D8 2px 3px)";

const ICONS: Record<ResultBook["icon"], React.ElementType> = {
  files: Files, branch: GitBranch, manual: BookOpen, shield: ShieldCheck, matrix: Grid3x3, badge: Award,
  radar: Radar, devices: MonitorSmartphone, threat: TriangleAlert, play: Play, database: Database, history: History,
};

/** Title on at most two lines, split at the space nearest the middle. */
function titleLines(title: string): string[] {
  if (title.length <= 14 || !title.includes(" ")) return [title];
  const mid = title.length / 2;
  let at = -1;
  for (let i = 0; i < title.length; i++) if (title[i] === " " && (at < 0 || Math.abs(i - mid) < Math.abs(at - mid))) at = i;
  return [title.slice(0, at), title.slice(at + 1)];
}

/** Line art for each result, drawn in the cover's 120 × 170 box (centre ≈ 60, 108). */
function CoverArt({ icon, line: ink, accent, dark }: { icon: ResultBook["icon"]; line: string; accent: string; dark: string }) {
  const line = { fill: "none", stroke: ink, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (icon) {
    case "files":
      return (
        <g {...line}>
          {[0, 6, 12].map((o) => (
            <path key={o} d={`M${36 + o} ${86 + o} h30 l10 10 v40 h-40 z M${66 + o} ${86 + o} v10 h10`} opacity={0.5 + o / 24} />
          ))}
        </g>
      );
    case "branch":
      return (
        <g {...line}>
          <path d="M44 86 V136 M44 100 C44 112 76 108 76 122" />
          <circle cx="44" cy="86" r="5" fill={accent} />
          <circle cx="76" cy="96" r="5" fill={accent} />
          <circle cx="44" cy="136" r="5" fill={accent} />
          <path d="M76 101 V122 M70 116 L76 122 L82 116" />
        </g>
      );
    case "manual":
      return (
        <g {...line}>
          <rect x="36" y="82" width="48" height="58" rx="3" />
          {[94, 102, 110, 118, 126].map((y, i) => <path key={y} d={`M44 ${y} h${i % 2 ? 24 : 32}`} />)}
        </g>
      );
    case "shield":
      return (
        <g {...line}>
          <path d="M60 80 L84 88 V108 C84 124 72 134 60 140 C48 134 36 124 36 108 V88 Z" />
          {[0, 1, 2].map((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={50 + c * 7} y={98 + r * 7} width="5" height="5" fill={r === c ? accent : "none"} strokeWidth={1} />))}
        </g>
      );
    case "matrix":
      return (
        <g {...line} strokeWidth={1.5}>
          {[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => (
            <rect key={`${r}${c}`} x={38 + c * 11} y={86 + r * 11} width="9" height="9" fill={(r + c * 3) % 4 === 0 ? accent : "none"} />
          )))}
        </g>
      );
    case "badge":
      return (
        <g {...line}>
          <path d="M50 116 L44 142 L54 136 L58 146 L60 118 M70 116 L76 142 L66 136 L62 146 L60 118" />
          <circle cx="60" cy="102" r="18" fill={accent} fillOpacity={0.35} />
          <path d="M52 102 l6 6 l10 -12" />
        </g>
      );
    case "radar":
      return (
        <g {...line}>
          <circle cx="60" cy="110" r="26" />
          <circle cx="60" cy="110" r="14" opacity={0.6} />
          <path d="M60 110 L80 94" />
          <circle cx="70" cy="122" r="3.5" fill={accent} />
          <circle cx="48" cy="98" r="3.5" fill={accent} />
        </g>
      );
    case "devices":
      return (
        <g {...line}>
          <rect x="30" y="88" width="48" height="32" rx="3" />
          <path d="M46 128 h16 M54 120 v8" />
          <rect x="72" y="100" width="18" height="32" rx="3" fill={dark} />
          <path d="M79 127 h4" />
        </g>
      );
    case "threat":
      return (
        <g {...line}>
          <path d="M60 80 L76 106 H44 Z" fill={accent} fillOpacity={0.35} />
          <path d="M60 89 v8 M60 101 v1" />
          <rect x="32" y="122" width="14" height="12" rx="2" />
          <rect x="53" y="122" width="14" height="12" rx="2" />
          <rect x="74" y="122" width="14" height="12" rx="2" />
          <path d="M46 128 h7 M67 128 h7" />
        </g>
      );
    case "play":
      return (
        <g {...line}>
          <rect x="32" y="86" width="56" height="46" rx="4" />
          <path d="M32 96 h56" />
          <path d="M54 104 L68 113 L54 122 Z" fill={accent} />
        </g>
      );
    case "database":
      return (
        <g {...line}>
          <ellipse cx="60" cy="88" rx="20" ry="7" fill={accent} fillOpacity={0.35} />
          <path d="M40 88 V132 C40 141 80 141 80 132 V88 M40 103 C40 112 80 112 80 103 M40 118 C40 127 80 127 80 118" />
        </g>
      );
    case "history":
      return (
        <g {...line}>
          <path d="M38 110 A22 22 0 1 0 45 94" />
          <path d="M37 88 L45 94 L39 101" />
          <path d="M60 98 V110 L69 116" />
          <circle cx="60" cy="110" r="2.5" fill={accent} />
        </g>
      );
  }
}

export function BookCover({ book, title }: { book: ResultBook; title: string }) {
  const tone = TONES[toneOf(book)];
  const lines = titleLines(title);
  // Brushed platinum/graphite hardware with Breguet Sapphire jewel clasp.
  const isDarkCover = tone.bg === "#0A1533" || tone.bg === "#112250";
  const metal = isDarkCover ? "#B9C3D8" : "#3B507D";
  const ring = isDarkCover ? "#E0C58E" : "#3B507D";
  const gem = isDarkCover ? "#F0DCAD" : "#E0C58E";
  return (
    <svg viewBox="0 0 120 170" aria-hidden="true" className="block h-full w-full">
      <rect width="120" height="170" rx="4" fill={tone.bg} />
      <rect x="1" y="1" width="118" height="168" rx="3.5" fill="none" stroke={tone.edge} strokeWidth={book.shelf === "studio" ? 2 : 1} strokeOpacity={0.65} />
      {/* Raised spine band with ridges, and the hinge gap beside it. */}
      <rect x="0" y="0" width="13" height="170" fill={metal} opacity="0.45" />
      <rect x="11.5" y="0" width="1.6" height="170" fill={tone.bg} opacity="0.7" />
      {[20, 48, 76, 104, 132, 154].map((y) => (
        <rect key={y} x="2" y={y} width="9" height="2" rx="1" fill={tone.fg} opacity="0.32" />
      ))}
      {/* Inner frame and the corner plates of the binding. */}
      <rect x="18" y="10" width="94" height="150" rx="2" fill="none" stroke={metal} strokeWidth="1" opacity="0.5" />
      <g fill={metal} opacity="0.75">
        <path d="M18 10 h18 v3 H21 v15 h-3 Z" />
        <path d="M112 10 h-18 v3 h15 v15 h3 Z" />
        <path d="M18 160 h18 v-3 H21 v-15 h-3 Z" />
        <path d="M112 160 h-18 v-3 h15 v-15 h3 Z" />
      </g>
      {[
        [22, 14],
        [108, 14],
        [22, 156],
        [108, 156],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.1" fill={tone.fg} opacity="0.55" />
      ))}
      {lines.map((l, i) => (
        <text key={l} x="66" y={lines.length === 1 ? 44 : 38 + i * 15} textAnchor="middle" fill={tone.fg} fontSize="12" fontWeight="600">
          {l}
        </text>
      ))}
      <path d="M36 58 h60" stroke={tone.ribbon} strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
      {/* The clasp gem, ringed in emerald. */}
      <circle cx="66" cy="74" r="9.6" fill={gem} opacity="0.16" />
      <circle cx="66" cy="74" r="7.2" fill="none" stroke={ring} strokeWidth="1.6" />
      <circle cx="66" cy="74" r="3.8" fill={gem} />
      <circle cx="64.5" cy="72.6" r="1.2" fill="#FCF9F5" opacity="0.9" />
      <CoverArt icon={book.icon} line={tone.fg} accent={tone.ribbon} dark={tone.bg} />
      {/* Clasp across the fore-edge. */}
      <rect x="107" y="70" width="13" height="16" rx="2" fill={metal} opacity="0.85" />
      <rect x="110" y="74" width="7" height="8" rx="1" fill={tone.bg} opacity="0.65" />
    </svg>
  );
}

/** A closed book's board: tone faces, spine along the hinge, page block at the tail. The flying book and the opening cover are the same object, so the hand-off is invisible. */
function CoverBoard({ book, title }: { book: ResultBook; title: string }) {
  const tone = TONES[toneOf(book)];
  return (
    <div className="relative h-full w-full overflow-hidden rounded-[4px]" style={{ background: tone.bg }}>
      <BookCover book={book} title={title} />
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-3 bg-[linear-gradient(270deg,rgb(10_21_51/0.45),transparent)]" />
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5 [background:repeating-linear-gradient(90deg,#F5F0EA_0_3px,#B9C3D8_3px_4px)]" />
    </div>
  );
}

/** Two-page spread of an open book. Pure, so it renders in tests; the dialog passes Radix's Title as a slot. */
export function BookSpread({
  book,
  copy,
  stageName,
  slots,
}: {
  book: ResultBook;
  copy: Copy;
  stageName: string;
  slots?: { Title?: React.ElementType };
}) {
  const Title = slots?.Title ?? "h2";
  const item = itemOf(copy, book.id);
  const Icon = ICONS[book.icon];
  const rows: [string, string][] = [
    [copy.contents, item.contents],
    [copy.format, item.format],
    [copy.when, item.when],
    [copy.stage, stageName],
  ];
  return (
    <div className="grid overflow-hidden rounded-[3px] bg-[var(--fuse-snow)] text-[#0A1533] md:aspect-[240/170] md:grid-cols-2">
      <div data-book-page="left" className="relative p-7 md:flex md:flex-col md:justify-center md:border-r md:border-[#B9C3D8] md:p-9 md:[background:linear-gradient(90deg,rgb(245_240_234/0),rgb(185_195_216/0.42))]">
        <Icon className="size-14 text-[#112250]" aria-hidden="true" />
        <Title className="font-wide mt-5 text-2xl md:text-3xl">{item.title}</Title>
        <p className="mt-2 text-sm text-[#0A1533]/75">{stageName}</p>
        <p className="mt-4 text-sm leading-relaxed text-[#0A1533]/85">{item.explain}</p>
      </div>
      <dl className="space-y-4 p-7 text-sm md:flex md:flex-col md:justify-center md:p-9">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="font-narrow text-xs uppercase tracking-wide text-[#3B507D]">{k}</dt>
            <dd className="mt-1 leading-relaxed">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Cover is 125px wide; the page block beside it fills the 132px card. */
const COVER_W = 125;
const CARD_W = 132;

function ShelfBook({ book, copy, stageName, onOpen, clone }: { book: ResultBook; copy: Copy; stageName: string; onOpen: (id: BookId, el: HTMLElement) => void; clone?: boolean }) {
  const title = itemOf(copy, book.id).title;
  const toneName = toneOf(book);
  return (
    <button
      type="button"
      data-book={book.id}
      data-shelf={book.shelf}
      data-cover-tone={toneName}
      aria-label={fmt(copy.open, { title })}
      onClick={(e) => onOpen(book.id, e.currentTarget)}
      style={{ width: CARD_W }}
      tabIndex={clone ? -1 : undefined}
      className="group relative block shrink-0 text-start focus-visible:outline-none"
    >
      <div className="relative transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-focus-visible:-translate-y-1.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 motion-reduce:group-focus-visible:translate-y-0" style={{ width: COVER_W }}>
        <div data-book-cover="" className="relative aspect-[120/170] w-full overflow-hidden rounded-[3px] shadow-[0_10px_18px_-12px_rgb(10_21_51/0.85)]">
          <BookCover book={book} title={title} />
          {/* Same book grammar as the template shelf: dark spine on the left, paper block on the right. */}
          <div
            data-book-spine=""
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-2.5 bg-[linear-gradient(90deg,rgb(10_21_51/0.5),rgb(10_21_51/0.2))]"
          />
        </div>
        <div
          data-book-pages="right"
          aria-hidden="true"
          className="absolute left-full top-[3px] h-[calc(100%-6px)] w-[7px] rounded-e-[3px] motion-reduce:[transform:none] motion-reduce:w-[7px]"
          style={{ background: PAGES }}
        />
        <div
          data-book-pages="bottom"
          aria-hidden="true"
          className="absolute left-[3px] top-full h-[7px] w-[calc(100%-3px)] rounded-b-[2px]"
          style={{ background: PAGES_BOTTOM }}
        />
        <div
          data-book-ribbon=""
          aria-hidden="true"
          className="absolute left-5 top-full z-10 h-7 w-2.5 [clip-path:polygon(0_0,100%_0,100%_100%,50%_78%,0_100%)]"
          style={{ background: TONES[toneName].ribbon }}
        />
      </div>
      {/* mt-9 clears the 28px ribbon hanging below the cover; both lines are clamped so every row lines up. */}
      <span data-book-caption="" className="mt-9 block">
        <span className="line-clamp-2 block min-h-10 text-sm font-semibold leading-5 text-foreground">{title}</span>
        <span className="line-clamp-2 block min-h-8 text-xs leading-4 text-muted-foreground">{stageName}</span>
      </span>
    </button>
  );
}

/**
 * One shelf, moving forever. The row paints three identical rails and the
 * keyframes shift by exactly one rail, so the wrap is invisible; hovering or
 * tabbing pauses it so a moving cover is still easy to click.
 */
function BookRow({
  items, copy, stageNames, onOpen,
}: { items: ResultBook[]; copy: Copy; stageNames: Record<StageCode, string>; onOpen: (id: BookId, el: HTMLElement) => void }) {
  return (
    <div className="relative mt-6 overflow-x-auto [scrollbar-width:none] pointer-fine:overflow-hidden pointer-fine:[mask-image:linear-gradient(to_right,transparent,black_20px,black_calc(100%-20px),transparent)]">
      <div className="flex w-max animate-[book-scroll_30s_linear_infinite] items-start py-2 group-hover/row:[animation-play-state:paused] group-focus-within/row:[animation-play-state:paused]">
        {[0, 1, 2].map((copyIndex) => (
          <div
            key={copyIndex}
            data-book-track={copyIndex === 0 ? "live" : "clone"}
            aria-hidden={copyIndex === 0 ? undefined : true}
            className="flex shrink-0 gap-7 pe-7"
          >
            {items.map((b) => (
              <ShelfBook key={b.id} book={b} copy={copy} stageName={stageNames[b.stage]} onOpen={onOpen} clone={copyIndex !== 0} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Shelf({
  shelf, title, lede, copy, stageNames, onOpen,
}: { shelf: ShelfId; title: string; lede: string; copy: Copy; stageNames: Record<StageCode, string>; onOpen: (id: BookId, el: HTMLElement) => void }) {
  return (
    <section data-book-shelf={shelf} className="mt-10 first:mt-0">
      <div data-book-case="" className="clay-card fuse-framed-shell group/row relative">
        <div className="fuse-framed-inner">
          <div className="px-4 pt-5 md:px-7 md:pt-6 dark:border-b-2 dark:border-[#E0C58E] dark:bg-[#1C3163] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)] dark:pb-4">
            <h3 className="font-wide text-xl md:text-2xl dark:text-[#FCF9F5]">{title}</h3>
            <p className="mt-1 max-w-[60ch] text-sm text-muted-foreground dark:text-[#F5F0EA]">{lede}</p>
          </div>
          <div className="px-4 pb-3 md:px-7">
            <BookRow items={booksOnShelf(shelf)} copy={copy} stageNames={stageNames} onOpen={onOpen} />
          </div>
        </div>
      </div>
    </section>
  );
}

type Box = { x: number; y: number; w: number; h: number };

/**
 * The two result shelves. A click lifts the closed book off the shelf, flies it to the
 * spread's cover page, and only then does that cover turn open.
 */
export function BookShelf({ copy, stageNames }: { copy: Copy; stageNames: Record<StageCode, string> }) {
  const [state, dispatch] = useReducer(bookReducer, BOOK_INITIAL);
  const trigger = useRef<HTMLElement | null>(null);
  const reduced = useReducedMotion();
  const [origin, setOrigin] = useState<Box | null>(null);
  const [target, setTarget] = useState<Box | null>(null);
  const [landed, setLanded] = useState(false);
  const book = RESULT_BOOKS.find((b) => b.id === state.open);

  const open = (id: BookId, el: HTMLElement) => {
    trigger.current = el;
    const r = (el.querySelector("[data-book-cover]") ?? el).getBoundingClientRect();
    setOrigin({ x: r.left, y: r.top, w: r.width, h: r.height });
    setTarget(null);
    setLanded(false);
    dispatch({ type: "open", id });
  };

  // Measured when the cover page attaches: Radix's portal mounts one commit after the dialog
  // opens, so an effect keyed on `open` would still read a null ref.
  const measureCover = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const r = el.getBoundingClientRect();
    setTarget({ x: r.left, y: r.top, w: r.width, h: r.height });
  }, []);

  const travel = reduced ? 0.24 : 0.7;
  const swing = reduced ? 0.5 : 1;

  // LandingMotion skips animations below 1024px; opening a book animates at every width.
  return (
    <MotionConfig skipAnimations={false} reducedMotion="never">
      <Shelf shelf="studio" title={copy.shelfStudio} lede={copy.shelfStudioLede} copy={copy} stageNames={stageNames} onOpen={open} />

      <DialogPrimitive.Root
        open={state.open !== null}
        onOpenChange={(o) => {
          if (!o) dispatch({ type: "close" });
        }}
      >
        {book && (
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[rgb(10_21_51/0.72)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:duration-500" />
            <DialogPrimitive.Content
              onCloseAutoFocus={(e) => {
                e.preventDefault();
                trigger.current?.focus();
              }}
              className="fixed inset-0 z-50 overflow-y-auto p-4 [perspective:2400px] focus:outline-none md:p-8"
            >
              <DialogPrimitive.Close
                aria-label={copy.close}
                className="fixed right-4 top-4 z-10 inline-flex size-11 items-center justify-center rounded-full bg-[var(--fuse-snow)] text-[#0A1533] shadow-[0_10px_20px_-10px_rgb(10_21_51/0.9)] transition-colors hover:bg-[#B9C3D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F0EA]"
              >
                <X aria-hidden="true" className="size-5" />
              </DialogPrimitive.Close>
              <DialogPrimitive.Description className="sr-only">{itemOf(copy, book.id).contents}</DialogPrimitive.Description>

              <div className="flex min-h-full items-center justify-center">
                <m.div
                  key={book.id}
                  data-book-open=""
                  className="relative w-full max-w-[56rem] [transform-style:preserve-3d]"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: landed ? 1 : 0 }}
                  transition={{ duration: reduced ? 0.12 : 0.2, ease: EASE }}
                >
                  {/* Hardcover shell around the two pages: cover lip, page stack along the bottom. */}
                  <div className="relative rounded-[6px] bg-[#0A1533] p-2 shadow-[0_50px_90px_-40px_rgb(10_21_51/0.95)] md:p-3">
                    <div className="relative overflow-hidden rounded-[3px]">
                      <BookSpread book={book} copy={copy} stageName={stageNames[book.stage]} slots={{ Title: DialogPrimitive.Title }} />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-16 -translate-x-1/2 [background:linear-gradient(90deg,transparent,rgb(10_21_51/0.22)_50%,transparent)] md:block"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-3 bottom-0 h-1.5 [background:repeating-linear-gradient(90deg,#F5F0EA_0_3px,#B9C3D8_3px_4px)]"
                      />
                    </div>
                  </div>
                  {!state.turned && (
                    <m.div
                      ref={measureCover}
                      aria-hidden="true"
                      className="absolute inset-2 origin-left overflow-hidden rounded-[3px] shadow-[0_18px_40px_-18px_rgb(10_21_51/0.9)] [backface-visibility:hidden] md:inset-3 md:w-[calc(50%-0.375rem)]"
                      style={{ background: TONES[toneOf(book)].bg }}
                      initial={{ rotateY: 0 }}
                      animate={{ rotateY: landed ? -168 : 0 }}
                      transition={{ duration: swing, ease: [0.45, 0, 0.15, 1] }}
                      onAnimationComplete={() => {
                        if (landed) dispatch({ type: "turn" });
                      }}
                    >
                      <CoverBoard book={book} title={itemOf(copy, book.id).title} />
                    </m.div>
                  )}
                </m.div>
              </div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}

        {/* The lifted book lives outside the dialog, on viewport coordinates. */}
        {book && !landed && origin && target && (
          <DialogPrimitive.Portal>
            <m.div
              aria-hidden="true"
              data-book-fly=""
              className="pointer-events-none fixed z-[60] shadow-[0_18px_40px_-18px_rgb(10_21_51/0.9)] [perspective:1600px]"
              style={{ left: target.x, top: target.y, width: target.w, height: target.h }}
              initial={{ x: origin.x - target.x, y: origin.y - target.y, scaleX: origin.w / target.w, scaleY: origin.h / target.h }}
              animate={{ x: 0, y: 0, scaleX: 1, scaleY: 1 }}
              transition={{ duration: travel, ease: EASE }}
            >
              {/* Tilting about the hinge: the book lifts, opens a crack, then lands flat. */}
              <m.div
                className="h-full w-full origin-left [transform-style:preserve-3d]"
                initial={{ rotateY: 0 }}
                animate={{ rotateY: [0, -34, -18, 0] }}
                transition={{ duration: travel, times: [0, 0.32, 0.72, 1], ease: EASE }}
                onAnimationComplete={() => setLanded(true)}
              >
                <CoverBoard book={book} title={itemOf(copy, book.id).title} />
              </m.div>
            </m.div>
          </DialogPrimitive.Portal>
        )}
      </DialogPrimitive.Root>
    </MotionConfig>
  );
}
