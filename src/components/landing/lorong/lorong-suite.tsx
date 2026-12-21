"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type Lenis from "lenis";
import type { HoverTarget, InspectInfo, Lorong } from "./scene";
import { createLorongAudio, type LorongAudio } from "./audio";
import { ARTIFACT_IDS, detailOf, HOTSPOT_IDS, hotspotsForStation } from "./content";
import { COPY, langOf } from "./copy";
import { type Look, keyAction } from "./controls";
import { LorongMiniMap } from "./minimap";
import { proofOf, type ProofTone } from "./proof";
import {
  BOOKS,
  CORRIDOR,
  corridorProgress,
  lateral,
  relative,
  STATION_Z,
  strafe,
  type Strafer,
  TAP_METRES,
  walkZ,
  zoneAtZ,
} from "./facts";

const BTN =
  "inline-flex min-h-11 items-center gap-2 rounded-full border border-[#9FB3D4]/25 bg-[#111C33]/92 px-4 text-[13px] font-medium text-[#F4F7FC] transition-colors hover:border-[#9FB3D4]/55 disabled:pointer-events-none disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF]";
const BTN_GO =
  "inline-flex min-h-11 items-center gap-2 rounded-full bg-[#6AA8FF] px-5 text-[13px] font-semibold text-[#091122] transition-colors hover:bg-[#6AA8FF] disabled:pointer-events-none disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF]";

const CLICK_SLOP = 6;
const TAP_MS = 200;
const STAGE_VIEW_OFFSET = 8.5;
const TOTAL_DISCOVERABLES = HOTSPOT_IDS.length + ARTIFACT_IDS.length;
const STAGE_HOTSPOTS = [0, 1, 2, 3].map((st) => hotspotsForStation("id", st));

function computeSealedStages(visitedSet: Set<string>, simulatedSet: Set<string>): boolean[] {
  return [0, 1, 2, 3, 4].map((st) => {
    if (st === 4) return ARTIFACT_IDS.some((id) => visitedSet.has(id));
    const items = STAGE_HOTSPOTS[st] ?? [];
    const hasAction = items.some((it) => it.role === "action" && visitedSet.has(it.id));
    const hasOutput = items.some((it) => it.role === "output" && visitedSet.has(it.id));
    const hasSim = items.some((it) => simulatedSet.has(it.id));
    return (hasAction && hasOutput) || hasSim;
  });
}

const PROOF_TONE_CLASS: Record<ProofTone, string> = {
  muted: "text-[#9FB3D4]/85",
  ok: "text-[#93C0FF]",
  warn: "text-[#F0883E]",
  accent: "text-[#C9DCF8]",
  code: "text-[#F4F7FC]",
};

type ZoneCursor = "enter" | "back" | "left" | "right" | "front" | "open" | "page" | "hotspot" | null;

