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
    renderer.toneMappingExposure = 1.04;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
    camera.position.set(0, 3.35, 8.1);
    camera.lookAt(0, 1.35, 0);

    const ambient = new THREE.AmbientLight(0xf4f2ec, 0.42);
    scene.add(ambient);

    const keyLight = new THREE.SpotLight(0xf4f2ec, 36, 24, Math.PI / 4, 0.55, 1.2);
    keyLight.position.set(3.8, 7.6, 5.8);
    keyLight.target.position.set(0, 1.2, 0);
    scene.add(keyLight, keyLight.target);

    const rimGold = new THREE.PointLight(0xe4d7b9, 5.2, 16, 1.4);
    rimGold.position.set(-4.6, 3.2, -2.8);
    scene.add(rimGold);

    const fillSlate = new THREE.DirectionalLight(0xb2b5b8, 1.15);
    fillSlate.position.set(4.5, 2.4, -4.0);
    scene.add(fillSlate);

    // Sculpted Obsidian Carbon turntable base
    const rig = new THREE.Group();
    scene.add(rig);

    const baseMat = new THREE.MeshStandardMaterial({ color: 0x070709, roughness: 0.42, metalness: 0.55 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x16151a, roughness: 0.36, metalness: 0.48 });
    const foilMat = new THREE.MeshStandardMaterial({
      color: 0xd8a66c,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.28,
      metalness: 0.82,
    });
    const slateRingMat = new THREE.MeshStandardMaterial({ color: 0x36383b, roughness: 0.42, metalness: 0.6 });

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
    <div
      data-scanner-3d=""
      className="overflow-hidden rounded-xl border border-[#A3B0A8]/22 bg-[#16151A] text-[#F4F7F5]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#A3B0A8]/15 px-4 py-3">
        <span className="text-xs font-semibold text-[#F4F7F5]">
          {copy.page.dioramaLabel}
        </span>
        <span className="font-mono text-xs text-[#A3B0A8]">
          {beat.nist} / {beat.iso}
        </span>
      </div>

      <div
        ref={wrapRef}
        className="relative aspect-[16/11] w-full overflow-hidden bg-[radial-gradient(88%_78%_at_50%_44%,#242629_0%,#16151A_52%,#070709_100%)]"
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
        <p className="pointer-events-none absolute bottom-3 left-4 right-4 text-center text-xs text-[#A3B0A8]/90">
          {copy.page.dioramaHint}
        </p>
      </div>

      <div className="border-t border-[#A3B0A8]/15 bg-[#1F2326] p-3">
        <div
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          role="group"
          aria-label={copy.ui.stages}
        >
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
                className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#02D564] ${
                  selected
                    ? "border-[#02D564] bg-[#02D564] font-semibold text-[#040406]"
                    : "border-[#A3B0A8]/18 bg-[#16151A]/85 text-[#F4F7F5] hover:border-[#A3B0A8]/45 hover:bg-[#16151A]"
                }`}
              >
                <span className={`font-mono text-[11px] font-bold ${selected ? "text-[#040406]" : "text-[#A3B0A8]"}`}>
                  0{idx + 1}
                </span>
                <span className="truncate">{b.title}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 rounded-lg border border-[#A3B0A8]/18 bg-[#16151A]/92 px-4 py-3">
          <p className="text-sm font-semibold text-[#F4F7F5]">{sideCopy.title}</p>
          <p className="mt-1 text-xs leading-relaxed text-[#A3B0A8]">{sideCopy.note}</p>
        </div>
      </div>
    </div>
  );
}
