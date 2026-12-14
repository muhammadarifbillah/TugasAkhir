"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { createFrameGate } from "@/lib/frame-gate";
import { COPY, langOf } from "./copy";

export interface DeliverableVaultItem {
  indexLabel: string;
  kind: string;
  title: string;
  file: string;
}

const COVER_HEX = [0x112250, 0x3b507d, 0x1c3163, 0x8f6d32, 0x67779b, 0x0a1533] as const;
const SWATCH_CLASS = [
  "bg-[#112250]",
  "bg-[#E0C58E]",
  "bg-[#3B507D]",
  "bg-[#1C3163]",
  "bg-[#67779B]",
  "bg-[#0A1533]",
] as const;

function makeCoverTexture(item: DeliverableVaultItem, tintHex: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = `#${tintHex.toString(16).padStart(6, "0")}`;
    ctx.fillRect(0, 0, 384, 512);

    // Diagonal satin ribbon sheen across cover
    const grad = ctx.createLinearGradient(0, 0, 384, 360);
    grad.addColorStop(0, "rgba(185, 195, 216, 0.14)");
    grad.addColorStop(0.48, "rgba(103, 119, 155, 0.07)");
    grad.addColorStop(1, "rgba(10, 21, 51, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(384, 188);
    ctx.lineTo(384, 292);
    ctx.lineTo(0, 152);
    ctx.closePath();
    ctx.fill();

    // Breguet Sapphire and platinum outer foil frame
    ctx.strokeStyle = "rgba(224, 197, 142, 0.52)";
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 336, 464);

    ctx.strokeStyle = "rgba(185, 195, 216, 0.26)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(34, 34, 316, 444);

    // Index & format badge
    ctx.fillStyle = "#E0C58E";
    ctx.font = "700 22px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(`${item.indexLabel} · ${item.kind}`, 48, 78);

    // Central FUSE geometric seal
    ctx.strokeStyle = "#F0DCAD";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(192, 214, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(192, 174);
    ctx.lineTo(228, 214);
    ctx.lineTo(192, 254);
    ctx.lineTo(156, 214);
    ctx.closePath();
    ctx.stroke();

    // Title
    ctx.fillStyle = "#F5F0EA";
    ctx.font = "700 28px system-ui, -apple-system, sans-serif";
    const words = item.title.split(" ");
    let line = "";
    let y = 338;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 280 && line) {
        ctx.fillText(line, 48, y);
        line = w;
        y += 34;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 48, y);

    // Lower plinth rule + filename
    ctx.fillStyle = "rgba(224, 197, 142, 0.45)";
    ctx.fillRect(48, 418, 288, 2);
    ctx.fillStyle = "#B9C3D8";
    ctx.font = "600 17px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(item.file, 48, 452, 288);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function disposeAll(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    mesh.geometry?.dispose?.();
    const m = mesh.material;
    const list = Array.isArray(m) ? m : m ? [m] : [];
    for (const mat of list) {
      const std = mat as THREE.MeshStandardMaterial;
      std.map?.dispose?.();
      mat.dispose?.();
    }
  });
}

/**
 * Interactive Three.js 3D hexagonal vault showcasing the six FUSE take-home
 * deliverables as sculpted 3D hardcover volumes orbiting a central Champagne Gold core.
 */
