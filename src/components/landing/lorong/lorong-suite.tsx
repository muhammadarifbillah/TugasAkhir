"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type Lenis from "lenis";
import type { InspectInfo, Lorong, PlayerState } from "./scene";
import { COPY, langOf } from "./copy";
import { DETAILS, artifactOf } from "./content";
import { type Look, keyAction } from "./controls";
import {
  BOOKS,
  STATION_STOPS,
  type Strafer,
  TAP_METRES,
  TAP_STEP,
  type Walker,
  atRoomEnd,
  formatTime,
  hasPlayer,
  lateral,
  relative,
  stationAt,
  strafe,
  walk,
} from "./facts";

const BTN =
  "inline-flex h-10 items-center gap-2 rounded-full border border-[#B9C3D8]/25 bg-[#0A1533]/92 px-4 text-[13px] font-medium text-[#F5F0EA] transition-colors hover:border-[#E0C58E]/80 disabled:pointer-events-none disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0C58E]";
/** Forward is the room's main action, so it reads as one. */
const BTN_GO =
  "inline-flex h-10 items-center gap-2 rounded-full bg-[#E0C58E] px-5 text-[13px] font-semibold text-[#0A1533] transition-colors hover:bg-[#F0DCAD] disabled:pointer-events-none disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0C58E]";

/** Pixels a press may travel and still count as a click. */
const CLICK_SLOP = 6;
/** A Maju/Mundur press shorter than this is a tap: a small step instead of a walk. */
const TAP_MS = 200;

type Zone = "enter" | "back" | "left" | "right" | "front" | "open" | "page" | null;

