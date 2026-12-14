"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { createFrameGate } from "@/lib/frame-gate";
import { COPY, langOf } from "./copy";
import { analisisRight } from "./exhibits/analisis";
import { desainRight } from "./exhibits/desain";
import type { BuildExhibit, Exhibit } from "./exhibits/kit";
import { pengembanganRight } from "./exhibits/pengembangan";
import { pengujianLeft } from "./exhibits/pengujian";

const BUILDERS: BuildExhibit[] = [analisisRight, desainRight, pengembanganRight, pengujianLeft];

function disposeGroup(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    mesh.geometry?.dispose?.();
    const m = mesh.material;
    const list = Array.isArray(m) ? m : m ? [m] : [];
    for (const mat of list) {
      const std = mat as THREE.MeshStandardMaterial;
      if (std.map && !std.map.userData?.shared) std.map.dispose();
      if (std.bumpMap && !std.bumpMap.userData?.shared) std.bumpMap.dispose();
      if (std.emissiveMap && !std.emissiveMap.userData?.shared) std.emissiveMap.dispose();
      if (!mat.userData?.shared) mat.dispose?.();
    }
  });
}

/**
 * Interactive Three.js 3D turntable showcasing FUSE's four live stage machines
 * (Data & Stack, STRIDE Boundary, Anti-Injection Gate, Semgrep/Trivy Laser Scanner)
 * on a sculpted Midnight Champagne pedestal. Pauses offscreen via IntersectionObserver.
 */
