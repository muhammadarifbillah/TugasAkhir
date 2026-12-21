"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownRight, Command, Download, FileCode2, Layers, Search, ShieldCheck, X } from "lucide-react";
import { fmt } from "@/lib/format";
import { buildMatrixCsv, type MatrixRow } from "@/lib/matrix-csv";

export interface CommandDockGate {
  index: number;
  code: string;
  title: string;
  nist: string[];
  iso: string[];
  stepCount: number;
}

export interface CommandDockDeliverable {
  index: number;
  id: string;
  title: string;
  file: string;
  kind: string;
}

export interface LandingCommandDockProps {
  lang: string;
  sectionLabels: {
    masalah: string;
    tahap: string;
    studio: string;
    hasil: string;
    faq: string;
    mulai: string;
  };
  gates: CommandDockGate[];
  deliverables: CommandDockDeliverable[];
  matrix: MatrixRow[];
  downloadLabel: string;
}

type SectionKey = "masalah" | "tahap" | "studio" | "hasil" | "faq" | "mulai";

interface CommandItem {
  id: string;
  group: "sections" | "gates" | "deliverables" | "actions";
  label: string;
  meta: string;
  keywords: string;
  run: () => void;
}

const SECTION_KEYS: SectionKey[] = ["masalah", "tahap", "studio", "hasil", "faq"];