/** `primary` overrides the hero CTA (members go to the dashboard); guests keep the corridor's own label. */
export function LorongSuite({ lang, primary }: { lang: string; primary?: { href: string; label: string } }) {
  const langKey = langOf(lang);
  const copy = COPY[langKey];
  const cta = primary ?? { href: `/${lang}/register`, label: copy.hero.primary };
  const { ui } = copy;

  const trackRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Lorong | null>(null);
  const audioRef = useRef<LorongAudio | null>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const scrollToElRef = useRef<(el: HTMLElement) => void>((el) => el.scrollIntoView());

  const walkerRef = useRef<{ z: number; vz: number }>({ z: CORRIDOR.heroZ, vz: 0 });
  const strafeRef = useRef<Strafer>({ x: 0, vx: 0 });
  const wheelImpulseRef = useRef(0);
  const heldRef = useRef<-1 | 0 | 1>(0);
  const heldKeyRef = useRef<string | null>(null);
  const heldStrafeRef = useRef<-1 | 0 | 1>(0);
  const heldStrafeKeyRef = useRef<string | null>(null);
  const shiftRef = useRef(false);
  const pressAtRef = useRef(0);
  const pressRef = useRef<{ x: number; y: number; dragging: boolean } | null>(null);
  const enteredRef = useRef(false);
  const zoneKindRef = useRef<"vestibule" | "station" | "release">("vestibule");
  const stationRef = useRef(0);
  const zoneRef = useRef<ZoneCursor>(null);
  const hoverKeyRef = useRef("");
  const lastHoverAtRef = useRef(0);
  const isMovingRef = useRef(false);
  const animPausedRef = useRef(false);
  const prevInspectRef = useRef<InspectInfo | null>(null);
  const inspectActiveRef = useRef(false);
  const readingActiveRef = useRef(false);
  const tourRef = useRef(false);
  const visitedIdsRef = useRef<string[]>([]);
  const simulatedIdsRef = useRef<string[]>([]);
  const prevSealCountRef = useRef(0);

  const [entered, setEntered] = useState(false);
  const [zoneKind, setZoneKind] = useState<"vestibule" | "station" | "release">("vestibule");
  const [station, setStation] = useState(0);
  const [look, setLookState] = useState<Look>(0);
  const [moving, setMoving] = useState(false);
  const [back, setBack] = useState(false);
  const [spread, setSpread] = useState(0);
  const [reading, setReading] = useState<number | null>(null);
  const [animPaused, setAnimPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [tourOn, setTourOn] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [zone, setZone] = useState<ZoneCursor>(null);
  const [hoverTarget, setHoverTarget] = useState<HoverTarget | null>(null);
  const [inspect, setInspect] = useState<InspectInfo | null>(null);
  const [visitedIds, setVisitedIds] = useState<string[]>([]);
  const [simulatedIds, setSimulatedIds] = useState<string[]>([]);
  const [lastSimId, setLastSimId] = useState<string | null>(null);
  const [portalNotice, setPortalNotice] = useState<string | null>(null);

  const leaveRef = useRef<HTMLButtonElement>(null);

  const syncSeals = useCallback(
    (nextVisited: readonly string[], nextSimulated: readonly string[]) => {
      const nextSeals = computeSealedStages(new Set(nextVisited), new Set(nextSimulated));
      sceneRef.current?.setSealedStages(nextSeals);
      const nextCount = nextSeals.filter(Boolean).length;
      if (nextCount > prevSealCountRef.current) {
        audioRef.current?.playSealUnlock(nextCount);
        if (nextCount === 5) setPortalNotice(ui.allSealsUnlocked);
      }
      prevSealCountRef.current = nextCount;
    },
    [ui.allSealsUnlocked],
  );

  const markVisited = useCallback(
    (id: string) => {
      if (visitedIdsRef.current.includes(id)) return;
      const next = [...visitedIdsRef.current, id];
      visitedIdsRef.current = next;
      setVisitedIds(next);
      syncSeals(next, simulatedIdsRef.current);
    },
    [syncSeals],
  );

  const runSimulation = useCallback(
    (id: string, role: "action" | "output", tint: number) => {
      sceneRef.current?.triggerSimulation(id, tint);
      audioRef.current?.playSimulate(role);
      setLastSimId(id);
      if (!simulatedIdsRef.current.includes(id)) {
        const next = [...simulatedIdsRef.current, id];
        simulatedIdsRef.current = next;
        setSimulatedIds(next);
        syncSeals(visitedIdsRef.current, next);
      }
    },
    [syncSeals],
  );

  const cancelTour = useCallback(() => {
    if (!tourRef.current) return;
    tourRef.current = false;
    setTourOn(false);
  }, []);

  const syncZoneFromZ = useCallback((z: number) => {
    const info = zoneAtZ(z);
    if (info.kind !== zoneKindRef.current) {
      zoneKindRef.current = info.kind;
      setZoneKind(info.kind);
    }
    if (info.station >= 0 && info.station !== stationRef.current) {
      stationRef.current = info.station;
      setStation(info.station);
      audioRef.current?.playStageCross(info.station);
    }
    if (progressBarRef.current) {
      progressBarRef.current.style.transform = `scaleX(${corridorProgress(z).toFixed(4)})`;
    }
  }, []);

  const setLook = useCallback((next: Look) => {
    setLookState(next);
    zoneRef.current = null;
    hoverKeyRef.current = "";
    setZone(null);
    setHoverTarget(null);
    sceneRef.current?.setLook(next);
  }, []);

  const teleportToZ = useCallback(
    (z: number) => {
      if (!enteredRef.current) return;
      cancelTour();
      wheelImpulseRef.current = 0;
      setLook(0);
      walkerRef.current = { z, vz: 0 };
      sceneRef.current?.setZ(z, false);
      syncZoneFromZ(z);
    },
    [cancelTour, setLook, syncZoneFromZ],
  );

  const lockMainScroll = useCallback((lock: boolean) => {
    const main = document.getElementById("main");
    if (!main) return;
    if (lock) {
      main.scrollTop = 0;
      main.style.overflowY = "hidden";
      lenisRef.current?.stop();
    } else {
      main.style.overflowY = "";
      lenisRef.current?.start();
    }
  }, []);

  const enter = useCallback(() => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    isMovingRef.current = false;
    wheelImpulseRef.current = 0;
    zoneRef.current = null;
    hoverKeyRef.current = "";
    setEntered(true);
    lockMainScroll(true);
    const startZ = STATION_Z[0] + STAGE_VIEW_OFFSET;
    walkerRef.current = { z: startZ, vz: 0 };
    strafeRef.current = { x: 0, vx: 0 };
    sceneRef.current?.setEntered(true);
    sceneRef.current?.setZ(startZ, false);
    syncZoneFromZ(startZ);
  }, [lockMainScroll, syncZoneFromZ]);

  const stopWalk = useCallback(() => {
    heldRef.current = 0;
    heldKeyRef.current = null;
  }, []);

  const stopAll = useCallback(() => {
    stopWalk();
    heldStrafeRef.current = 0;
    heldStrafeKeyRef.current = null;
    shiftRef.current = false;
    wheelImpulseRef.current = 0;
    isMovingRef.current = false;
  }, [stopWalk]);

  const exitCorridor = useCallback(() => {
    if (!enteredRef.current) return;
    cancelTour();
    stopAll();
    enteredRef.current = false;
    zoneKindRef.current = "vestibule";
    stationRef.current = 0;
    zoneRef.current = null;
    hoverKeyRef.current = "";
    setEntered(false);
    lockMainScroll(false);
    walkerRef.current = { z: CORRIDOR.heroZ, vz: 0 };
    strafeRef.current = { x: 0, vx: 0 };
    sceneRef.current?.setEntered(false);
    setReading(null);
    setInspect(null);
    setHoverTarget(null);
    setLookState(0);
    setBack(false);
    setMoving(false);
    setZoneKind("vestibule");
    setStation(0);
    setSoundOn(false);
    void audioRef.current?.setEnabled(false);
    requestAnimationFrame(() => {
      const after = document.getElementById("masalah");
      if (after) scrollToElRef.current(after);
    });
  }, [cancelTour, lockMainScroll, stopAll]);

  const startWalk = useCallback(
    (dir: -1 | 1) => {
      cancelTour();
      if (!enteredRef.current) {
        enter();
        return;
      }
      wheelImpulseRef.current = 0;
      heldRef.current = dir;
    },
    [cancelTour, enter],
  );

  const tap = useCallback(
    (dir: -1 | 1) => {
      cancelTour();
      wheelImpulseRef.current = 0;
      const { along, across } = relative(dir, 0, sceneRef.current?.heading() ?? 0);
      let nextZ = walkerRef.current.z - along * TAP_METRES;
      let wrapped = false;
      if (nextZ < CORRIDOR.walkBack) {
        nextZ = CORRIDOR.wrapFrontIn;
        wrapped = true;
        setPortalNotice(ui.portalWrappedForward);
      } else if (nextZ > CORRIDOR.walkFront) {
        nextZ = CORRIDOR.wrapBackIn;
        wrapped = true;
        setPortalNotice(ui.portalWrappedBack);
      }
      walkerRef.current = { z: nextZ, vz: 0 };
      sceneRef.current?.setZ(nextZ, wrapped);
      syncZoneFromZ(nextZ);
      if (across) {
        const x = lateral(strafeRef.current.x + across * TAP_METRES);
        strafeRef.current = { x, vx: 0 };
        sceneRef.current?.setStrafe(x);
      }
    },
    [cancelTour, syncZoneFromZ, ui.portalWrappedBack, ui.portalWrappedForward],
  );

  const holdDown = (event: React.PointerEvent<HTMLButtonElement>, dir: -1 | 1) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pressAtRef.current = performance.now();
    startWalk(dir);
  };

  const holdUp = (dir: -1 | 1) => {
    const quick = heldRef.current === dir && performance.now() - pressAtRef.current < TAP_MS;
    stopWalk();
    if (quick) tap(dir);
  };

  useEffect(() => {
    if (entered && progressBarRef.current) {
      progressBarRef.current.style.transform = `scaleX(${corridorProgress(walkerRef.current.z).toFixed(4)})`;
    }
  }, [entered]);

  useEffect(() => {
    if (!portalNotice) return;
    const id = window.setTimeout(() => setPortalNotice(null), 2200);
    return () => window.clearTimeout(id);
  }, [portalNotice]);

  useEffect(() => {
    const track = trackRef.current;
    const canvas = canvasRef.current;
    const main = document.getElementById("main");
    if (!track || !canvas || !main) return;

    let kill: (() => void) | undefined;
    let cancelled = false;
    const audio = createLorongAudio();
    audioRef.current = audio;
    let wasMoving = false;
    let raf = 0;
    let prev = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      if (enteredRef.current) {
        if (tourRef.current && !animPausedRef.current && !inspectActiveRef.current && !readingActiveRef.current) {
          const tourSpeed = 3.6;
          let nextZ = walkerRef.current.z - tourSpeed * dt;
          if (nextZ <= -85) {
            nextZ = -85;
            tourRef.current = false;
            setTourOn(false);
          }
          walkerRef.current = { z: nextZ, vz: -tourSpeed };
          sceneRef.current?.setZ(nextZ, false);
          sceneRef.current?.setYaw(Math.sin((nextZ / 16) * Math.PI) * 0.24);
          syncZoneFromZ(nextZ);
          isMovingRef.current = true;
          audioRef.current?.setMotion(Math.min(1, tourSpeed / 14), false);
          if (!wasMoving) {
            wasMoving = true;
            setMoving(true);
          }
          raf = requestAnimationFrame(frame);
          return;
        }
        const heading = sceneRef.current?.heading() ?? 0;
        const { along, across } = relative(heldRef.current, heldStrafeRef.current, heading);
        if (along !== 0) wheelImpulseRef.current = 0;

        let wheelMoving = false;
        if (Math.abs(wheelImpulseRef.current) > 0.002) {
          const step = wheelImpulseRef.current * (1 - Math.exp(-dt * 11));
          wheelImpulseRef.current -= step;
          if (Math.abs(wheelImpulseRef.current) <= 0.002) wheelImpulseRef.current = 0;
          let nextZ = walkerRef.current.z - step;
          let wrapped = false;
          if (nextZ < CORRIDOR.walkBack) {
            nextZ = CORRIDOR.wrapFrontIn;
            wrapped = true;
            setPortalNotice(ui.portalWrappedForward);
          } else if (nextZ > CORRIDOR.walkFront) {
            nextZ = CORRIDOR.wrapBackIn;
            wrapped = true;
            setPortalNotice(ui.portalWrappedBack);
          }
          walkerRef.current = { z: nextZ, vz: walkerRef.current.vz };
          sceneRef.current?.setZ(nextZ, wrapped);
          syncZoneFromZ(nextZ);
          wheelMoving = true;
        }

        const before = walkerRef.current;
        const next = walkZ(before, along, dt, shiftRef.current);
        walkerRef.current = { z: next.z, vz: next.vz };
        if (next.z !== before.z || next.wrapped !== 0) {
          sceneRef.current?.setZ(next.z, next.wrapped !== 0);
          syncZoneFromZ(next.z);
          if (next.wrapped === 1) setPortalNotice(ui.portalWrappedForward);
          else if (next.wrapped === -1) setPortalNotice(ui.portalWrappedBack);
        }
        const side = strafe(strafeRef.current, across, dt);
        if (side.x !== strafeRef.current.x) sceneRef.current?.setStrafe(side.x);
        strafeRef.current = side;
        const isMoving = wheelMoving || Math.abs(next.vz) > 0.05 || Math.abs(side.vx) > 0.05;
        isMovingRef.current = isMoving;
        const speedRush = Math.min(1, (Math.abs(next.vz) + Math.abs(wheelImpulseRef.current) * 3) / 14);
        audioRef.current?.setMotion(speedRush, animPausedRef.current);
        if (isMoving !== wasMoving) {
          wasMoving = isMoving;
          setMoving(isMoving);
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    void import("./scene").then(async ({ createLorong }) => {
      if (cancelled) return;
      let created: Lorong;
      try {
        created = createLorong(canvas, langKey);
      } catch {
        return;
      }
      sceneRef.current = created;
      if (window.innerWidth >= 1024) setMapOpen(true);
      created.setSealedStages(computeSealedStages(new Set(visitedIdsRef.current), new Set(simulatedIdsRef.current)));
      created.onBookChange(setSpread);
      created.onRead((index, side) => {
        readingActiveRef.current = index !== null;
        if (index !== null) cancelTour();
        setReading(index);
        if (index !== null) markVisited(BOOKS[index].id);
        if (side) setLookState(side);
      });
      created.onFacing(setBack);
      created.onInspect((info) => {
        const prevInspect = prevInspectRef.current;
        prevInspectRef.current = info;
        inspectActiveRef.current = Boolean(info);
        if (info && info.id !== prevInspect?.id) {
          audio.playInspect(info.role, true);
          setLastSimId(null);
          cancelTour();
        } else if (!info && prevInspect) {
          audio.playInspect(prevInspect.role, false);
          setLastSimId(null);
        }
        setInspect(info);
        if (info) {
          wheelImpulseRef.current = 0;
          zoneRef.current = null;
          hoverKeyRef.current = "";
          markVisited(info.id);
          setLookState(info.side);
          setZone(null);
          setHoverTarget(null);
          const stationZ = STATION_Z[info.station];
          if (stationZ !== undefined && Math.abs(walkerRef.current.z - stationZ) > 7) {
            walkerRef.current = { z: stationZ, vz: 0 };
            syncZoneFromZ(stationZ);
          }
        }
      });
      if (process.env.NODE_ENV !== "production") Object.assign(window, { __lorong: created });

      const { default: LenisCtor } = await import("lenis");
      const { default: gsap } = await import("gsap");
      if (cancelled) {
        created.destroy();
        return;
      }

      const activeLenis = new LenisCtor({
        wrapper: main,
        content: (main.querySelector("#main-content") as HTMLElement | null) ?? undefined,
        // Smoothing the wheel every frame reads as a glide; a 1.4 s tween that
        // restarts on each tick read as lag.
        lerp: 0.09,
        smoothWheel: true,
        wheelMultiplier: 1,
        prevent: (node) => node instanceof HTMLElement && Boolean(node.closest("[data-lorong-inspect]")),
      });
      lenisRef.current = activeLenis;
      if (enteredRef.current) activeLenis.stop();
      const tick = (time: number) => activeLenis.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      scrollToElRef.current = (el) => {
        activeLenis.scrollTo(el, { immediate: false, duration: 0.9 });
      };

      const intro = gsap.timeline({ delay: 0.15 }).from("[data-hero-line]", {
        yPercent: 55,
        opacity: 0,
        duration: 0.85,
        stagger: 0.08,
        ease: "power3.out",
      });

      if (enteredRef.current) {
        created.setEntered(true);
        created.setZ(walkerRef.current.z, true);
      }

      kill = () => {
        intro.kill();
        gsap.ticker.remove(tick);
        activeLenis.destroy();
        lenisRef.current = null;
        created.destroy();
      };
    }).catch(() => {});

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stopAll();
      main.style.overflowY = "";
      scrollToElRef.current = (el) => el.scrollIntoView();
      sceneRef.current = null;
      audio.destroy();
      audioRef.current = null;
      kill?.();
    };
  }, [cancelTour, langKey, markVisited, stopAll, syncZoneFromZ, ui.portalWrappedBack, ui.portalWrappedForward]);

  useEffect(() => {
    if (reading !== null) leaveRef.current?.focus();
  }, [reading]);

  const atBook = reading !== null;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      shiftRef.current = event.shiftKey;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const el = event.target instanceof Element ? event.target : null;
      if (el?.closest("input, textarea, select, [contenteditable=true]")) return;
      if (!enteredRef.current) {
        if (event.key === "ArrowDown" || event.key === "PageDown") {
          const rect = trackRef.current?.getBoundingClientRect();
          if (rect && rect.top >= -10 && rect.top <= 40) return;
        }
        return;
      }
      const action = keyAction(event.key, {
        bookOpen: atBook && spread > 0,
        reading: atBook,
        look,
        inspecting: Boolean(inspect),
      });
      if (!action && back && event.key === "Escape") {
        event.preventDefault();
        setLook(0);
        return;
      }
      if (!action) return;
      event.preventDefault();
      const scene = sceneRef.current;
      if (action.type === "step") {
        if (event.repeat || (atBook && spread > 0)) return;
        heldKeyRef.current = event.key.toLowerCase();
        startWalk(action.dir);
      } else if (action.type === "strafe") {
        if (event.repeat) return;
        heldStrafeKeyRef.current = event.key.toLowerCase();
        heldStrafeRef.current = action.dir;
      } else if (action.type === "look") {
        setLook(action.look);
      } else if (action.type === "page") {
        scene?.flipBook(action.dir);
      } else if (action.type === "closeInspect") {
        scene?.closeInspect();
      } else if (action.type === "leaveBook") {
        scene?.read(null);
      } else {
        scene?.closeBook();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      shiftRef.current = event.shiftKey;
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
  }, [spread, atBook, look, inspect, back, setLook, startWalk, stopAll]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => {
      if (event.target instanceof Element && event.target.closest("[data-lorong-inspect]")) return;
      if (!enteredRef.current || inspect || atBook) return;
      cancelTour();
      event.preventDefault();
      event.stopPropagation();
      const impulse = Math.max(-140, Math.min(140, event.deltaY)) * 0.042;
      wheelImpulseRef.current = Math.max(-18, Math.min(18, wheelImpulseRef.current + impulse));
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, [atBook, cancelTour, inspect]);

  const toggleAnimPause = () => {
    const next = !animPaused;
    animPausedRef.current = next;
    setAnimPaused(next);
    sceneRef.current?.setAnimPaused(next);
  };

  const toggleSound = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = await audio.setEnabled(!soundOn);
    setSoundOn(next);
    if (next) audio.playStageCross(stationRef.current);
  };

  const toggleTour = () => {
    const next = !tourOn;
    if (next) {
      sceneRef.current?.closeInspect();
      sceneRef.current?.read(null);
      setLook(0);
      if (walkerRef.current.z <= -82) {
        const startZ = STATION_Z[0] + STAGE_VIEW_OFFSET;
        walkerRef.current = { z: startZ, vz: 0 };
        sceneRef.current?.setZ(startZ, true);
        syncZoneFromZ(startZ);
      }
      if (animPausedRef.current) {
        animPausedRef.current = false;
        setAnimPaused(false);
        sceneRef.current?.setAnimPaused(false);
      }
    }
    tourRef.current = next;
    setTourOn(next);
  };

  const zoneAt = (fx: number): ZoneCursor => {
    if (inspect) return null;
    if (!enteredRef.current) return "enter";
    if (atBook) return "page";
    if (look !== 0) return "front";
    if (back) return "back";
    if (fx < 0.2) return "left";
    if (fx > 0.8) return "right";
    return null;
  };

  const runZone = (z: ZoneCursor) => {
    if (z === "enter") enter();
    else if (z === "back") setLook(0);
    else if (z === "left") setLook(-1);
    else if (z === "right") setLook(1);
    else if (z === "front") setLook(0);
  };

  const ndcOf = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const fx = (event.clientX - rect.left) / rect.width;
    const fy = (event.clientY - rect.top) / rect.height;
    return { fx, fy, nx: fx * 2 - 1, ny: -fy * 2 + 1, width: rect.width, height: rect.height };
  };

  const activeStage = zoneKind === "station" ? station : zoneKind === "release" ? 4 : -1;
  const beat = activeStage >= 0 ? copy.beats[activeStage] : null;
  const sideInfo = beat && look !== 0 ? (look < 0 ? beat.left : beat.right) : null;
  const detailView = inspect ? detailOf(langKey, inspect.id) : null;
  const proofView = detailView ? proofOf(langKey, detailView.id) : null;
  const sealedStages = computeSealedStages(new Set(visitedIds), new Set(simulatedIds));
  const sealedCount = sealedStages.filter(Boolean).length;
  const oppositeSide = inspect && inspect.x < 0 ? "right-10 max-sm:right-4" : "left-10 max-sm:left-4";
  const readingInfo = reading !== null ? detailOf(langKey, BOOKS[reading].id) : null;

  const inspectSiblingIds = detailView ? hotspotsForStation(langKey, detailView.station).map((item) => item.id) : [];
  const currentSiblingIdx = detailView ? inspectSiblingIds.indexOf(detailView.id) : -1;

  const hoverDetail = hoverTarget ? detailOf(langKey, hoverTarget.id) : null;
  const cursorText = hoverDetail
    ? `${hoverDetail.role === "action" ? ui.roleAction : ui.roleOutput} · ${hoverDetail.title}`
    : zone === "enter"
      ? `${copy.hero.secondary} ↓`
      : zone === "back"
        ? `◀ ${ui.front}`
        : zone === "left"
          ? `◀ ${ui.left}`
          : zone === "right"
            ? `${ui.right} ▶`
            : zone === "front"
              ? `${ui.front} ▲`
              : zone === "open"
                ? ui.openBook
                : zone === "page"
                  ? ui.bookHint.split(" · ")[0]
                  : "";

  function bookLabel(s: number) {
    const chapters = BOOKS[reading ?? 0].chapters;
    if (s === 0) return ui.bookClosed;
    if (s === 1) return `${ui.contents} · ${ui.chapter} 1 ${chapters[0].title}`;
    if (s === 4) return `${ui.chapter} 5 ${chapters[4].title} · ${ui.notes}`;
    const a = s * 2 - 2;
    return `${ui.chapter} ${a} ${chapters[a - 1].title} · ${ui.chapter} ${a + 1} ${chapters[a].title}`;
  }

  const headerLocation = !entered
    ? "00 / 05"
    : zoneKind === "vestibule"
      ? ui.vestibuleLabel
      : zoneKind === "release"
        ? ui.releaseChamberLabel
        : `${String(station + 1).padStart(2, "0")} / 05`;

  const status = detailView
    ? `${ui.inspect}: ${detailView.title}.`
    : beat
      ? `${ui.stage(activeStage + 1, beat.title)}${sideInfo ? ui.looking(look < 0 ? ui.sideLeft : ui.sideRight, sideInfo.title) : ""}${readingInfo ? ` ${readingInfo.title}: ${bookLabel(spread)}.` : ""}`
      : ui.entrance;

  return (
    <section
      ref={trackRef}
      aria-label={ui.brand}
      className="relative lorong-page"
      style={{ height: "100svh" }}
    >
      <div
        ref={viewportRef}
        className="sticky top-0 h-[calc(100svh-3.5rem)] select-none overflow-hidden bg-[#111C33]"
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`absolute inset-0 size-full touch-none ${
            inspect
              ? "cursor-grab active:cursor-grabbing"
              : zone === "page"
                ? "cursor-grab active:cursor-grabbing"
                : zone || hoverTarget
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
            if (cursor) {
              cursor.style.transform = `translate3d(${event.nativeEvent.offsetX + 18}px, ${event.nativeEvent.offsetY + 18}px, 0)`;
            }
            const press = pressRef.current;
            if (press) {
              const dx = event.clientX - press.x;
              const dy = event.clientY - press.y;
              if (!press.dragging && (Math.abs(dx) > CLICK_SLOP || Math.abs(dy) > CLICK_SLOP)) {
                press.dragging = true;
                cancelTour();
              }
              if (press.dragging) sceneRef.current?.drag(dx / width, dy / height);
              return;
            }
            if (isMovingRef.current) return;
            const nowMs = performance.now();
            if (nowMs - lastHoverAtRef.current < 45) return;
            lastHoverAtRef.current = nowMs;

            const hit = sceneRef.current?.hover(nx, ny) ?? null;
            const nextHoverKey = hit ? `${hit.kind}:${hit.id}` : "";
            if (nextHoverKey !== hoverKeyRef.current) {
              hoverKeyRef.current = nextHoverKey;
              setHoverTarget(hit);
              if (hit) audioRef.current?.playHover(hit.role);
            }
            if (hit) {
              const nextZone: ZoneCursor = hit.kind === "lectern" ? "open" : "hotspot";
              if (nextZone !== zoneRef.current) {
                zoneRef.current = nextZone;
                setZone(nextZone);
              }
              return;
            }
            const nextZone = zoneAt(fx);
            if (nextZone !== zoneRef.current) {
              zoneRef.current = nextZone;
              setZone(nextZone);
            }
          }}
          onPointerLeave={() => {
            if (!pressRef.current) {
              zoneRef.current = null;
              hoverKeyRef.current = "";
              setZone(null);
              setHoverTarget(null);
            }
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

        {/* Floating pointer tooltip over interactive 3D objects & floating game icons */}
        <div
          ref={cursorRef}
          aria-hidden="true"
          className={`pointer-events-none absolute left-0 top-0 z-10 whitespace-nowrap rounded-full border border-[#9FB3D4]/30 bg-[#111C33]/96 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F4F7FC] transition-opacity duration-150 ${
            cursorText && !inspect ? "opacity-100" : "opacity-0"
          }`}
        >
          {cursorText}
        </div>

        {/* Edge atmospheric scrims */}
        <div
          className={`pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_45%,transparent_54%,rgba(26,41,71,0.45)_100%)] transition-opacity duration-500 ${
            !entered ? "opacity-90" : "opacity-35"
          }`}
        />
        <div
          className={`pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(9,17,34,0.84)_0%,rgba(9,17,34,0.7)_58%,rgba(9,17,34,0.88)_100%)] transition-opacity duration-700 md:bg-[linear-gradient(90deg,rgba(9,17,34,0.9)_0%,rgba(9,17,34,0.76)_36%,rgba(9,17,34,0.22)_60%,transparent_82%)] ${
            !entered ? "opacity-100" : "opacity-0"
          }`}
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-[linear-gradient(180deg,transparent_0%,rgba(9,17,34,0.78)_72%,#091122_100%)]" />

        {/* Structured Game-Style 3D Object Inspector Card */}
        {detailView && (
          <div
            data-lorong-inspect=""
            className={`absolute bottom-24 z-30 max-h-[calc(100svh-14.25rem)] w-[26.5rem] max-w-[calc(100%-2rem)] overflow-y-auto overscroll-contain touch-pan-y select-text rounded-2xl border border-[#9FB3D4]/24 bg-[#111C33]/96 px-5 py-4 shadow-[inset_0_1px_0_rgb(244_247_252/0.06),0_24px_60px_rgba(9,17,34,0.55)] [scrollbar-color:rgba(159,179,212,0.45)_transparent] [scrollbar-width:thin] max-sm:bottom-44 max-sm:max-h-[calc(100svh-19.5rem)] ${oppositeSide}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] ${
                    detailView.role === "action"
                      ? "border-[#7BA7E8]/55 bg-[#7BA7E8]/14 text-[#C9DCF8]"
                      : "border-[#6AA8FF]/50 bg-[#6AA8FF]/12 text-[#93C0FF]"
                  }`}
                >
                  {detailView.role === "action" ? ui.roleAction : ui.roleOutput}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9FB3D4]/90">
                  {copy.beats[detailView.station]?.kicker}
                </span>
              </div>
              <button
                type="button"
                onClick={() => sceneRef.current?.closeInspect()}
                className="-mt-1 inline-flex min-h-9 shrink-0 items-center rounded-full border border-[#9FB3D4]/30 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F4F7FC] transition-colors hover:border-[#9FB3D4]/65 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF]"
              >
                {ui.close} ✕
              </button>
            </div>

            <h3 className="mt-2.5 text-lg font-semibold leading-snug text-[#F4F7FC]">{detailView.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#9FB3D4]">{detailView.summary}</p>

            {proofView && (
              <div className="mt-3.5 rounded-xl border border-[#9FB3D4]/20 bg-[#1A2947] p-3">
                <div className="flex items-center justify-between gap-2 border-b border-[#9FB3D4]/15 pb-1.5 font-mono text-[11px]">
                  <span className="uppercase tracking-[0.14em] text-[#9FB3D4]">{ui.proofLabel}</span>
                  <span className="truncate text-[#9FB3D4]/90">{proofView.sourceLabel}</span>
                </div>
                <pre className="mt-2 overflow-x-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed">
                  {proofView.lines.map((line) => (
                    <span key={line.text} className={`block ${PROOF_TONE_CLASS[line.tone ?? "code"]}`}>
                      {line.text}
                    </span>
                  ))}
                </pre>
                {proofView.simAction && (
                  <div className="mt-2.5 border-t border-[#9FB3D4]/15 pt-2.5">
                    <button
                      type="button"
                      data-lorong-simulate=""
                      onClick={() => runSimulation(detailView.id, detailView.role, proofView.simAction!.tint)}
                      className="inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#9FB3D4]/35 bg-[#111C33]/92 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#F4F7FC] transition-colors hover:border-[#6AA8FF] hover:bg-[#1A2947] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6AA8FF]"
                    >
                      <span aria-hidden="true">▶</span>
                      <span>{proofView.simAction.buttonLabel}</span>
                    </button>
                    {lastSimId === detailView.id && (
                      <p
                        data-lorong-sim-result=""
                        className="mt-2 rounded-lg border border-[#6AA8FF]/45 bg-[#111C33]/92 px-2.5 py-1.5 text-[11px] leading-snug text-[#93C0FF]"
                      >
                        ✓ {proofView.simAction.resultBanner}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="mt-3.5 border-t border-[#9FB3D4]/15 pt-3">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F4F7FC]/90">
                {detailView.role === "action" ? ui.bulletsActionTitle : ui.bulletsOutputTitle}
              </p>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#F4F7FC]/90">
                {detailView.bullets.map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <span aria-hidden="true" className="mt-1 size-1.5 shrink-0 rounded-full bg-[#9FB3D4]/70" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-3.5 flex flex-wrap gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
              <span className="rounded-md border border-[#9FB3D4]/25 bg-[#1A2947] px-2 py-1 text-[#F4F7FC]/90">
                NIST {detailView.nist}
              </span>
              <span className="rounded-md border border-[#9FB3D4]/25 bg-[#1A2947] px-2 py-1 text-[#9FB3D4]">
                ISO {detailView.iso}
              </span>
            </div>

            <div className="mt-4 flex flex-col gap-2 border-t border-[#9FB3D4]/15 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                {currentSiblingIdx > 0 && (
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.inspectById(inspectSiblingIds[currentSiblingIdx - 1])}
                    className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full border border-[#9FB3D4]/30 px-3 text-xs text-[#F4F7FC] transition-colors hover:border-[#9FB3D4]/60"
                  >
                    ‹ {ui.prevItem}
                  </button>
                )}
                {currentSiblingIdx >= 0 && currentSiblingIdx < inspectSiblingIds.length - 1 && (
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.inspectById(inspectSiblingIds[currentSiblingIdx + 1])}
                    className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full border border-[#9FB3D4]/35 bg-[#1A2947] px-3 text-xs text-[#F4F7FC] transition-colors hover:border-[#6AA8FF]"
                  >
                    {ui.nextItem} ›
                  </button>
                )}
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9FB3D4]/80 max-sm:hidden">
                {ui.spinHint}
              </span>
            </div>
          </div>
        )}

        {/* Portal loop toast when crossing corridor ends seamlessly */}
        {portalNotice && (
          <div className="pointer-events-none absolute inset-x-0 top-16 z-30 flex justify-center">
            <p className="rounded-full border border-[#9FB3D4]/30 bg-[#111C33]/96 px-5 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#F4F7FC]">
              {portalNotice}
            </p>
          </div>
        )}

        {/* Top Corridor HUD Bar */}
        <div className="pointer-events-none absolute inset-x-10 top-5 z-20 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#9FB3D4]/90 max-sm:inset-x-4">
          <div className="flex items-center gap-3">
            <span>{ui.brand}</span>
            {entered && (
              <span className="hidden rounded-full border border-[#9FB3D4]/25 bg-[#111C33]/92 px-3 py-1 text-[11px] tracking-[0.14em] text-[#F4F7FC]/90 sm:inline-flex">
                {ui.discovered(visitedIds.length, TOTAL_DISCOVERABLES)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <span className="rounded-full border border-[#9FB3D4]/20 bg-[#111C33]/92 px-3 py-1.5 text-[#F4F7FC]">
              {headerLocation}
            </span>
            {entered && (
              <button
                type="button"
                data-lorong-tour=""
                aria-pressed={tourOn}
                aria-label={tourOn ? ui.tourStop : ui.tourStart}
                onClick={toggleTour}
                className={`pointer-events-auto inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 font-sans text-xs font-medium normal-case tracking-normal transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF] ${
                  tourOn
                    ? "border-[#6AA8FF] bg-[#1A2947] text-[#F4F7FC]"
                    : "border-[#9FB3D4]/25 bg-[#111C33]/95 text-[#F4F7FC] hover:border-[#9FB3D4]/55"
                }`}
              >
                <span aria-hidden="true" className={tourOn ? "text-[#6AA8FF]" : "text-[#6AA8FF]"}>{tourOn ? "■" : "▶"}</span>
                <span className="hidden md:inline">{tourOn ? ui.tourStop : ui.tourStart}</span>
              </button>
            )}
            {entered && (
              <button
                type="button"
                data-lorong-sound=""
                aria-pressed={soundOn}
                aria-label={soundOn ? ui.soundOn : ui.soundOff}
                onClick={() => void toggleSound()}
                className="pointer-events-auto inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#9FB3D4]/25 bg-[#111C33]/95 px-3.5 font-sans text-xs font-medium normal-case tracking-normal text-[#F4F7FC] transition-colors hover:border-[#9FB3D4]/55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF]"
              >
                <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5 text-[#6AA8FF]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.5 6v4h3l3.5 3V3L5.5 6h-3Z" />
                  {soundOn ? (
                    <>
                      <path d="M11.5 5.2a3.8 3.8 0 0 1 0 5.6" />
                      <path d="M13.6 3.5a6.5 6.5 0 0 1 0 9" />
                    </>
                  ) : (
                    <path d="m11.5 6 3 4m0-4-3 4" />
                  )}
                </svg>
                <span className="hidden md:inline">{soundOn ? ui.soundOn : ui.soundOff}</span>
              </button>
            )}
            {entered && (
              <button
                type="button"
                aria-pressed={animPaused}
                aria-label={animPaused ? ui.playAnim : ui.pauseAnim}
                onClick={toggleAnimPause}
                className="pointer-events-auto inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#9FB3D4]/25 bg-[#111C33]/95 px-3.5 font-sans text-xs font-medium normal-case tracking-normal text-[#F4F7FC] transition-colors hover:border-[#9FB3D4]/55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF]"
              >
                <span aria-hidden="true" className="text-[#9FB3D4]">{animPaused ? "▶" : "❚❚"}</span>
                <span className="hidden md:inline">{animPaused ? ui.playAnim : ui.pauseAnim}</span>
              </button>
            )}
            {entered && (
              <button
                type="button"
                data-lorong-exit=""
                onClick={exitCorridor}
                className="pointer-events-auto inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#9FB3D4]/35 bg-[#111C33]/95 px-4 font-sans text-xs font-medium normal-case tracking-normal text-[#F4F7FC] transition-colors hover:border-[#9FB3D4]/65 hover:bg-[#1A2947] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF]"
              >
                <span>{ui.exitCorridor}</span>
                <span aria-hidden="true" className="text-[#9FB3D4]">✕</span>
              </button>
            )}
          </div>
        </div>

        {/* Full-Length Corridor Progress Runner inside Gallery with 5 Clickable Stage Pips */}
        {entered && (
          <div className="pointer-events-none absolute inset-x-10 top-[4.25rem] z-20 h-3 max-sm:inset-x-4 max-sm:top-[5.75rem]">
            <div aria-hidden="true" className="relative top-1.5 h-px w-full bg-[#9FB3D4]/18">
              <div
                ref={progressBarRef}
                className="h-full w-full origin-left bg-[#6AA8FF] will-change-transform"
                style={{ transform: "scaleX(0)" }}
              />
            </div>
            {copy.beats.map((b, i) => {
              const pct = corridorProgress(STATION_Z[i]) * 100;
              const reached = activeStage >= i;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => teleportToZ(STATION_Z[i] + STAGE_VIEW_OFFSET)}
                  aria-label={`${String(i + 1).padStart(2, "0")} ${b.title}`}
                  title={`${String(i + 1).padStart(2, "0")} ${b.title}`}
                  style={{ left: `${pct.toFixed(2)}%` }}
                  className="pointer-events-auto absolute top-1.5 flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6AA8FF]"
                >
                  <span
                    aria-hidden="true"
                    className={`block rounded-full transition-all duration-200 ${
                      activeStage === i
                        ? "size-2.5 bg-[#6AA8FF]"
                        : reached
                          ? "size-1.5 bg-[#6AA8FF]/80"
                          : "size-1.5 bg-[#9FB3D4]/45 hover:bg-[#9FB3D4]/85"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        )}

        {/* Moving Stage Indicator */}
        <div
          aria-live="polite"
          data-show={entered && moving}
          className="pointer-events-none absolute inset-x-0 top-20 z-10 flex justify-center opacity-0 transition-opacity duration-300 data-[show=true]:opacity-100 max-sm:top-28"
        >
          <p className="flex items-center gap-3 rounded-full border border-[#9FB3D4]/25 bg-[#111C33]/92 px-5 py-2 font-mono text-[11px] uppercase tracking-[0.2em] text-[#9FB3D4]">
            <span aria-hidden="true" className="inline-block h-px w-6 bg-[#9FB3D4]/35" />
            {!moving ? "" : zoneKind === "vestibule" ? ui.vestibuleLabel : zoneKind === "release" ? ui.releaseChamberLabel : beat ? `${beat.kicker} · ${beat.title}` : ""}
            <span aria-hidden="true" className="inline-block h-px w-6 bg-[#9FB3D4]/35" />
          </p>
        </div>

        {/* Collapsible Blueprint Mini-Map & 5 Stage Seal Progress (Sole Right-Hand Stage Navigator) */}
        {entered && !inspect && !atBook && (
          <div className="pointer-events-none absolute top-[6.75rem] right-3 z-20 sm:top-24 sm:right-4 lg:right-6 lg:top-24">
            <LorongMiniMap
              open={mapOpen}
              onToggle={() => setMapOpen((prev) => !prev)}
              onJumpStage={(stIdx) => teleportToZ(STATION_Z[stIdx] + STAGE_VIEW_OFFSET)}
              getPose={() => sceneRef.current?.getPose()}
              beats={copy.beats}
              activeStage={activeStage}
              sealedStages={sealedStages}
              visitedIds={visitedIds}
              mapLabel={ui.mapToggle}
              sealsText={ui.sealsLabel(sealedCount, 5)}
              ariaLabel={ui.stages}
            />
          </div>
        )}

        {/* Hero Entry View (shown before visitor enters the gallery) */}
        <div
          inert={entered}
          data-active={!entered}
          className="pointer-events-none absolute inset-y-0 left-10 flex max-w-[min(36rem,48vw)] flex-col justify-center py-[5svh] transition-opacity duration-700 data-[active=false]:opacity-0 max-sm:left-5 max-sm:max-w-[calc(100%-2.5rem)] max-sm:pb-16 max-sm:pt-14 lg:left-14"
        >
          <p data-hero-line className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#6AA8FF]">
            {copy.hero.kicker}
          </p>
          <h1
            data-hero-line
            className="mt-[2svh] pb-[0.06em] text-balance text-[clamp(1.9rem,min(3.4vw,6svh),3.65rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-[#F4F7FC]"
          >
            {copy.hero.title}
          </h1>
          <p
            data-hero-line
            className="mt-[2svh] max-w-[34rem] text-[clamp(0.9rem,min(1.05vw,1.95svh),1.02rem)] leading-relaxed text-[#F4F7FC]/90"
          >
            {copy.hero.body}
          </p>
          <div data-hero-line className="pointer-events-auto mt-[3svh] flex flex-wrap items-center gap-3">
            <Link
              href={cta.href}
              className="inline-flex min-h-11 items-center rounded-full bg-[#6AA8FF] px-6 text-sm font-semibold text-[#091122] shadow-[0_2px_0_rgb(9_17_34/0.5)] transition-all hover:bg-[#93C0FF] active:translate-y-[2px] active:shadow-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF]"
            >
              {cta.label}
            </Link>
            <button
              type="button"
              onClick={enter}
              className="inline-flex min-h-11 items-center rounded-full border border-[#9FB3D4]/35 bg-[#091122]/90 px-6 text-sm font-medium text-[#F4F7FC] transition-colors hover:border-[#F4F7FC]/65 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF]"
            >
              {copy.hero.secondary}
            </button>
          </div>
          <dl data-hero-line className="mt-[3.2svh] grid grid-cols-2 gap-x-6 gap-y-3 border-t border-[#9FB3D4]/20 pt-4 sm:flex sm:flex-wrap sm:gap-8 [@media(max-height:540px)]:hidden">
            {copy.hero.facts.map((fact) => (
              <div key={fact.label}>
                <dt className="sr-only">{fact.label}</dt>
                <dd>
                  <span className="block text-[clamp(1.25rem,2.6svh,1.5rem)] font-semibold tabular-nums text-[#F4F7FC]">{fact.value}</span>
                  <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-[#9FB3D4]">
                    {fact.label}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Stage Overview Caption (facing straight down the corridor at any station 1..5) */}
        {copy.beats.map((b, i) => (
          <div
            key={b.id}
            inert={!entered || activeStage !== i || look !== 0 || back || Boolean(inspect) || zoneKind === "release"}
            data-active={entered && activeStage === i && look === 0 && !back && !inspect && zoneKind !== "release"}
            className="pointer-events-none absolute bottom-28 left-10 max-w-[27rem] translate-y-4 rounded-2xl border border-[#9FB3D4]/22 bg-[#111C33]/90 px-5 py-4 opacity-0 shadow-[0_16px_40px_rgba(0,0,0,0.45)] transition-all duration-500 ease-out data-[active=true]:translate-y-0 data-[active=true]:opacity-100 max-sm:hidden [@media(max-height:760px)]:hidden"
          >
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#6AA8FF]">{b.kicker}</p>
            <h2 className="mt-1.5 text-[clamp(1.25rem,1.9vw,1.95rem)] font-semibold leading-[1.06] tracking-[-0.025em] text-[#F4F7FC]">
              {b.title}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#9FB3D4]">{b.body}</p>
            <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 border-t border-[#9FB3D4]/15 pt-2.5 font-mono text-[11px] uppercase tracking-[0.16em]">
              <div>
                <dt className="text-[#9FB3D4]/90">NIST</dt>
                <dd className="mt-1 text-[#F4F7FC]">{b.nist}</dd>
              </div>
              <div>
                <dt className="text-[#9FB3D4]/90">ISO 27001</dt>
                <dd className="mt-1 text-[#F4F7FC]">{b.iso}</dd>
              </div>
              <div>
                <dt className="text-[#9FB3D4]/90">{langKey === "en" ? "Output" : "Artefak"}</dt>
                <dd className="mt-1 text-[#F4F7FC]">{b.artifact}</dd>
              </div>
            </dl>
          </div>
        ))}

        {/* Release Chamber Portal Card at the far end of the corridor */}
        {entered && zoneKind === "release" && !inspect && !atBook && (
          <div className="pointer-events-auto absolute bottom-36 left-10 z-20 max-w-[26rem] rounded-2xl border border-[#9FB3D4]/28 bg-[#111C33]/96 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.45)] max-sm:left-4 max-sm:right-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#6AA8FF]">{ui.releaseChamberLabel}</p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-[#F4F7FC]">{copy.beats[4].title}</h2>
            <p className="mt-2 text-xs leading-relaxed text-[#9FB3D4]">{ui.portalLoopHint}</p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <Link
                href={cta.href}
                className="inline-flex min-h-11 items-center rounded-full bg-[#6AA8FF] px-5 text-xs font-semibold text-[#091122] shadow-[0_2px_0_rgb(9_17_34/0.5)] transition-all hover:bg-[#93C0FF] active:translate-y-[2px] active:shadow-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF]"
              >
                {cta.label}
              </Link>
              <a
                href="#hasil"
                onClick={(event) => {
                  const target = document.getElementById("hasil") ?? document.getElementById("keluaran");
                  if (!target) return;
                  event.preventDefault();
                  stopAll();
                  enteredRef.current = false;
                  setEntered(false);
                  lockMainScroll(false);
                  sceneRef.current?.setEntered(false);
                  requestAnimationFrame(() => scrollToElRef.current(target));
                }}
                className="inline-flex min-h-11 items-center rounded-full border border-[#9FB3D4]/35 bg-[#111C33]/95 px-5 text-xs font-medium text-[#F4F7FC] transition-colors hover:border-[#9FB3D4]/65 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF]"
              >
                {ui.releaseCta}
              </a>
            </div>
          </div>
        )}

        {/* Side Wall Caption (Action on Left Wall, Output on Right Wall) */}
        <div
          inert={!entered || !sideInfo || Boolean(inspect)}
          data-active={entered && Boolean(sideInfo) && !inspect}
          className={`pointer-events-none absolute left-10 max-w-[calc(100%-2rem)] opacity-0 transition-opacity duration-500 data-[active=true]:opacity-100 max-sm:left-4 ${
            activeStage === 4 && look !== 0 && !back ? "bottom-48 max-sm:bottom-64" : "bottom-32 max-sm:bottom-44"
          } ${atBook ? "w-[17rem] max-sm:hidden" : "w-[26rem]"}`}
        >
          <div className="rounded-2xl border border-[#9FB3D4]/24 bg-[#111C33]/95 px-5 py-4 shadow-[inset_0_1px_0_rgb(244_247_252/0.06)]">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#9FB3D4]">
              {look < 0 ? ui.roleAction : ui.roleOutput} · {beat?.kicker}
            </p>
            <p className="mt-1.5 text-base font-semibold text-[#F4F7FC]">{readingInfo?.title ?? sideInfo?.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-[#9FB3D4]">{readingInfo?.summary ?? sideInfo?.note}</p>
            {atBook && <p className="mt-2.5 font-mono text-[11px] text-[#C9DCF8]">{bookLabel(spread)}</p>}
          </div>
        </div>

        {/* Bottom HUD Navigation Controls */}
        <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex flex-col items-center gap-2.5 px-4">

          {atBook && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2" role="group" aria-label={ui.bookGroup}>
              <button ref={leaveRef} type="button" className={BTN} onClick={() => sceneRef.current?.read(null)}>
                ↩ {ui.leaveBook}
              </button>
              {spread === 0 ? (
                <button type="button" className={BTN_GO} onClick={() => sceneRef.current?.openBook()}>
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

          {entered && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2" role="group" aria-label={ui.nav}>
              <button
                type="button"
                className={BTN}
                aria-pressed={look === -1}
                disabled={look === -1}
                onClick={() => setLook(look === 1 ? 0 : -1)}
              >
                ◀ {look === 1 ? ui.front : ui.left}
              </button>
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
              <span className="min-w-[4.5rem] text-center font-mono text-[11px] tracking-[0.18em] text-[#F4F7FC]">
                {zoneKind === "station" ? `${String(station + 1).padStart(2, "0")} / 05` : zoneKind === "release" ? ui.releaseExit.replace(" →", "") : "00 / 05"}
              </span>
              <button
                type="button"
                className={`${BTN_GO} touch-none`}
                title={ui.holdHint}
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

          <p className="max-w-[calc(100%-2rem)] text-center font-mono text-[11px] uppercase leading-snug tracking-[0.14em] text-[#F4F7FC]/85">
            {!entered ? ui.enterHint : atBook ? ui.bookHint : ui.roomHint}
          </p>
        </div>

        <p aria-live="polite" className="sr-only">
          {status}
        </p>
      </div>
    </section>
  );
}