export function LorongSuite({ lang }: { lang: string }) {
  const copy = COPY[langOf(lang)];
  const { ui } = copy;

  const trackRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Lorong | null>(null);
  const goToRef = useRef<(stop: number) => void>(() => {});
  const scrollToElRef = useRef<(el: HTMLElement) => void>((el) => el.scrollIntoView());
  const progressRef = useRef(0);
  /** Writes a progress straight to the scroll position (no glide). */
  const setScrollRef = useRef<(p: number) => void>(() => {});
  /** Direction the visitor is holding (button or key); 0 = not walking. */
  const heldRef = useRef<-1 | 0 | 1>(0);
  const heldKeyRef = useRef<string | null>(null);
  const pressAtRef = useRef(0);
  const walkerRef = useRef<Walker>({ p: 0, v: 0 });
  /** Sideways slide (A/D), held separately from walking so both can run at once. */
  const strafeRef = useRef<Strafer>({ x: 0, vx: 0 });
  const heldStrafeRef = useRef<-1 | 0 | 1>(0);
  const heldStrafeKeyRef = useRef<string | null>(null);
  const pressRef = useRef<{ x: number; y: number; dragging: boolean } | null>(null);

  const [entered, setEntered] = useState(false);
  const enteredRef = useRef(false);
  /** Masuk lorong: ruangan memanjang jadi enam layar, lalu kamera berjalan ke stasiun 1. */
  const enterStopRef = useRef<(stop: number) => void>(() => {});
  const exitScrollRef = useRef<() => void>(() => {});
  const enter = useCallback(() => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    setEntered(true);
  }, []);

  const [station, setStation] = useState(-1);
  const [look, setLookState] = useState<Look>(0);
  /** The visitor is walking: the top pill names the nearest stage. */
  const [moving, setMoving] = useState(false);
  const [atEnd, setAtEnd] = useState(false);
  /** The head is turned all the way round: the way back is in front of the visitor. */
  const [back, setBack] = useState(false);
  const [spread, setSpread] = useState(0);
  /** The lectern the visitor stepped up to (BOOKS index), if any. */
  const [reading, setReading] = useState<number | null>(null);
  /** Both button rows unmount when the visitor steps up or back, so focus is handed over by hand. */
  const leaveRef = useRef<HTMLButtonElement>(null);
  const lecternRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const focusFromReading = useRef<number | null>(null);
  const [still, setStill] = useState(false);
  const [zone, setZone] = useState<Zone>(null);
  const [player, setPlayer] = useState<PlayerState>({ t: 0, duration: 0, playing: true });
  const [inspect, setInspect] = useState<InspectInfo | null>(null);

  const setLook = useCallback((next: Look) => {
    setLookState(next);
    setZone(null);
    sceneRef.current?.setLook(next);
  }, []);

  const goTo = useCallback(
    (stop: number) => {
      // Walking on always faces forward again; a scroll drift never turns the head back.
      setLook(0);
      goToRef.current(stop);
    },
    [setLook],
  );

  const startWalk = useCallback(
    (dir: -1 | 1) => {
      // Ruangan belum dibuka: input jalan mana pun membuka lorong dan menunjukkan jalannya.
      if (!enteredRef.current) {
        enter();
        return;
      }
      // Walking never turns the head: W goes wherever the visitor is looking.
      heldRef.current = dir;
    },
    [enter],
  );

  const stopWalk = useCallback(() => {
    heldRef.current = 0;
    heldKeyRef.current = null;
  }, []);

  /** A short tap or keyboard activation: a small step toward where the visitor faces. */
  const tap = useCallback((dir: -1 | 1) => {
    const { along, across } = relative(dir, 0, sceneRef.current?.heading() ?? 0);
    const p = Math.min(1, Math.max(0, progressRef.current + along * TAP_STEP));
    walkerRef.current = { p, v: 0 };
    progressRef.current = p;
    sceneRef.current?.setProgress(p);
    setScrollRef.current(p);
    if (across) {
      const x = lateral(strafeRef.current.x + across * TAP_METRES);
      strafeRef.current = { x, vx: 0 };
      sceneRef.current?.setStrafe(x);
    }
  }, []);

  /** Maju/Mundur press: hold to walk. */
  const holdDown = (event: React.PointerEvent<HTMLButtonElement>, dir: -1 | 1) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pressAtRef.current = performance.now();
    startWalk(dir);
  };

  /** Release: a press shorter than TAP_MS was a tap, so take a small step. */
  const holdUp = (dir: -1 | 1) => {
    const quick = heldRef.current === dir && performance.now() - pressAtRef.current < TAP_MS;
    stopWalk();
    if (quick) tap(dir);
  };

  /** The page lost focus or the room is going away: stop walking and strafing both. */
  const stopAll = useCallback(() => {
    stopWalk();
    heldStrafeRef.current = 0;
    heldStrafeKeyRef.current = null;
  }, [stopWalk]);

  /** Keluar lorong: kembalikan tinggi ruangan ke 1 layar, tutup buku/inspeksi, lalu gulir ke seksi bawah lorong. */
  const exitCorridor = useCallback(() => {
    if (!enteredRef.current) return;
    stopAll();
    walkerRef.current = { p: 0, v: 0 };
    strafeRef.current = { x: 0, vx: 0 };
    progressRef.current = 0;
    sceneRef.current?.closeBook();
    sceneRef.current?.read(null);
    sceneRef.current?.closeInspect();
    sceneRef.current?.setProgress(0);
    sceneRef.current?.setStrafe(0);
    setReading(null);
    setInspect(null);
    setLook(0);
    setBack(false);
    setStation(-1);
    setAtEnd(false);
    setMoving(false);
    enteredRef.current = false;
    setEntered(false);
    requestAnimationFrame(() => {
      exitScrollRef.current();
    });
  }, [stopAll, setLook]);

  useEffect(() => {
    const track = trackRef.current;
    const canvas = canvasRef.current;
    const main = document.getElementById("main");
    if (!track || !canvas || !main) return;

    let lenis: Lenis | null = null;
    let kill: (() => void) | undefined;
    let cancelled = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let wasMoving = false;
    const apply = (p: number) => {
      // Sebelum masuk, scroll milik halaman, bukan kamera.
      if (!enteredRef.current) return;
      // A walk owns the camera: while it runs, and while it brakes, the page scroll must not pull
      // it back to where the walk started.
      if (wasMoving || heldRef.current !== 0 || heldStrafeRef.current !== 0) return;
      progressRef.current = p;
      walkerRef.current = { ...walkerRef.current, p };
      sceneRef.current?.setProgress(p);
      setStation(stationAt(p));
      setAtEnd(p >= 0.999);
    };

    // Hold-to-walk: one loop for buttons and keys, moving the camera; the scroll catches up at the end.
    let raf = 0;
    let prev = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      // Both held axes follow the camera heading, so W walks wherever the visitor looks.
      const heading = sceneRef.current?.heading() ?? 0;
      const { along, across } = relative(heldRef.current, heldStrafeRef.current, heading);
      const before = walkerRef.current;
      const next = walk(before, along, dt);
      walkerRef.current = next;
      if (next.p !== before.p) {
        // Walk the room straight away. The page scroll only has to agree once the walk ends:
        // driving it every frame costs half the frame rate.
        progressRef.current = next.p;
        sceneRef.current?.setProgress(next.p);
        setStation(stationAt(next.p));
        setAtEnd(next.p >= 0.999);
      }
      // Reached an end of the room: let go, so a held key never pushes against the wall.
      if (atRoomEnd(along, next.p >= 1, next.p <= 0)) heldRef.current = 0;
      const side = strafe(strafeRef.current, across, dt);
      if (side.x !== strafeRef.current.x) sceneRef.current?.setStrafe(side.x);
      strafeRef.current = side;
      const isMoving = next.v !== 0 || side.vx !== 0;
      if (isMoving !== wasMoving) {
        wasMoving = isMoving;
        // The walk is over: hand the room back to the page scroll, in one write.
        if (!isMoving) setScrollRef.current(progressRef.current);
        setMoving(isMoving);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    void import("./scene").then(async ({ createLorong }) => {
      if (cancelled) return;
      let created: Lorong;
      try {
        created = createLorong(canvas, langOf(lang));
      } catch {
        // No WebGL: the copy stays on the CSS fallback background.
        return;
      }
      sceneRef.current = created;
      created.onBookChange(setSpread);
      created.onRead((index, side) => {
        setReading(index);
        // Stepping up to a lectern turns the head to its wall; keep the HUD in step.
        if (side) setLookState(side);
      });
      created.onFacing(setBack);
      created.onInspect((info) => {
        setInspect(info);
        if (info) {
          setLookState(info.side);
          setZone(null);
        }
      });
      // Re-render only when the visible second, the length or the play state changes.
      created.onPlayer((next) => {
        setPlayer((prev) =>
          prev.playing === next.playing &&
          Math.round(prev.duration) === Math.round(next.duration) &&
          Math.floor(prev.t) === Math.floor(next.t)
            ? prev
            : next,
        );
      });
      if (process.env.NODE_ENV !== "production") Object.assign(window, { __lorong: created });

      if (reduced) {
        // Native scroll, no easing: the camera follows the visitor's own scroll, exhibits hold a still frame.
        created.setStill(true);
        setStill(true);
        const span = () => ({
          top: main.scrollTop + track.getBoundingClientRect().top - main.getBoundingClientRect().top,
          length: track.offsetHeight - main.clientHeight,
        });
        const onScroll = () => {
          const { top, length } = span();
          apply(length > 0 ? Math.min(1, Math.max(0, (main.scrollTop - top) / length)) : 0);
        };
        setScrollRef.current = (p) => {
          const { top, length } = span();
          main.scrollTop = top + p * length;
        };
        // The rail jumps: no glide the visitor did not drive.
        goToRef.current = (stop) => setScrollRef.current(stop);
        enterStopRef.current = (stop) => goToRef.current(stop);
        exitScrollRef.current = () => {
          const after = document.getElementById("masalah");
          if (after) after.scrollIntoView();
        };
        // Pengunjung bisa menekan "Masuk lorong" sebelum modul adegan selesai dimuat.
        if (enteredRef.current) enterStopRef.current(STATION_STOPS[1]);
        main.addEventListener("scroll", onScroll, { passive: true });
        onScroll();
        kill = () => {
          main.removeEventListener("scroll", onScroll);
          created.destroy();
        };
        return;
      }

      const [{ default: LenisCtor }, { default: gsap }, { ScrollTrigger }] = await Promise.all([
        import("lenis"),
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (cancelled) {
        created.destroy();
        return;
      }

      gsap.registerPlugin(ScrollTrigger);
      const activeLenis = new LenisCtor({
        wrapper: main,
        content: (main.querySelector("#main-content") as HTMLElement | null) ?? undefined,
        duration: 1.6,
        smoothWheel: true,
        // Heavier wheel: one notch travels less, so a station is not rushed past.
        wheelMultiplier: 0.7,
      });
      lenis = activeLenis;
      activeLenis.on("scroll", ScrollTrigger.update);
      const tick = (time: number) => activeLenis.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      const trigger = ScrollTrigger.create({
        trigger: track,
        scroller: main,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => apply(self.progress),
      });

      goToRef.current = (stop) => {
        // A walk, not a cut: accelerate, cruise, brake. 6s per station; a tap's small step is shorter.
        activeLenis.scrollTo(trigger.start + stop * (trigger.end - trigger.start), {
          duration: Math.min(6, Math.max(0.6, (Math.abs(stop - progressRef.current) / 0.2) * 6)),
          easing: (t) => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2),
        });
      };
      setScrollRef.current = (p) => {
        activeLenis.scrollTo(trigger.start + p * (trigger.end - trigger.start), { immediate: true });
      };
      scrollToElRef.current = (el) => {
        activeLenis.scrollTo(el);
      };
      enterStopRef.current = (stop) => {
        // Ruangan baru saja memanjang dari satu layar jadi enam: hitung ulang kedua model scroll.
        trigger.refresh();
        activeLenis.resize();
        goToRef.current(stop);
      };
      exitScrollRef.current = () => {
        trigger.refresh();
        activeLenis.resize();
        const after = document.getElementById("masalah");
        if (after) activeLenis.scrollTo(after, { duration: 0.9 });
        else activeLenis.scrollTo(trigger.end, { immediate: true });
      };

      const intro = gsap.timeline({ delay: 0.15 });
      intro.from("[data-hero-line]", { yPercent: 60, opacity: 0, duration: 0.85, stagger: 0.08, ease: "power3.out" });
      ScrollTrigger.refresh();
      // Pengunjung bisa menekan "Masuk lorong" sebelum modul adegan selesai dimuat.
      if (enteredRef.current) enterStopRef.current(STATION_STOPS[1]);

      kill = () => {
        intro.kill();
        trigger.kill();
        gsap.ticker.remove(tick);
        activeLenis.destroy();
        lenis = null;
        created.destroy();
      };
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      heldRef.current = 0;
      stopAll();
      setScrollRef.current = () => {};
      scrollToElRef.current = (el) => el.scrollIntoView();
      enterStopRef.current = () => {};
      exitScrollRef.current = () => {};
      sceneRef.current = null;
      kill?.();
      lenis?.destroy();
    };
  }, [lang, stopAll]);

  // Ruangan sudah memanjang: berjalan masuk dari pintu.
  useEffect(() => {
    if (entered) enterStopRef.current(STATION_STOPS[1]);
  }, [entered]);

  // A keyboard visitor lost the button they pressed; put focus on the new row's counterpart.
  useEffect(() => {
    if (reading !== null) leaveRef.current?.focus();
    const left = focusFromReading.current;
    if (reading === null && left !== null) lecternRefs.current[left]?.focus();
    focusFromReading.current = reading;
  }, [reading]);

  const atBook = reading !== null;

  // Keyboard: only while the room's sticky stage fills the viewport.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const el = event.target instanceof Element ? event.target : null;
      if (el?.closest("input, textarea, select, [contenteditable=true]")) return;
      const rect = trackRef.current?.getBoundingClientRect();
      const main = document.getElementById("main")?.getBoundingClientRect();
      if (!rect || !main || rect.top > main.top + 2 || rect.bottom < main.bottom - 2) return;
      const action = keyAction(event.key, {
        bookOpen: atBook && spread > 0,
        reading: atBook,
        look,
        inspecting: Boolean(inspect),
      });
      // Esc while facing the way back turns the visitor forward again.
      if (!action && back && event.key === "Escape") {
        event.preventDefault();
        setLook(0);
        return;
      }
      if (!action) return;
      // At either end of the room, let the page scroll on natively.
      if (action.type === "step") {
        const along = relative(action.dir, 0, sceneRef.current?.heading() ?? 0).along;
        if (atRoomEnd(along, atEnd, station < 0)) return;
      }
      event.preventDefault();
      const scene = sceneRef.current;
      if (action.type === "step") {
        // Auto-repeat must not restart the walk; an open book keeps the visitor where they are.
        if (event.repeat || (atBook && spread > 0)) return;
        heldKeyRef.current = event.key.toLowerCase();
        startWalk(action.dir);
      } else if (action.type === "strafe") {
        if (event.repeat) return;
        heldStrafeKeyRef.current = event.key.toLowerCase();
        heldStrafeRef.current = action.dir;
      } else if (action.type === "look") setLook(station >= 0 ? action.look : 0);
      else if (action.type === "page") scene?.flipBook(action.dir);
      else if (action.type === "closeInspect") scene?.closeInspect();
      else if (action.type === "leaveBook") scene?.read(null);
      else scene?.closeBook();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (heldKeyRef.current === key) {
        heldRef.current = 0;
        heldKeyRef.current = null;
      }
      if (heldStrafeKeyRef.current === key) {
        heldStrafeRef.current = 0;
        heldStrafeKeyRef.current = null;
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", stopAll);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", stopAll);
    };
  }, [station, look, spread, atBook, atEnd, startWalk, stopAll, setLook, inspect, back]);

  /** What a click would do at this horizontal position. */
  const zoneAt = (fx: number): Zone => {
    if (inspect) return null;
    if (station < 0) return "enter";
    if (atBook) return "page";
    if (look !== 0) return "front";
    // Facing the way back, the page in front of the visitor is the previous stage.
    if (back) return "back";
    if (fx < 0.22) return "left";
    if (fx > 0.78) return "right";
    return null;
  };

  const runZone = (z: Zone) => {
    if (z === "enter") enter();
    // The banner behind names the previous stage; glide there (the entrance from stage 1).
    else if (z === "back") goTo(STATION_STOPS[station]);
    else if (z === "left") setLook(-1);
    else if (z === "right") setLook(1);
    else if (z === "front") setLook(0);
  };

  const zoneLabel: Record<Exclude<Zone, null>, string> = {
    enter: `${copy.hero.secondary} ↓`,
    back: `◀ ${ui.back}`,
    left: `◀ ${ui.left}`,
    right: `${ui.right} ▶`,
    front: `${ui.front} ▲`,
    open: ui.openBook,
    page: ui.bookHint.split(" · ")[0],
  };

  const ndcOf = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const fx = (event.clientX - rect.left) / rect.width;
    const fy = (event.clientY - rect.top) / rect.height;
    return { fx, fy, nx: fx * 2 - 1, ny: -fy * 2 + 1, width: rect.width, height: rect.height };
  };

  const beat = station >= 0 ? copy.beats[station] : null;
  const sideInfo = beat && look !== 0 ? (look < 0 ? beat.left : beat.right) : null;
  /** Where a click on the page behind the visitor would land. */
  const backTitle = station > 0 ? copy.beats[station - 1].title : ui.entranceLabel;
  /** The book is not a video, close-up owns its own bar, and reduced motion keeps it paused: no side player there. */
  const watchable = hasPlayer(station, look) && !atBook && !inspect && !still && player.duration > 0;

  const langKey = langOf(lang);
  const detailView = inspect
    ? (() => {
        const sideKey = inspect.side === -1 ? "left" : "right";
        const at = copy.beats[inspect.station] ?? copy.beats[0];
        const artifact = inspect.hotspot ? artifactOf(langKey, inspect.hotspot) : null;
        return {
          kicker: artifact ? ui.artifact : `${at.kicker} · ${inspect.side === -1 ? ui.sideLeft : ui.sideRight}`,
          title: artifact?.title ?? at[sideKey].title,
          body: artifact?.body ?? DETAILS[langKey][inspect.station]?.[sideKey] ?? at[sideKey].note,
          /** Sit opposite the click, so the thing clicked is never under the card. */
          opposite: inspect.x < 0 ? "right-10" : "left-10",
        };
      })()
    : null;

  const readingInfo = reading !== null ? artifactOf(langKey, BOOKS[reading].id) : null;

  function bookLabel(s: number) {
    const chapters = BOOKS[reading ?? 0].chapters;
    if (s === 0) return ui.bookClosed;
    if (s === 1) return `${ui.contents} · ${ui.chapter} 1 ${chapters[0].title}`;
    if (s === 4) return `${ui.chapter} 5 ${chapters[4].title} · ${ui.notes}`;
    const a = s * 2 - 2;
    return `${ui.chapter} ${a} ${chapters[a - 1].title} · ${ui.chapter} ${a + 1} ${chapters[a].title}`;
  }

  /** One player, used under the side caption and inside the close-up card. */
  const playerBar = () => (
    <div
      className="pointer-events-auto mt-2 flex items-center gap-3 rounded-xl border border-[#E0C58E]/20 bg-[#0A1533]/95 px-3 py-2"
      role="group"
      aria-label={ui.video}
    >
      <button
        type="button"
        className="grid size-7 shrink-0 place-items-center rounded-full border border-[#B9C3D8]/30 text-[10px] text-[#F5F0EA] transition-colors hover:border-[#E0C58E]/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0C58E]"
        aria-label={player.playing ? ui.pause : ui.play}
        aria-pressed={player.playing}
        onClick={() => sceneRef.current?.setPlaying(!player.playing)}
      >
        {player.playing ? "❙❙" : "▶"}
      </button>
      <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#B9C3D8]" aria-hidden="true">
        {formatTime(player.t)} / {formatTime(player.duration)}
      </span>
      <input
        type="range"
        min={0}
        max={1000}
        step={1}
        value={player.duration > 0 ? Math.round((player.t / player.duration) * 1000) : 0}
        aria-label={ui.seek}
        aria-valuetext={`${formatTime(player.t)} / ${formatTime(player.duration)}`}
        onChange={(event) => sceneRef.current?.seek(Number(event.target.value) / 1000)}
        className="h-1 w-full min-w-0 accent-[#E0C58E]"
      />
      <button
        type="button"
        className="shrink-0 font-mono text-[10px] text-[#B9C3D8] transition-colors hover:text-[#F5F0EA] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0C58E]"
        onClick={() => sceneRef.current?.restartStory()}
      >
        ↺
        <span className="sr-only">{ui.restart}</span>
      </button>
    </div>
  );

  const status = detailView
    ? `${ui.inspect}: ${detailView.title}.`
    : back
      ? `${ui.backHint}: ${backTitle}.`
      : beat
        ? `${ui.stage(station + 1, beat.title)}${sideInfo ? ui.looking(look < 0 ? ui.sideLeft : ui.sideRight, sideInfo.title) : ""}${readingInfo ? ` ${readingInfo.title}: ${bookLabel(spread)}.` : ""}`
        : ui.entrance;

  return (
    <section
      ref={trackRef}
      aria-label={ui.brand}
      className="relative lorong-page"
      style={{ height: entered ? "600svh" : "100svh" }}
    >
      <div
        className="sticky top-0 h-[calc(100svh-3.5rem)] select-none overflow-hidden bg-[#0A1533]"
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`absolute inset-0 size-full touch-none ${
            inspect
              ? "cursor-grab active:cursor-grabbing"
              : zone === "page"
                ? "cursor-grab active:cursor-grabbing"
                : zone
                  ? "cursor-pointer"
                  : "cursor-default"
          }`}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            const { nx, ny } = ndcOf(event);
            pressRef.current = { x: event.clientX, y: event.clientY, dragging: false };
            sceneRef.current?.press(nx, ny);
          }}
          onPointerMove={(event) => {
            const { fx, nx, ny, width, height } = ndcOf(event);
            const cursor = cursorRef.current;
            if (cursor) cursor.style.transform = `translate(${event.nativeEvent.offsetX + 18}px, ${event.nativeEvent.offsetY + 18}px)`;
            const press = pressRef.current;
            if (press) {
              const dx = event.clientX - press.x;
              const dy = event.clientY - press.y;
              if (!press.dragging && (Math.abs(dx) > CLICK_SLOP || Math.abs(dy) > CLICK_SLOP)) press.dragging = true;
              if (press.dragging) sceneRef.current?.drag(dx / width, dy / height);
              return;
            }
            const next = zoneAt(fx);
            // Facing a wall, the cursor over a lectern opens a book, not the way back.
            const overBook = next === "front" && sceneRef.current?.hover(nx, ny);
            const label = overBook ? "open" : next;
            if (label !== zone) setZone(label);
          }}
          onPointerLeave={() => {
            if (!pressRef.current) setZone(null);
          }}
          onPointerUp={(event) => {
            const press = pressRef.current;
            pressRef.current = null;
            const scene = sceneRef.current;
            if (!press || !scene) return;
            if (press.dragging) {
              const settled = scene.release();
              if (settled !== look) setLookState(settled);
              return;
            }
            scene.cancel();
            const { fx, nx, ny } = ndcOf(event);
            if (scene.click(nx, ny)) return;
            runZone(zoneAt(fx));
          }}
          onPointerCancel={() => {
            pressRef.current = null;
            sceneRef.current?.cancel();
          }}
        />

        {/* Cursor hint: says what a click does here. */}
        <div
          ref={cursorRef}
          aria-hidden="true"
          className={`pointer-events-none absolute left-0 top-0 z-10 whitespace-nowrap rounded-full border border-[#E0C58E]/35 bg-[#0A1533]/95 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F5F0EA] transition-opacity duration-200 ${
            zone && !inspect ? "opacity-100" : "opacity-0"
          }`}
        >
          {zone && !inspect ? zoneLabel[back ? "back" : zone] : ""}
        </div>

        {/* Scrims: text needs a floor; the far end should melt. */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_45%,transparent_45%,rgba(10,21,51,0.78)_100%)]" />
        <div
          className={`pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0A1533]/90 via-[#0A1533]/30 to-transparent transition-opacity duration-700 ${
            station < 0 ? "opacity-100" : look === 0 ? "opacity-60" : "opacity-0"
          }`}
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#0A1533]/90 to-transparent" />

        {/* Close-up card: what this exhibit or artifact actually is. */}
        {detailView && (
          <div className={`absolute bottom-24 z-20 w-[22rem] max-w-[calc(100%-5rem)] rounded-2xl border border-[#E0C58E]/30 bg-[#0A1533]/96 px-5 py-4 shadow-[inset_0_1px_0_rgb(240_220_173/0.14),0_24px_60px_rgba(0,0,0,0.45)] ${detailView.opposite}`}>
            <div className="flex items-start justify-between gap-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#E0C58E]">{detailView.kicker}</p>
              <button
                type="button"
                onClick={() => sceneRef.current?.closeInspect()}
                className="-mt-1 shrink-0 rounded-full border border-[#B9C3D8]/35 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#F5F0EA] transition-colors hover:border-[#E0C58E]/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0C58E]"
              >
                {ui.close} ✕
              </button>
            </div>
            <p className="mt-2 text-xl font-semibold leading-snug text-[#F5F0EA]">{detailView.title}</p>
            <p className="mt-2 text-sm leading-relaxed text-[#B9C3D8]">{detailView.body}</p>
            {!still && player.duration > 0 && inspect && hasPlayer(inspect.station, inspect.side) && playerBar()}
            <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-[#B9C3D8]/85">{ui.spinHint}</p>
          </div>
        )}

        {/* Facing the way back: the gate behind carries the previous stage's page. */}
        {back && station >= 0 && !inspect && (
          <div className="pointer-events-none absolute inset-x-0 bottom-28 z-20 flex justify-center">
            <p className="rounded-full border border-[#E0C58E]/30 bg-[#0A1533]/95 px-5 py-2.5 text-sm text-[#F5F0EA]">
              ◀ {ui.backHint} · <span className="text-[#B9C3D8]">{backTitle}</span>
            </p>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-10 top-5 z-20 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.24em] text-[#B9C3D8]/90 max-sm:inset-x-4">
          <span>{ui.brand}</span>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-2">
              <span className="text-[#F5F0EA]">{station < 0 ? "00" : String(station + 1).padStart(2, "0")}</span>
              <span className="text-[#B9C3D8]/85">/ 05</span>
            </span>
            {entered && (
              <button
                type="button"
                data-lorong-exit=""
                onClick={exitCorridor}
                className="pointer-events-auto inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E0C58E]/55 bg-[#0A1533]/95 px-4 font-sans text-xs font-medium normal-case tracking-normal text-[#F5F0EA] transition-colors hover:border-[#F0DCAD] hover:bg-[#112250] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0C58E]"
              >
                <span>{ui.exitCorridor}</span>
                <span aria-hidden="true" className="text-[#E0C58E]">✕</span>
              </button>
            )}
          </div>
        </div>

        {/* While the visitor walks: name the nearest stage. */}
        <div
          aria-live="polite"
          data-show={moving}
          className="pointer-events-none absolute inset-x-0 top-14 z-10 flex justify-center opacity-0 transition-opacity duration-500 data-[show=true]:opacity-100"
        >
          <p className="flex items-center gap-3 rounded-full border border-[#E0C58E]/25 bg-[#0A1533]/92 px-5 py-2 font-mono text-[11px] uppercase tracking-[0.2em] text-[#B9C3D8]">
            <span aria-hidden="true" className="inline-block h-px w-8 bg-gradient-to-r from-transparent via-[#E0C58E] to-transparent" />
            {!moving ? "" : beat ? `${beat.kicker} · ${beat.title}` : copy.hero.kicker}
            <span aria-hidden="true" className="inline-block h-px w-8 bg-gradient-to-r from-transparent via-[#E0C58E] to-transparent" />
          </p>
        </div>

        {/* Station rail: jump straight to a stage. */}
        <nav
          aria-label={ui.stages}
          inert={look !== 0 || station < 0 || back}
          className={`absolute right-10 top-1/2 hidden -translate-y-1/2 flex-col items-end gap-3 transition-opacity duration-500 lg:flex ${
            look === 0 && station >= 0 && !back ? "opacity-100" : "opacity-0"
          }`}
        >
          {copy.beats.map((b, i) => (
            <button
              key={b.id}
              type="button"
              onClick={() => goTo(STATION_STOPS[i + 1])}
              aria-current={station === i ? "step" : undefined}
              className="group flex items-center gap-3 rounded-sm py-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E0C58E]"
            >
              <span
                className={`font-mono text-[10px] uppercase tracking-[0.18em] transition-colors ${
                  station === i ? "text-[#F5F0EA]" : "text-[#B9C3D8]/85 group-hover:text-[#F5F0EA]"
                }`}
              >
                {String(i + 1).padStart(2, "0")} {b.title}
              </span>
              <span className={`h-px transition-all duration-500 ${station >= i ? "w-10 bg-[#E0C58E]" : "w-5 bg-[#B9C3D8]/25"}`} />
            </button>
          ))}
        </nav>

        {/* Hero: sized by the viewport height as well as width, so short screens never clip it. */}
        <div
          inert={station !== -1}
          data-active={station === -1}
          className="pointer-events-none absolute inset-y-0 left-10 flex max-w-[min(46rem,58vw)] flex-col justify-center py-[7svh] transition-opacity duration-700 data-[active=false]:opacity-0 lg:left-14"
        >
          <p data-hero-line className="font-mono text-[clamp(10px,1.5svh,11px)] uppercase tracking-[0.28em] text-[#E0C58E]/85">
            {copy.hero.kicker}
          </p>
          <h1
            data-hero-line
            className="font-wide mt-[2.4svh] pb-[0.12em] text-balance text-[clamp(2rem,min(4.3vw,7.6svh),4.9rem)] leading-[0.98] tracking-[-0.02em] text-[#F5F0EA]"
          >
            {copy.hero.title}
          </h1>
          <p
            data-hero-line
            className="mt-[2.4svh] max-w-[38rem] text-[clamp(0.9rem,min(1.15vw,2.1svh),1.05rem)] leading-relaxed text-[#B9C3D8]"
          >
            {copy.hero.body}
          </p>
          <div data-hero-line className="pointer-events-auto mt-[3.6svh] flex items-center gap-3">
            <Link
              href={`/${lang}/register`}
              className="inline-flex h-11 items-center rounded-full bg-[#E0C58E] px-6 text-sm font-semibold text-[#0A1533] transition-colors hover:bg-[#F0DCAD]"
            >
              {copy.hero.primary}
            </Link>
            <button
              type="button"
              onClick={enter}
              className="inline-flex h-11 items-center rounded-full border border-[#B9C3D8]/35 px-6 text-sm font-medium text-[#F5F0EA] transition-colors hover:border-[#E0C58E]"
            >
              {copy.hero.secondary}
            </button>
          </div>
          <dl data-hero-line className="mt-[5svh] flex gap-10 [@media(max-height:640px)]:hidden">
            {copy.hero.facts.map((fact) => (
              <div key={fact.label}>
                <dt className="sr-only">{fact.label}</dt>
                <dd>
                  <span className="block text-[clamp(1.3rem,3svh,1.5rem)] font-semibold tabular-nums text-[#F5F0EA]">{fact.value}</span>
                  <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-[#B9C3D8]/90">
                    {fact.label}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Station copy: faces forward only. */}
        {copy.beats.map((b, i) => (
          <div
            key={b.id}
            inert={station !== i || look !== 0 || back}
            data-active={station === i && look === 0 && !back}
            className="pointer-events-none absolute bottom-24 left-12 max-sm:bottom-40 max-w-[32rem] translate-y-4 opacity-0 transition-all duration-700 ease-out data-[active=true]:translate-y-0 data-[active=true]:opacity-100"
          >
            <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#E0C58E]/85">{b.kicker}</p>
            <h2 className="font-wide mt-3 text-[clamp(1.7rem,min(2.6vw,5svh),2.9rem)] leading-[1.02] tracking-[-0.01em] text-[#F5F0EA]">
              {b.title}
            </h2>
            <p className="mt-4 text-[0.98rem] leading-relaxed text-[#B9C3D8] max-sm:hidden [@media(max-height:700px)]:hidden">{b.body}</p>
            <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 border-t border-[#E0C58E]/25 pt-4 font-mono text-[10px] uppercase tracking-[0.16em]">
              <div>
                <dt className="text-[#B9C3D8]/90">NIST</dt>
                <dd className="mt-1 text-[#F5F0EA]">{b.nist}</dd>
              </div>
              <div>
                <dt className="text-[#B9C3D8]/90">ISO 27001</dt>
                <dd className="mt-1 text-[#F5F0EA]">{b.iso}</dd>
              </div>
              <div>
                <dt className="text-[#B9C3D8]/90">{langOf(lang) === "en" ? "Artefact" : "Artefak"}</dt>
                <dd className="mt-1 text-[#F5F0EA]">{b.artifact}</dd>
              </div>
            </dl>
            {i === 4 && (
              <div className="pointer-events-auto mt-5 flex flex-wrap items-center gap-2.5">
                <Link
                  href={`/${lang}/register`}
                  className="inline-flex h-10 items-center rounded-full bg-[#E0C58E] px-5 text-xs font-semibold text-[#0A1533] transition-colors hover:bg-[#F0DCAD] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0C58E]"
                >
                  {copy.hero.primary}
                </Link>
                <a
                  href="#hasil"
                  onClick={(event) => {
                    const target = document.getElementById("hasil") ?? document.getElementById("keluaran");
                    if (!target) return;
                    event.preventDefault();
                    scrollToElRef.current(target);
                  }}
                  className="inline-flex h-10 items-center rounded-full border border-[#B9C3D8]/35 bg-[#0A1533]/95 px-5 text-xs font-medium text-[#F5F0EA] transition-colors hover:border-[#E0C58E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0C58E]"
                >
                  {ui.releaseCta}
                </a>
              </div>
            )}
          </div>
        ))}

        {/* Side caption while looking at an exhibit, plus its "video" player. */}
        <div
          inert={!sideInfo || Boolean(inspect)}
          data-active={Boolean(sideInfo) && !inspect}
          className={`pointer-events-none absolute left-10 max-w-[calc(100%-5rem)] opacity-0 transition-opacity duration-500 data-[active=true]:opacity-100 ${
            // The lectern or book buttons add a row above the nav; sit the card above it.
            // On a phone the three lectern buttons wrap onto two rows; on short laptops keep clear of the top.
            station === 4 && look !== 0 && !back ? "bottom-44 [@media(max-height:740px)]:bottom-36 max-sm:bottom-60" : "bottom-28"
          } ${
            // While reading, stay narrow beside the book; on a phone the page itself needs the room
            // (the status is still announced through aria-live).
            atBook ? "w-[17rem] max-sm:hidden" : "w-[26rem]"
          }`}
        >
          <div className="rounded-2xl border border-[#E0C58E]/25 bg-[#0A1533]/95 px-5 py-4 shadow-[inset_0_1px_0_rgb(240_220_173/0.14)] [@media(max-height:740px)]:py-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#E0C58E]">
              {beat?.kicker} · {look < 0 ? ui.sideLeft : ui.sideRight}
            </p>
            <p className="mt-2 text-lg font-semibold text-[#F5F0EA]">{readingInfo?.title ?? sideInfo?.title}</p>
            <p className="mt-1 text-sm leading-relaxed text-[#B9C3D8]">{readingInfo?.body ?? sideInfo?.note}</p>
            {atBook && <p className="mt-3 font-mono text-[11px] text-[#F5F0EA]">{bookLabel(spread)}</p>}
          </div>

          {watchable && playerBar()}
        </div>

        {/* Controls */}
        <div className="pointer-events-none absolute inset-x-0 bottom-6 flex flex-col items-center gap-3">
          {station === 4 && look !== 0 && !atBook && !inspect && !back && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2" role="group" aria-label={ui.lecterns}>
              {/* Right wall: screen-right is the near lectern, so the buttons run 06 → 04 like the room. */}
              {[0, 1, 2]
                .map((k) => (look < 0 ? k : 5 - k))
                .map((i) => (
                  <button
                    key={BOOKS[i].id}
                    ref={(el) => {
                      lecternRefs.current[i] = el;
                    }}
                    type="button"
                    className={BTN}
                    onClick={() => sceneRef.current?.read(i)}
                  >
                    <span className="font-mono text-[11px] text-[#E0C58E]">{String(i + 1).padStart(2, "0")}</span>
                    {copy.scene.deliverables[i]}
                  </button>
                ))}
            </div>
          )}
          {atBook && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2" role="group" aria-label={ui.bookGroup}>
              <button ref={leaveRef} type="button" className={BTN} onClick={() => sceneRef.current?.read(null)}>
                ↩ {ui.leaveBook}
              </button>
              {spread === 0 ? (
                <button type="button" className={BTN} onClick={() => sceneRef.current?.openBook()}>
                  {ui.openBook}
                </button>
              ) : (
                <>
                  <button type="button" className={BTN} onClick={() => sceneRef.current?.flipBook(-1)}>
                    ‹ {ui.prevPage}
                  </button>
                  <button type="button" className={BTN} onClick={() => sceneRef.current?.closeBook()}>
                    {ui.closeBook}
                  </button>
                  <button type="button" className={BTN} disabled={spread >= 4} onClick={() => sceneRef.current?.flipBook(1)}>
                    {ui.nextPage} ›
                  </button>
                </>
              )}
            </div>
          )}
          {station >= 0 && (
            <div className="pointer-events-auto flex items-center gap-2" role="group" aria-label={ui.nav}>
              <button
                type="button"
                className={BTN}
                aria-pressed={look === -1}
                disabled={look === -1}
                onClick={() => setLook(look === 1 ? 0 : -1)}
              >
                ◀ {look === 1 ? ui.front : ui.left}
              </button>
              {/* detail 0 = keyboard Enter/Space: a tap; pointer presses go through holdDown/holdUp. */}
              <button
                type="button"
                className={`${BTN} touch-none`}
                title={ui.holdHint}
                onPointerDown={(event) => holdDown(event, -1)}
                onPointerUp={() => holdUp(-1)}
                onPointerLeave={stopWalk}
                onPointerCancel={stopWalk}
                onClick={(event) => event.detail === 0 && tap(-1)}
              >
                ↑ {ui.back}
              </button>
              <span className="min-w-[4.5rem] text-center font-mono text-[11px] tracking-[0.2em] text-[#F5F0EA]">
                {String(station + 1).padStart(2, "0")} / 05
              </span>
              <button
                type="button"
                className={`${BTN_GO} touch-none`}
                title={ui.holdHint}
                disabled={atEnd && look === 0 && !back}
                onPointerDown={(event) => holdDown(event, 1)}
                onPointerUp={() => holdUp(1)}
                onPointerLeave={stopWalk}
                onPointerCancel={stopWalk}
                onClick={(event) => event.detail === 0 && tap(1)}
              >
                {ui.forward} ↓
              </button>
              <button
                type="button"
                className={BTN}
                aria-pressed={look === 1}
                disabled={look === 1}
                onClick={() => setLook(look === -1 ? 0 : 1)}
              >
                {look === -1 ? ui.front : ui.right} ▶
              </button>
            </div>
          )}
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#B9C3D8]/85">
            {station < 0 ? ui.enterHint : atBook ? ui.bookHint : ui.roomHint}
          </p>
        </div>

        <p aria-live="polite" className="sr-only">
          {status}
        </p>
      </div>
    </section>
  );
}