function isTypingTarget(el: Element | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

/**
 * Zero-occlusion sticky top wayfinder ribbon docked neatly below the site header once past Hero,
 * paired with a full-featured searchable Ctrl/Cmd+K command palette.
 */
export function LandingCommandDock({
  lang,
  sectionLabels,
  gates,
  deliverables,
  matrix,
  downloadLabel,
}: LandingCommandDockProps) {
  const isEn = lang === "en";
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeSection, setActiveSection] = useState<SectionKey>("masalah");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const t = useMemo(
    () =>
      isEn
        ? {
            dockNavLabel: "Landing section navigation",
            searchButton: "Quick jump",
            dialogLabel: "FUSE landing command bar",
            placeholder: "Search sections, NIST/ISO gates, deliverables, or CSV export...",
            closeLabel: "Close command bar",
            empty: "No matching section, gate, or artifact found.",
            groups: {
              sections: "Sections",
              gates: "SDLC Security Gates",
              deliverables: "Audit Deliverables",
              actions: "Quick Actions",
            },
            hints: {
              navigate: "Up/Down move",
              select: "Enter jump",
              close: "Esc close",
            },
            actionCsv: fmt(downloadLabel, { count: matrix.length }),
            actionCsvMeta: "NIST SP 800-218 & ISO/IEC 27001:2022 traceability matrix",
          }
        : {
            dockNavLabel: "Navigasi bagian halaman utama",
            searchButton: "Cari cepat",
            dialogLabel: "Bilah perintah halaman FUSE",
            placeholder: "Cari bagian, tahap gerbang NIST/ISO, artefak keluaran, atau unduh CSV...",
            closeLabel: "Tutup bilah perintah",
            empty: "Tidak ada bagian, tahap, atau artefak yang cocok.",
            groups: {
              sections: "Bagian Halaman",
              gates: "Tahap Gerbang SDLC",
              deliverables: "Dokumen & Artefak Audit",
              actions: "Aksi Cepat",
            },
            hints: {
              navigate: "Atas/Bawah pilih",
              select: "Enter buka",
              close: "Esc tutup",
            },
            actionCsv: fmt(downloadLabel, { count: matrix.length }),
            actionCsvMeta: "Matriks ketertelusuran NIST SP 800-218 & ISO/IEC 27001:2022",
          },
    [downloadLabel, isEn, matrix.length],
  );

  const scrollToSection = useCallback((id: SectionKey) => {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    setActiveSection(id);
  }, []);

  const triggerDownload = useCallback(() => {
    const blob = new Blob(["\uFEFF" + buildMatrixCsv(matrix)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fuse-matriks-nist-iso.csv";
    a.click();
    URL.revokeObjectURL(url);
  }, [matrix]);

  const allItems: CommandItem[] = useMemo(() => {
    const secItems: CommandItem[] = (["masalah", "tahap", "studio", "hasil", "faq", "mulai"] as SectionKey[]).map(
      (id, idx) => ({
        id: `sec-${id}`,
        group: "sections",
        label: sectionLabels[id],
        meta: `#${id} · 0${idx + 1}`,
        keywords: `${id} ${sectionLabels[id]}`,
        run: () => scrollToSection(id),
      }),
    );

    const gateItems: CommandItem[] = gates.map((g) => ({
      id: `gate-${g.code}`,
      group: "gates",
      label: `0${g.index + 1} · ${g.title}`,
      meta: `${g.nist.join(", ")} · ${g.iso.join(", ")} (${g.stepCount} ${isEn ? "steps" : "langkah"})`,
      keywords: `${g.code} ${g.title} ${g.nist.join(" ")} ${g.iso.join(" ")} tahap stage`,
      run: () => {
        scrollToSection("tahap");
        window.dispatchEvent(new CustomEvent("fuse:select-gate", { detail: { index: g.index } }));
      },
    }));

    const delivItems: CommandItem[] = deliverables.map((d) => ({
      id: `deliv-${d.id}`,
      group: "deliverables",
      label: d.title,
      meta: `${d.file} · ${d.kind}`,
      keywords: `${d.id} ${d.title} ${d.file} ${d.kind}`,
      run: () => {
        scrollToSection("hasil");
        window.dispatchEvent(new CustomEvent("fuse:select-deliverable", { detail: { index: d.index } }));
        window.dispatchEvent(new CustomEvent("fuse:select-vault", { detail: { index: d.index } }));
      },
    }));

    const actionItems: CommandItem[] = [
      {
        id: "action-csv",
        group: "actions",
        label: t.actionCsv,
        meta: t.actionCsvMeta,
        keywords: "csv download unduh matrix matriks nist iso",
        run: triggerDownload,
      },
    ];

    return [...secItems, ...gateItems, ...delivItems, ...actionItems];
  }, [deliverables, gates, isEn, scrollToSection, sectionLabels, t.actionCsv, t.actionCsvMeta, triggerDownload]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (item) =>
        item.keywords.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q) ||
        item.meta.toLowerCase().includes(q),
    );
  }, [allItems, query]);

  const groupedItems = useMemo(() => {
    const order: CommandItem["group"][] = ["sections", "gates", "deliverables", "actions"];
    return order
      .map((group) => ({ group, items: filteredItems.filter((item) => item.group === group) }))
      .filter((g) => g.items.length > 0);
  }, [filteredItems]);

  const closePalette = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  const openPalette = useCallback(() => {
    setQuery("");
    setCursor(0);
    setOpen(true);
  }, []);

  useEffect(() => {
    const mainEl = document.getElementById("main");
    const useMainScroll = Boolean(mainEl && mainEl.scrollHeight > mainEl.clientHeight + 4);

    const updateScroll = () => {
      const target = mainEl && mainEl.scrollHeight > mainEl.clientHeight + 4 ? mainEl : document.documentElement;
      const top = target.scrollTop;
      const clientH = target.clientHeight || window.innerHeight;
      const maxScroll = Math.max(1, target.scrollHeight - clientH);
      setVisible(top > Math.max(420, clientH * 0.65));
      setProgress(Math.min(1, Math.max(0, top / maxScroll)));
    };

    updateScroll();
    const scrollTarget: EventTarget = useMainScroll && mainEl ? mainEl : window;
    scrollTarget.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", updateScroll, { passive: true });

    const observedIds: SectionKey[] = ["masalah", "tahap", "studio", "hasil", "faq", "mulai"];
    const elements = observedIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined" && elements.length > 0) {
      observer = new IntersectionObserver(
        (entries) => {
          const intersecting = entries.filter((entry) => entry.isIntersecting);
          if (intersecting.length === 0) return;
          intersecting.sort((a, b) => Math.abs(a.boundingClientRect.top) - Math.abs(b.boundingClientRect.top));
          const id = intersecting[0].target.id as SectionKey;
          if (id) setActiveSection(id);
        },
        {
          root: useMainScroll && mainEl ? mainEl : null,
          rootMargin: "-22% 0px -54% 0px",
          threshold: [0, 0.25],
        },
      );
      for (const el of elements) observer.observe(el);
    }

    return () => {
      scrollTarget.removeEventListener("scroll", updateScroll);
      window.removeEventListener("resize", updateScroll);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (!open && isTypingTarget(document.activeElement)) return;
        e.preventDefault();
        if (open) closePalette();
        else openPalette();
        return;
      }
      if (e.key === "Escape" && open) {
        e.preventDefault();
        closePalette();
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [closePalette, open, openPalette]);

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [open]);

  const executeItem = (item: CommandItem) => {
    setOpen(false);
    item.run();
  };

  const handlePaletteKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (filteredItems.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => (c + 1) % filteredItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => (c - 1 + filteredItems.length) % filteredItems.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filteredItems[cursor];
      if (target) executeItem(target);
    }
  };

  const pct = Math.round(progress * 100);

  return (
    <>
        <div
          className={`fixed inset-x-0 top-14 z-30 border-b transition-all duration-200 border-[#B8C4D9]/14 bg-[#090C12] text-[#F7F8FA] ${
            visible ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none -translate-y-full opacity-0"
          }`}
        >
          <nav aria-label={t.dockNavLabel} className="mx-auto flex h-11 max-w-6xl items-center justify-between gap-3 px-6 lg:px-8">
            <div className="hidden h-full items-center gap-1 md:flex">
              {SECTION_KEYS.map((key) => {
                const isActive = activeSection === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => scrollToSection(key)}
                    className={`flex h-full items-center border-b-2 px-3 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF] ${
                      isActive
                        ? "font-semibold border-[#6AA8FF] text-[#F7F8FA]"
                        : "border-[transparent] text-[#B8C4D9] hover:text-[#F7F8FA]"
                    }`}
                  >
                    {sectionLabels[key]}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 md:hidden">
              <span className="max-w-[9rem] truncate text-xs font-semibold text-[#F7F8FA]">
                {sectionLabels[activeSection]}
              </span>
              <span className="text-xs font-medium tabular-nums text-[#6AA8FF]">
                {pct}%
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden text-xs tabular-nums md:inline text-[#B8C4D9]">
                {pct}%
              </span>
              <button
                ref={triggerRef}
                type="button"
                data-testid="command-dock-trigger"
                onClick={openPalette}
                className="inline-flex min-h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 border-[#B8C4D9]/18 bg-[#111723] text-[#F7F8FA] hover:border-[#6AA8FF] hover:text-[#6AA8FF] focus-visible:outline-[#6AA8FF]"
              >
                <Search className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{t.searchButton}</span>
                <kbd className="hidden items-center gap-0.5 rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium sm:inline-flex border-[#B8C4D9]/18 bg-[#090C12] text-[#B8C4D9]">
                  <Command className="size-2.5" aria-hidden="true" />K
                </kbd>
              </button>
            </div>
          </nav>

          <div aria-hidden="true" className="h-[2px] w-full bg-[#1A2334]">
            <div
              className="h-full transition-[width] duration-150 bg-[#6AA8FF]"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {open && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.dialogLabel}
            className="fixed inset-0 z-50 flex items-start justify-center bg-[#090C12]/72 px-4 pt-[10vh]"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) closePalette();
            }}
          >
            <div className="w-full max-w-xl overflow-hidden rounded-xl border border-[#B8C4D9]/22 bg-[#090C12] text-[#F7F8FA] shadow-[0_24px_64px_-20px_rgb(9_12_18/0.92)]">
              <div className="flex items-center gap-3 border-b px-4 py-3 border-[#B8C4D9]/14 bg-[#111723]">
                <Search className="size-4 shrink-0 text-[#6AA8FF]" aria-hidden="true" />
                <input
                  ref={inputRef}
                  type="text"
                  role="searchbox"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setCursor(0);
                  }}
                  onKeyDown={handlePaletteKeyDown}
                  placeholder={t.placeholder}
                  aria-label={t.placeholder}
                  className="min-w-0 flex-1 bg-[transparent] text-sm focus:outline-none text-[#F7F8FA] placeholder:text-[#B8C4D9]"
                />
                <button
                  type="button"
                  onClick={closePalette}
                  aria-label={t.closeLabel}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] border-[#B8C4D9]/18 text-[#B8C4D9] hover:border-[#6AA8FF] hover:text-[#6AA8FF]"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>

              <div className="max-h-[58vh] overflow-y-auto p-2">
                {groupedItems.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-[#B8C4D9]">{t.empty}</p>
                ) : (
                  groupedItems.map(({ group, items }) => (
                    <div key={group} className="mb-2 last:mb-0">
                      <p className="px-3 py-1.5 text-xs font-semibold text-[#6AA8FF]">
                        {t.groups[group]}
                      </p>
                      <div className="space-y-0.5">
                        {items.map((item) => {
                          const globalIdx = filteredItems.indexOf(item);
                          const active = globalIdx === cursor;
                          const Icon =
                            group === "gates"
                              ? ShieldCheck
                              : group === "deliverables"
                                ? FileCode2
                                : group === "actions"
                                  ? Download
                                  : Layers;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onMouseEnter={() => setCursor(globalIdx)}
                              onClick={() => executeItem(item)}
                              className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF] ${
                                active
                                  ? "bg-[#6AA8FF] text-[#090C12]"
                                  : "text-[#F7F8FA] hover:bg-[#111723]"
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-3">
                                <Icon
                                  className={`size-4 shrink-0 ${
                                    active ? "text-[#090C12]" : "text-[#6AA8FF]"
                                  }`}
                                  aria-hidden="true"
                                />
                                <span className="min-w-0">
                                  <span className="block truncate text-sm font-semibold">{item.label}</span>
                                  <span
                                    className={`block truncate text-xs ${
                                      active ? "text-[#111723]" : "text-[#B8C4D9]"
                                    }`}
                                  >
                                    {item.meta}
                                  </span>
                                </span>
                              </span>
                              <ArrowDownRight
                                className={`size-4 shrink-0 ${
                                  active ? "text-[#090C12]" : "text-[#B8C4D9]"
                                }`}
                                aria-hidden="true"
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2.5 text-xs border-[#B8C4D9]/14 bg-[#111723] text-[#B8C4D9]">
                <span>{t.hints.navigate}</span>
                <span>{t.hints.select}</span>
                <span>{t.hints.close}</span>
              </div>
            </div>
          </div>
        )}
    </>
  );
}
