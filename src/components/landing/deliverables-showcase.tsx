"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, m } from "motion/react";
import { Check, Copy, FolderGit2, GitCommitHorizontal } from "lucide-react";
import { SCORE_AFTER } from "./lorong/facts";

export interface DeliverablePreviewItem {
  id: string;
  file: string;
  kind: string;
  title: string;
  chapters: readonly { title: string; lines: readonly string[] }[];
  notes: readonly string[];
}

export interface StudioToolItem {
  id: string;
  title: string;
  stageName: string;
  explain: string;
  contents: string;
  format: string;
  when: string;
}

interface DeliverablesShowcaseProps {
  deliverables: DeliverablePreviewItem[];
  tools: StudioToolItem[];
  hideModeTabs?: boolean;
  lang?: string;
  labels: {
    tabOutputs: string;
    tabTools: string;
    contentsLabel: string;
    formatLabel: string;
    whenLabel: string;
    stageLabel: string;
    outlineLabel: string;
  };
}

function DeliverableVisualPreview({ item, isEn }: { item: DeliverablePreviewItem; isEn: boolean }) {
  switch (item.id) {
    case "iso":
      return (
        <div className="mt-4 rounded-lg border p-4 border-[#B8C4D9]/16 bg-[#090C12] text-[#F7F8FA]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono font-semibold text-[#6AA8FF]">
              ISO/IEC 27001:2022 Annex A
            </span>
            <span className="font-mono font-semibold text-[#BFDBFE]">
              {SCORE_AFTER}/100 verified
            </span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[11px]">
            {[
              { code: "A.5", label: isEn ? "Organizational" : "Organisasi" },
              { code: "A.6", label: isEn ? "People" : "Personel" },
              { code: "A.8", label: isEn ? "Technological" : "Teknologi" },
            ].map((domain) => (
              <div
                key={domain.code}
                className="rounded-md border px-3 py-2 border-[#B8C4D9]/14 bg-[#111723]"
              >
                <span className="block font-bold text-[#6AA8FF]">{domain.code}</span>
                <span className="block truncate font-sans text-[11px] text-[#B8C4D9]">
                  {domain.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    case "matrix":
      return (
        <div className="mt-4 overflow-hidden rounded-lg border font-mono text-[11px] border-[#B8C4D9]/16 bg-[#090C12] text-[#F7F8FA]">
          <div className="grid grid-cols-3 border-b px-3.5 py-2 text-[11px] font-semibold border-[#B8C4D9]/12 bg-[#1A2334] text-[#6AA8FF]">
            <span>REQ ID</span>
            <span>NIST SSDF</span>
            <span>ISO 27001</span>
          </div>
          {[
            { req: "REQ-SEC-001", nist: "PW.1.1", iso: "A.8.26" },
            { req: "REQ-SEC-002", nist: "PW.5.1", iso: "A.8.28" },
            { req: "REQ-SEC-004", nist: "PO.5.2", iso: "A.5.8" },
          ].map((row) => (
            <div
              key={row.req}
              className="grid grid-cols-3 border-t px-3.5 py-2 border-[#B8C4D9]/10"
            >
              <span className="truncate font-semibold text-[#BFDBFE]">{row.req}</span>
              <span>{row.nist}</span>
              <span className="text-[#B8C4D9]">{row.iso}</span>
            </div>
          ))}
        </div>
      );
    case "source":
      return (
        <div className="mt-4 rounded-lg border p-4 font-mono text-[11px] border-[#B8C4D9]/16 bg-[#090C12]">
          <p className="text-xs font-semibold text-[#6AA8FF]">{item.file}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {["src/app/", "prisma/schema.prisma", ".env.example", ".github/workflows/security.yml", ".securesdlc/run.json"].map((p) => (
              <span
                key={p}
                className="rounded border px-2.5 py-1 border-[#B8C4D9]/16 bg-[#1A2334] text-[#F7F8FA]"
              >
                {p}
              </span>
            ))}
          </div>
        </div>
      );
    case "repo":
      return (
        <div className="mt-4 rounded-lg border p-4 border-[#B8C4D9]/16 bg-[#090C12]">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#6AA8FF]">
            <FolderGit2 className="size-3.5 shrink-0" aria-hidden="true" />
            <span>5 stage commits · verifiable checkout replay</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[11px]">
            {["01 analysis", "02 design", "03 dev", "04 test", "05 handover"].map((c) => (
              <span
                key={c}
                className="inline-flex items-center gap-1.5 rounded border px-2.5 py-1 border-[#B8C4D9]/14 bg-[#111723] text-[#F7F8FA]"
              >
                <GitCommitHorizontal className="size-3 text-[#6AA8FF]" aria-hidden="true" />
                <span>{c}</span>
              </span>
            ))}
          </div>
        </div>
      );
    case "badge":
      return (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4 border-[#B8C4D9]/18 bg-[#090C12]">
          <div className="space-y-1">
            <span className="block text-xs font-semibold text-[#6AA8FF]">
              {isEn ? "Live public SVG badge" : "Pratinjau lencana SVG publik"}
            </span>
            <p className="text-xs text-[#B8C4D9]">
              {isEn ? "Served dynamically from latest scanner result" : "Dirender dinamis dari hasil pemindai terbaru"}
            </p>
          </div>
          <svg
            viewBox="0 0 212 32"
            width={212}
            height={32}
            role="img"
            aria-label={`FUSE SSDF ${SCORE_AFTER}/100`}
            className="shrink-0"
          >
            <rect x="0.5" y="0.5" width="211" height="31" rx="6" fill="#111723" stroke="#6AA8FF" strokeOpacity="0.55" />
            <rect x="1" y="1" width="124" height="30" rx="5" fill="#1A2334" />
            <rect x="125" y="1" width="86" height="30" rx="5" fill="#6AA8FF" />
            <text x="14" y="20" fill="#F7F8FA" fontSize="11" fontFamily="monospace" fontWeight="700">
              FUSE · SSDF
            </text>
            <text x="140" y="20" fill="#090C12" fontSize="11" fontFamily="monospace" fontWeight="700">
              {SCORE_AFTER} / 100
            </text>
          </svg>
        </div>
      );
    default:
      return (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 font-mono text-xs border-[#B8C4D9]/16 bg-[#090C12]">
          <div>
            <span className="block font-semibold text-[#F7F8FA]">MANUAL-BOOK.pdf</span>
            <span className="text-[#B8C4D9]">5 chapters · Architecture, Setup, Security Notes, Deploy</span>
          </div>
          <span className="rounded border px-2.5 py-1 border-[#6AA8FF]/30 bg-[#1A2334] text-[#BFDBFE]">
            NIST SP 800-218
          </span>
        </div>
      );
  }
}

/**
 * Interactive deliverable specification ledger paired with FUSE studio tools.
 */
export function DeliverablesShowcase({
  deliverables,
  tools,
  labels,
  hideModeTabs = false,
  lang = "id",
}: DeliverablesShowcaseProps) {
  const isEn = lang === "en";
  const [mode, setMode] = useState<"deliverables" | "tools">("deliverables");
  const [delivIdx, setDelivIdx] = useState(0);
  const [toolIdx, setToolIdx] = useState(0);
  const [chapterFilter, setChapterFilter] = useState<number>(-1);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeDeliv = deliverables[delivIdx] ?? deliverables[0];
  const activeTool = tools[toolIdx] ?? tools[0];

  useEffect(() => {
    const onSelectDeliverable = (e: Event) => {
      const idx = (e as CustomEvent<{ index?: number }>).detail?.index;
      if (typeof idx === "number" && idx >= 0 && idx < deliverables.length) {
        setMode("deliverables");
        setDelivIdx(idx);
        setChapterFilter(-1);
      }
    };
    window.addEventListener("fuse:select-deliverable", onSelectDeliverable);
    return () => {
      window.removeEventListener("fuse:select-deliverable", onSelectDeliverable);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, [deliverables.length]);

  const copyFilePath = async (item: DeliverablePreviewItem) => {
    try {
      await navigator.clipboard?.writeText(item.file);
    } catch {
      // Clipboard may be unavailable in restricted sandboxes; state update still confirms action.
    }
    setCopiedId(item.id);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedId(null), 1600);
  };

  const uiCopy = isEn
    ? {
        allChapters: "All sections",
        copyPath: "Copy path",
        copied: "Copied",
        notesTitle: "Scope note",
      }
    : {
        allChapters: "Semua bagian",
        copyPath: "Salin jalur",
        copied: "Tersalin",
        notesTitle: "Catatan cakupan",
      };

  const visibleChapters =
    chapterFilter >= 0 && activeDeliv?.chapters[chapterFilter]
      ? [activeDeliv.chapters[chapterFilter]]
      : (activeDeliv?.chapters ?? []);
  const summaryLines = activeDeliv ? activeDeliv.notes.filter(Boolean) : [];

  return (
    <MotionConfig reducedMotion="user">
      <div>
        {!hideModeTabs && (
          <div
            role="tablist"
            aria-label={`${labels.tabOutputs} / ${labels.tabTools}`}
            className="mb-6 inline-flex flex-wrap rounded-lg border p-1 border-[#B8C4D9]/18 bg-[#111723]"
          >
            {(
              [
                { id: "deliverables", label: labels.tabOutputs },
                { id: "tools", label: labels.tabTools },
              ] as const
            ).map((tab) => {
              const isSelected = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setMode(tab.id)}
                  className={`relative z-0 min-h-10 rounded-md px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF] ${
                    isSelected
                      ? "font-semibold text-[#090C12]"
                      : "text-[#B8C4D9] hover:text-[#F7F8FA]"
                  }`}
                >
                  {isSelected && (
                    <m.span
                      layoutId="deliverables-sub-pill"
                      transition={{ type: "spring", bounce: 0.16, duration: 0.34 }}
                      className="absolute inset-0 -z-10 rounded-md bg-[#6AA8FF]"
                      aria-hidden="true"
                    />
                  )}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="grid divide-y lg:grid-cols-12 lg:divide-x lg:divide-y-0 divide-[#B8C4D9]/12">
          {/* Left 5 columns: Selector Index */}
          <div className="divide-y lg:col-span-5 divide-[#B8C4D9]/12 bg-[#090C12]">
            {mode === "deliverables"
              ? deliverables.map((item, i) => {
                  const isSelected = delivIdx === i;
                  const summary = item.notes.filter(Boolean).join(" ");
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        setDelivIdx(i);
                        setChapterFilter(-1);
                        window.dispatchEvent(new CustomEvent("fuse:select-vault", { detail: { index: i } }));
                      }}
                      className={`w-full border-l-2 px-5 py-4 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#6AA8FF] ${
                        isSelected
                          ? "border-[#6AA8FF] bg-[#111723]"
                          : "border-[transparent] hover:bg-[#111723]/65"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="flex min-w-0 items-baseline gap-2.5">
                          <span
                            aria-hidden="true"
                            className={`font-mono text-xs font-semibold tabular-nums ${
                              isSelected ? "text-[#6AA8FF]" : "text-[#B8C4D9]"
                            }`}
                          >
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          <span
                            className={`truncate text-[15px] font-semibold ${
                              isSelected
                                ? "text-[#F7F8FA]"
                                : "text-[#B8C4D9] hover:text-[#F7F8FA]"
                            }`}
                          >
                            {item.title}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-xs text-[#B8C4D9]">
                          {item.kind}
                        </span>
                      </div>
                      {isSelected && summary && (
                        <p className="mt-2 pl-7 text-sm leading-relaxed text-[#B8C4D9]">
                          {summary}
                        </p>
                      )}
                    </button>
                  );
                })
              : tools.map((tool, i) => {
                  const isSelected = toolIdx === i;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setToolIdx(i)}
                      className={`w-full border-l-2 px-5 py-4 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#6AA8FF] ${
                        isSelected
                          ? "border-[#6AA8FF] bg-[#111723]"
                          : "border-[transparent] hover:bg-[#111723]/65"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="flex min-w-0 items-baseline gap-2.5">
                          <span
                            aria-hidden="true"
                            className={`font-mono text-xs font-semibold tabular-nums ${
                              isSelected ? "text-[#6AA8FF]" : "text-[#B8C4D9]"
                            }`}
                          >
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          <span
                            className={`truncate text-[15px] font-semibold ${
                              isSelected
                                ? "text-[#F7F8FA]"
                                : "text-[#B8C4D9] hover:text-[#F7F8FA]"
                            }`}
                          >
                            {tool.title}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs text-[#B8C4D9]">{tool.stageName}</span>
                      </div>
                      {isSelected && (
                        <p className="mt-2 pl-7 text-sm leading-relaxed text-[#B8C4D9]">
                          {tool.explain}
                        </p>
                      )}
                    </button>
                  );
                })}
          </div>

          {/* Right 7 columns: Architectural Spec Pane */}
          <div className="min-w-0 p-6 md:p-8 lg:col-span-7 bg-[#111723] text-[#F7F8FA]">
            {mode === "deliverables" && activeDeliv && (
              <AnimatePresence mode="wait" initial={false}>
                <m.div
                  key={activeDeliv.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4 border-[#B8C4D9]/14">
                    <div className="min-w-0">
                      <h3 className="text-lg font-semibold text-[#F7F8FA]">{activeDeliv.title}</h3>
                      <p className="mt-0.5 truncate font-mono text-xs text-[#6AA8FF]">{activeDeliv.file}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void copyFilePath(activeDeliv)}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors hover:text-[#1D4ED8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 border-[#B8C4D9]/20 bg-[#090C12] text-[#BFDBFE] hover:border-[#6AA8FF] focus-visible:outline-[#6AA8FF]"
                      >
                        {copiedId === activeDeliv.id ? (
                          <Check className="size-3.5 text-[#6AA8FF]" aria-hidden="true" />
                        ) : (
                          <Copy className="size-3.5 text-[#6AA8FF]" aria-hidden="true" />
                        )}
                        <span>{copiedId === activeDeliv.id ? uiCopy.copied : uiCopy.copyPath}</span>
                      </button>
                      <span className="rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium border-[#6AA8FF]/30 bg-[#090C12] text-[#6AA8FF]">
                        {activeDeliv.kind}
                      </span>
                    </div>
                  </div>

                  {/* Specimen preview */}
                  <DeliverableVisualPreview item={activeDeliv} isEn={isEn} />

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#B8C4D9]">{labels.outlineLabel}</p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setChapterFilter(-1)}
                        className={`min-h-9 rounded-md border px-2.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF] ${
                          chapterFilter === -1
                            ? "font-semibold border-[#6AA8FF] bg-[#6AA8FF] text-[#090C12]"
                            : "border-[#B8C4D9]/18 bg-[#090C12] text-[#B8C4D9] hover:border-[#6AA8FF] hover:text-[#F7F8FA]"
                        }`}
                      >
                        {uiCopy.allChapters}
                      </button>
                      {activeDeliv.chapters.map((ch, cIdx) => (
                        <button
                          key={ch.title}
                          type="button"
                          onClick={() => setChapterFilter(cIdx)}
                          className={`min-h-9 rounded-md border px-2.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF] ${
                            chapterFilter === cIdx
                              ? "font-semibold border-[#6AA8FF] bg-[#6AA8FF] text-[#090C12]"
                              : "border-[#B8C4D9]/18 bg-[#090C12] text-[#B8C4D9] hover:border-[#6AA8FF] hover:text-[#F7F8FA]"
                          }`}
                        >
                          {ch.title}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={`mt-3 grid gap-px overflow-hidden rounded-lg border border-[#B8C4D9]/14 bg-[#B8C4D9]/12 ${chapterFilter >= 0 ? "sm:grid-cols-1" : "sm:grid-cols-2"}`}>
                    {visibleChapters.map((ch, idx) => {
                      const spanFull = chapterFilter < 0 && visibleChapters.length % 2 === 1 && idx === visibleChapters.length - 1;
                      return (
                        <div
                          key={ch.title}
                          className={`p-4 bg-[#1A2334]/60 ${spanFull ? "sm:col-span-2" : ""}`}
                        >
                          <h4 className="text-xs font-semibold text-[#6AA8FF]">{ch.title}</h4>
                          <ul className="mt-2 space-y-1 font-mono text-xs leading-relaxed text-[#F7F8FA]">
                            {ch.lines.map((line) => (
                              <li key={line} className="[overflow-wrap:anywhere]">{line}</li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>

                  {summaryLines.length > 0 && (
                    <div className="mt-4 rounded-lg border px-4 py-3 border-[#B8C4D9]/14 bg-[#090C12]">
                      <span className="text-xs font-semibold text-[#6AA8FF]">{uiCopy.notesTitle}</span>
                      <p className="mt-1 text-xs leading-relaxed text-[#B8C4D9]">{summaryLines.join(" ")}</p>
                    </div>
                  )}
                </m.div>
              </AnimatePresence>
            )}

            {mode === "tools" && activeTool && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4 border-[#B8C4D9]/14">
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold text-[#F7F8FA]">{activeTool.title}</h3>
                    <p className="mt-0.5 text-xs font-medium text-[#6AA8FF]">{activeTool.stageName}</p>
                  </div>
                  <span className="rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-medium border-[#6AA8FF]/30 bg-[#090C12] text-[#6AA8FF]">
                    {activeTool.format}
                  </span>
                </div>

                <dl className="mt-5 divide-y divide-[#B8C4D9]/12">
                  <div className="py-3.5 first:pt-0">
                    <dt className="text-xs font-medium text-[#B8C4D9]">{labels.contentsLabel}</dt>
                    <dd className="mt-1 text-sm leading-relaxed text-[#F7F8FA]">{activeTool.contents}</dd>
                  </div>
                  <div className="py-3.5">
                    <dt className="text-xs font-medium text-[#B8C4D9]">{labels.formatLabel}</dt>
                    <dd className="mt-1 text-sm leading-relaxed text-[#F7F8FA]">{activeTool.format}</dd>
                  </div>
                  <div className="py-3.5">
                    <dt className="text-xs font-medium text-[#B8C4D9]">{labels.whenLabel}</dt>
                    <dd className="mt-1 text-sm leading-relaxed text-[#F7F8FA]">{activeTool.when}</dd>
                  </div>
                  <div className="py-3.5 last:pb-0">
                    <dt className="text-xs font-medium text-[#B8C4D9]">{labels.stageLabel}</dt>
                    <dd className="mt-1 text-xs font-semibold text-[#6AA8FF]">
                      {activeTool.stageName}
                    </dd>
                  </div>
                </dl>
              </>
            )}
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