export function SecurityScanner3D({ lang }: { lang: string }) {
  const copy = COPY[langOf(lang)];
  const [active, setActive] = useState(3);
  const activeRef = useRef(3);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const switchRef = useRef<(idx: number) => void>(() => {});
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const targetYawRef = useRef(-0.36);
  const targetPitchRef = useRef(0.08);
  const userSpunRef = useRef(false);
  // Below the fold: no renderer, no scene build, no shader compile until near.
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    activeRef.current = active;
    switchRef.current(active);
  }, [active]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || armed) return;
    if (typeof IntersectionObserver === "undefined") {
      const timer = setTimeout(() => setArmed(true), 0);
      return () => clearTimeout(timer);
    }
    // #main scrolls and clips this panel, so the pre-arm margin only works
    // when it is the observer root.
    const scroller = wrap.closest<HTMLElement>("#main");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setArmed(true);
        io.disconnect();
      },
      { root: scroller, rootMargin: "400px" },
    );
    io.observe(wrap);
    return () => io.disconnect();
  }, [armed]);

  useEffect(() => {
    if (!armed) return;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
    camera.position.set(0, 3.35, 8.1);
    camera.lookAt(0, 1.35, 0);

    const ambient = new THREE.AmbientLight(0xb9c3d8, 0.78);
    scene.add(ambient);

    const keyLight = new THREE.SpotLight(0xfcf9f5, 34, 24, Math.PI / 4, 0.55, 1.2);
    keyLight.position.set(3.8, 7.6, 5.8);
    keyLight.target.position.set(0, 1.2, 0);
    scene.add(keyLight, keyLight.target);

    const rimGold = new THREE.PointLight(0xe0c58e, 6.5, 16, 1.4);
    rimGold.position.set(-4.6, 3.2, -2.8);
    scene.add(rimGold);

    const fillSlate = new THREE.DirectionalLight(0x67779b, 1.65);
    fillSlate.position.set(4.5, 2.4, -4.0);
    scene.add(fillSlate);

    // Sculpted Heritage Navy turntable base
    const rig = new THREE.Group();
    scene.add(rig);

    const baseMat = new THREE.MeshStandardMaterial({ color: 0x0a1533, roughness: 0.42, metalness: 0.55 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x112250, roughness: 0.36, metalness: 0.48 });
    const foilMat = new THREE.MeshStandardMaterial({
      color: 0xe0c58e,
      emissive: 0x7a5a22,
      emissiveIntensity: 0.28,
      roughness: 0.24,
      metalness: 0.84,
    });
    const slateRingMat = new THREE.MeshStandardMaterial({ color: 0x3b507d, roughness: 0.45, metalness: 0.6 });

    const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.42, 0.22, 64), baseMat);
    baseDisc.position.y = -0.14;
    rig.add(baseDisc);

    const upperDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.96, 3.08, 0.08, 64), deckMat);
    upperDeck.position.y = -0.02;
    rig.add(upperDeck);

    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(3.12, 0.028, 16, 96), foilMat);
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.01;
    rig.add(goldRing);

    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(3.48, 0.014, 12, 96), slateRingMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = -0.12;
    rig.add(outerRing);

    const mount = new THREE.Group();
    mount.scale.setScalar(0.88);
    rig.add(mount);

    let currentExhibit: Exhibit | null = null;
    const mountStage = (idx: number) => {
      if (currentExhibit) {
        mount.remove(currentExhibit.group);
        disposeGroup(currentExhibit.group);
        currentExhibit = null;
      }
      const beat = copy.beats[idx] ?? copy.beats[0];
      const sideTitle = idx === 3 ? beat.left.title : beat.right.title;
      const built = BUILDERS[idx](copy.scene, sideTitle, { showMarkers: false });
      currentExhibit = built;
      mount.add(built.group);
      built.update(built.rest);
    };
    switchRef.current = mountStage;
    mountStage(activeRef.current);

    const resize = () => {
      const w = Math.max(1, wrap.clientWidth);
      const h = Math.max(1, wrap.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let inView = false;
    let raf = 0;
    let clock = 0;
    let last = performance.now();
    // The turntable costs ~35 ms a frame on integrated GPUs; rendering it while
    // the page is scrolling turns a 60 fps glide into 24 fps. Freeze it mid-scroll.
    let resumeAt = 0;
    const onScroll = () => {
      resumeAt = performance.now() + 150;
      last = performance.now();
    };
    const scroller = wrap.closest<HTMLElement>("#main") ?? document.getElementById("main");
    scroller?.addEventListener("scroll", onScroll, { passive: true });
    // A slow turntable at 15 fps looks the same as at 60, except while dragging.
    const gate = createFrameGate(15);
    let yaw = targetYawRef.current;
    let pitch = targetPitchRef.current;

    const renderOnce = () => {
      rig.rotation.y = yaw;
      rig.rotation.x = pitch;
      renderer.render(scene, camera);
    };

    const tick = (now: number) => {
      if (now < resumeAt || (dragRef.current === null && !gate(now))) {
        raf = inView ? requestAnimationFrame(tick) : 0;
        return;
      }
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      clock += dt;
      if (!dragRef.current && !userSpunRef.current) {
        targetYawRef.current = -0.36 + Math.sin(clock * 0.42) * 0.34;
      }
      currentExhibit?.update(clock % (currentExhibit.duration || 8));
      const ease = 1 - Math.exp(-dt * 9);
      yaw += (targetYawRef.current - yaw) * ease;
      pitch += (targetPitchRef.current - pitch) * ease;
      outerRing.rotation.z = clock * 0.12;
      renderOnce();
      if (inView) raf = requestAnimationFrame(tick);
      else raf = 0;
    };

    const io = new IntersectionObserver(
      (entries) => {
        inView = Boolean(entries.at(-1)?.isIntersecting);
        if (inView && !raf) {
          last = performance.now();
          raf = requestAnimationFrame(tick);
        }
      },
      { rootMargin: "120px" },
    );
    io.observe(wrap);
    renderOnce();

    return () => {
      cancelAnimationFrame(raf);
      scroller?.removeEventListener("scroll", onScroll);
      io.disconnect();
      ro.disconnect();
      switchRef.current = () => {};
      if (currentExhibit) disposeGroup(currentExhibit.group);
      disposeGroup(rig);
      renderer.dispose();
    };
  }, [copy, armed]);

  const beat = copy.beats[active] ?? copy.beats[3];
  const sideCopy = active === 3 ? beat.left : beat.right;

  return (
    <div data-scanner-3d="" className="fuse-sovereign-shell">
      <div className="fuse-sovereign-inner p-3.5">
        <div className="flex items-center justify-between gap-3 px-2 pb-2.5 pt-0.5">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E0C58E]">
            {copy.page.dioramaLabel}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#B9C3D8]">
            {beat.nist} · {beat.iso}
          </span>
        </div>

        <div
          ref={wrapRef}
          className="relative aspect-[16/11] w-full overflow-hidden rounded-[9px] border border-[#E0C58E]/28 bg-[radial-gradient(90%_80%_at_50%_42%,#1C3163_0%,#112250_46%,#0A1533_100%)]"
        >
          <canvas
            ref={canvasRef}
            aria-label={`${copy.page.dioramaLabel}: ${sideCopy.title}`}
            role="img"
            className="block size-full cursor-grab touch-none active:cursor-grabbing"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              userSpunRef.current = true;
              dragRef.current = {
                x: e.clientX,
                y: e.clientY,
                yaw: targetYawRef.current,
                pitch: targetPitchRef.current,
              };
            }}
            onPointerMove={(e) => {
              const d = dragRef.current;
              if (!d) return;
              targetYawRef.current = d.yaw + (e.clientX - d.x) * 0.011;
              targetPitchRef.current = Math.max(-0.18, Math.min(0.32, d.pitch + (e.clientY - d.y) * 0.006));
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
            onPointerCancel={() => {
              dragRef.current = null;
            }}
          />
          <p className="pointer-events-none absolute bottom-3 left-4 right-4 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-[#B9C3D8]/90">
            {copy.page.dioramaHint}
          </p>
        </div>

        <div className="mt-3 rounded-[9px] border border-[#E0C58E]/38 bg-[#112250] p-3.5">
          <div className="grid grid-cols-2 gap-2" role="group" aria-label={copy.ui.stages}>
            {[0, 1, 2, 3].map((idx) => {
              const b = copy.beats[idx];
              const selected = active === idx;
              return (
                <button
                  key={b.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    userSpunRef.current = false;
                    setActive(idx);
                  }}
                  className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E0C58E] ${
                    selected
                      ? "border-[#E0C58E] bg-[#E0C58E] font-semibold text-[#0A1533]"
                      : "border-[#67779B]/40 bg-[#1C3163]/80 text-[#F5F0EA] hover:border-[#E0C58E]/65 hover:bg-[#1C3163]"
                  }`}
                >
                  <span className={`font-mono text-[10px] font-bold ${selected ? "text-[#0A1533]" : "text-[#E0C58E]"}`}>
                    0{idx + 1}
                  </span>
                  <span className="truncate">{b.title}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-sm font-semibold text-[#FCF9F5]">{sideCopy.title}</p>
          <p className="mt-1 text-xs leading-relaxed text-[#B9C3D8]">{sideCopy.note}</p>
        </div>
      </div>
    </div>
  );
}