export function DeliverableCarousel3D({ lang, items }: { lang: string; items: DeliverableVaultItem[] }) {
  const copy = COPY[langOf(lang)];
  const [selected, setSelected] = useState(0);
  const selectedRef = useRef(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ x: number; startAngle: number } | null>(null);
  const targetAngleRef = useRef(0);
  const [armed, setArmed] = useState(false);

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

  const selectIndex = (idx: number) => {
    setSelected(idx);
    selectedRef.current = idx;
    const step = (Math.PI * 2) / Math.max(1, items.length);
    targetAngleRef.current = -idx * step;
  };

  useEffect(() => {
    if (!armed) return;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas || items.length === 0) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
    camera.position.set(0, 2.35, 6.65);
    camera.lookAt(0, 0.72, 0);

    scene.add(new THREE.AmbientLight(0xb9c3d8, 0.8));

    const spot = new THREE.SpotLight(0xfcf9f5, 38, 22, Math.PI / 4, 0.5, 1.2);
    spot.position.set(2.4, 6.8, 5.4);
    spot.target.position.set(0, 0.8, 1.4);
    scene.add(spot, spot.target);

    const goldPoint = new THREE.PointLight(0xe0c58e, 7.5, 14, 1.4);
    goldPoint.position.set(0, 1.6, 0);
    scene.add(goldPoint);

    const rim = new THREE.DirectionalLight(0x67779b, 1.65);
    rim.position.set(-4, 3, -4);
    scene.add(rim);

    const root = new THREE.Group();
    scene.add(root);

    // Hexagonal Heritage Navy pedestal
    const hexBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.48, 2.68, 0.24, 6),
      new THREE.MeshStandardMaterial({ color: 0x0a1533, roughness: 0.38, metalness: 0.62 }),
    );
    hexBase.position.y = -0.22;
    root.add(hexBase);

    const innerDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(2.18, 2.28, 0.1, 48),
      new THREE.MeshStandardMaterial({ color: 0x112250, roughness: 0.34, metalness: 0.5 }),
    );
    innerDeck.position.y = -0.06;
    root.add(innerDeck);

    const foilMat = new THREE.MeshStandardMaterial({
      color: 0xe0c58e,
      emissive: 0x7a5a22,
      emissiveIntensity: 0.28,
      roughness: 0.22,
      metalness: 0.88,
    });

    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.24, 0.026, 16, 96), foilMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.01;
    root.add(ring);

    // Central floating FUSE security crystal + brushed collar
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.34, 0.42, 32),
      new THREE.MeshStandardMaterial({ color: 0x1c3163, roughness: 0.35, metalness: 0.65 }),
    );
    pillar.position.y = 0.2;
    root.add(pillar);

    const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), foilMat);
    coreCrystal.position.y = 0.92;
    root.add(coreCrystal);

    const gyroRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.014, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0xf0dcad, roughness: 0.25, metalness: 0.85 }),
    );
    gyroRing.position.y = 0.92;
    root.add(gyroRing);

    // Carousel group holding the 6 sculpted 3D deliverable volumes
    const wheel = new THREE.Group();
    root.add(wheel);

    const pageMat = new THREE.MeshStandardMaterial({ color: 0xf5f0ea, roughness: 0.72, metalness: 0.05 });
    const volumes: THREE.Group[] = [];
    const radius = 1.82;
    const count = items.length;

    items.forEach((item, i) => {
      const angle = (i / count) * Math.PI * 2;
      const tint = COVER_HEX[i % COVER_HEX.length];
      const coverTex = makeCoverTexture(item, tint);
      const leatherMat = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.46, metalness: 0.28 });
      const frontMat = new THREE.MeshStandardMaterial({ map: coverTex, roughness: 0.42, metalness: 0.22 });

      const holder = new THREE.Group();
      holder.position.set(Math.sin(angle) * radius, 0.72, Math.cos(angle) * radius);
      holder.rotation.y = angle;

      const bookGroup = new THREE.Group();

      // Page block
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.14, 0.14), pageMat);
      pages.position.x = 0.02;
      bookGroup.add(pages);

      // Front & back covers
      const frontCover = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.18, 0.026), [
        leatherMat,
        leatherMat,
        leatherMat,
        leatherMat,
        frontMat,
        leatherMat,
      ]);
      frontCover.position.z = 0.082;
      bookGroup.add(frontCover);

      const backCover = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.18, 0.026), leatherMat);
      backCover.position.z = -0.082;
      bookGroup.add(backCover);

      // Rounded spine + champagne ribbon
      const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.096, 1.18, 20, 1, false, Math.PI, Math.PI), leatherMat);
      spine.position.x = -0.41;
      bookGroup.add(spine);

      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.016), foilMat);
      ribbon.position.set(0.22, -0.62, 0.06);
      bookGroup.add(ribbon);

      holder.add(bookGroup);
      wheel.add(holder);
      volumes.push(bookGroup);
    });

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
    const gate = createFrameGate(15);
    let currentAngle = targetAngleRef.current;

    const renderScene = (dt: number) => {
      clock += dt;
      const ease = 1 - Math.exp(-dt * 8.5);
      currentAngle += (targetAngleRef.current - currentAngle) * ease;
      wheel.rotation.y = currentAngle;

      coreCrystal.rotation.y = clock * 0.65;
      coreCrystal.position.y = 0.92 + Math.sin(clock * 1.8) * 0.05;
      gyroRing.rotation.x = Math.PI / 3 + clock * 0.45;
      gyroRing.rotation.y = clock * 0.35;

      volumes.forEach((v, i) => {
        const isSel = i === selectedRef.current;
        const targetY = isSel ? 0.2 : 0;
        const targetTilt = isSel ? -0.1 : -0.03;
        v.position.y += (targetY - v.position.y) * ease;
        v.rotation.x += (targetTilt - v.rotation.x) * ease;
      });

      renderer.render(scene, camera);
    };

    const tick = (now: number) => {
      if (dragRef.current === null && !gate(now)) {
        raf = inView ? requestAnimationFrame(tick) : 0;
        return;
      }
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      renderScene(dt);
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
    renderScene(0.016);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      disposeAll(root);
      renderer.dispose();
    };
  }, [items, armed]);

  return (
    <div className="mt-12 grid gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:items-center">
      <div data-deliverable-3d="" className="fuse-sovereign-shell">
        <div className="fuse-sovereign-inner p-3.5">
          <div className="flex items-center justify-between gap-3 px-2 pb-2.5 pt-0.5">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E0C58E]">
              {copy.page.vaultKicker}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#B9C3D8]">
              {items[selected]?.indexLabel} / {String(items.length).padStart(2, "0")} · {items[selected]?.file}
            </span>
          </div>

          <div
            ref={wrapRef}
            className="relative aspect-[16/11] w-full overflow-hidden rounded-[9px] border border-[#E0C58E]/28 bg-[radial-gradient(90%_82%_at_50%_45%,#1C3163_0%,#112250_48%,#0A1533_100%)]"
          >
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={`${copy.page.vaultKicker}: ${items[selected]?.title ?? ""}`}
              className="block size-full cursor-grab touch-none active:cursor-grabbing"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dragRef.current = { x: e.clientX, startAngle: targetAngleRef.current };
              }}
              onPointerMove={(e) => {
                const d = dragRef.current;
                if (!d) return;
                targetAngleRef.current = d.startAngle + (e.clientX - d.x) * 0.01;
              }}
              onPointerUp={() => {
                dragRef.current = null;
              }}
              onPointerCancel={() => {
                dragRef.current = null;
              }}
            />
            <p className="pointer-events-none absolute bottom-3 left-4 right-4 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-[#B9C3D8]/90">
              {copy.page.vaultHint}
            </p>
          </div>
        </div>
      </div>

      <ol className="grid gap-3.5 sm:grid-cols-2">
        {items.map((item, i) => {
          const isSelected = selected === i;
          return (
            <li key={item.file}>
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => selectIndex(i)}
                className={`h-full w-full rounded-[12px] border p-1 text-left transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#3B507D] dark:focus-visible:outline-[#E0C58E] ${
                  isSelected
                    ? "border-[#E0C58E] bg-[#112250] text-[#FCF9F5] shadow-[0_14px_28px_-14px_rgb(10_21_51/0.68)] dark:border-[#F0DCAD] dark:bg-[linear-gradient(135deg,#F0DCAD_0%,#E0C58E_50%,#7A5A22_100%)]"
                    : "border-[#3B507D]/36 bg-[#FCF9F5] text-[#112250] shadow-[var(--fuse-shadow-soft)] hover:-translate-y-0.5 hover:border-[#112250] dark:border-[#E0C58E]/45 dark:bg-[linear-gradient(160deg,#1C3163_0%,#112250_100%)] dark:text-[#F5F0EA] dark:hover:border-[#F0DCAD]"
                }`}
              >
                <div
                  className={`flex h-full w-full flex-col justify-between overflow-hidden rounded-[8px] border ${
                    isSelected
                      ? "border-[#E0C58E]/45 dark:border-[#0A1533]/70 dark:bg-[linear-gradient(148deg,#3B507D_0%,#1C3163_58%,#112250_100%)]"
                      : "border-[#7A5A22]/22 dark:border-[#E0C58E]/20"
                  }`}
                >
                  <div className="p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-[10px] font-semibold tracking-[0.2em] ${
                          isSelected ? "text-[#E0C58E] dark:text-[#F0DCAD]" : "text-[#7A5A22] dark:text-[#E0C58E]"
                        }`}
                      >
                        {item.indexLabel} · {item.kind}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`h-2 w-5 rounded-[3px] ring-1 ${
                          isSelected ? "ring-[#E0C58E]/75" : "ring-[#67779B]/40 dark:ring-[#E0C58E]/35"
                        } ${SWATCH_CLASS[i % SWATCH_CLASS.length]}`}
                      />
                    </div>
                    <p
                      className={`mt-2 text-[0.95rem] font-semibold leading-snug ${
                        isSelected ? "text-[#FCF9F5]" : "text-[#112250] dark:text-[#FCF9F5]"
                      }`}
                    >
                      {item.title}
                    </p>
                  </div>
                  <div
                    className={`w-full border-t px-3.5 py-2 ${
                      isSelected
                        ? "border-[#E0C58E]/28 bg-[#0A1533]/55 dark:border-[#E0C58E]/45 dark:bg-[#0A1533]"
                        : "border-[#3B507D]/18 bg-[#EAE2D7]/75 dark:border-[#E0C58E]/22 dark:bg-[#0A1533]/78"
                    }`}
                  >
                    <p
                      className={`font-mono text-[11px] ${
                        isSelected ? "text-[#F0DCAD]" : "text-[#3B507D] dark:text-[#B9C3D8]"
                      }`}
                    >
                      {item.file}
                    </p>
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
