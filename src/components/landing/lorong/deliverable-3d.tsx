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

const COVER_HEX = [0x111c33, 0x1a2947, 0x3d5478, 0x1D4ED8, 0x111c33, 0x091122] as const;
const SWATCH_CLASS = [
  "bg-[#111C33]",
  "bg-[#6AA8FF]",
  "bg-[#3D5478]",
  "bg-[#1D4ED8]",
  "bg-[#1A2947]",
  "bg-[#091122]",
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
    grad.addColorStop(0, "rgba(147, 192, 255, 0.14)");
    grad.addColorStop(0.48, "rgba(159, 179, 212, 0.08)");
    grad.addColorStop(1, "rgba(9, 17, 34, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(384, 188);
    ctx.lineTo(384, 292);
    ctx.lineTo(0, 152);
    ctx.closePath();
    ctx.fill();

    // Precision outer hairline frame
    ctx.strokeStyle = "rgba(106, 168, 255, 0.58)";
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 336, 464);

    ctx.strokeStyle = "rgba(159, 179, 212, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(34, 34, 316, 444);

    // Index & format badge
    ctx.fillStyle = "#6AA8FF";
    ctx.font = "700 22px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(`${item.indexLabel} / ${item.kind}`, 48, 78);

    // Central FUSE geometric seal
    ctx.strokeStyle = "#93C0FF";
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
    ctx.fillStyle = "#FCFCFA";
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
    ctx.fillStyle = "rgba(106, 168, 255, 0.45)";
    ctx.fillRect(48, 418, 288, 2);
    ctx.fillStyle = "#9FB3D4";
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

  const selectIndex = (idx: number, emitEvent = false) => {
    setSelected(idx);
    selectedRef.current = idx;
    const step = (Math.PI * 2) / Math.max(1, items.length);
    targetAngleRef.current = -idx * step;
    if (emitEvent) {
      window.dispatchEvent(new CustomEvent("fuse:select-deliverable", { detail: { index: idx } }));
    }
  };

  useEffect(() => {
    const onSelectVault = (e: Event) => {
      const idx = (e as CustomEvent<{ index?: number }>).detail?.index;
      if (typeof idx === "number" && idx >= 0 && idx < items.length) {
        setSelected(idx);
        selectedRef.current = idx;
        const step = (Math.PI * 2) / Math.max(1, items.length);
        targetAngleRef.current = -idx * step;
      }
    };
    window.addEventListener("fuse:select-vault", onSelectVault);
    return () => window.removeEventListener("fuse:select-vault", onSelectVault);
  }, [items.length]);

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

    scene.add(new THREE.AmbientLight(0x9fb3d4, 0.8));

    const spot = new THREE.SpotLight(0xfcfcfa, 38, 22, Math.PI / 4, 0.5, 1.2);
    spot.position.set(2.4, 6.8, 5.4);
    spot.target.position.set(0, 0.8, 1.4);
    scene.add(spot, spot.target);

    const cobaltPoint = new THREE.PointLight(0x6aa8ff, 7.5, 14, 1.4);
    cobaltPoint.position.set(0, 1.6, 0);
    scene.add(cobaltPoint);

    const rim = new THREE.DirectionalLight(0x5a76a3, 1.65);
    rim.position.set(-4, 3, -4);
    scene.add(rim);

    const root = new THREE.Group();
    scene.add(root);

    // Hexagonal Prussian-Obsidian pedestal
    const hexBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.48, 2.68, 0.24, 6),
      new THREE.MeshStandardMaterial({ color: 0x111c33, roughness: 0.38, metalness: 0.62 }),
    );
    hexBase.position.y = -0.22;
    root.add(hexBase);

    const innerDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(2.18, 2.28, 0.1, 48),
      new THREE.MeshStandardMaterial({ color: 0x1a2947, roughness: 0.34, metalness: 0.5 }),
    );
    innerDeck.position.y = -0.06;
    root.add(innerDeck);

    const brassTrimMat = new THREE.MeshStandardMaterial({
      color: 0x6aa8ff,
      emissive: 0x1D4ED8,
      emissiveIntensity: 0.2,
      roughness: 0.26,
      metalness: 0.86,
    });

    const foilMat = new THREE.MeshStandardMaterial({
      color: 0x6aa8ff,
      emissive: 0x1D4ED8,
      emissiveIntensity: 0.24,
      roughness: 0.24,
      metalness: 0.88,
    });

    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.24, 0.026, 16, 96), brassTrimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.01;
    root.add(ring);

    // Central floating FUSE security crystal + brushed collar
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.34, 0.42, 32),
      new THREE.MeshStandardMaterial({ color: 0x1a2947, roughness: 0.35, metalness: 0.65 }),
    );
    pillar.position.y = 0.2;
    root.add(pillar);

    const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), foilMat);
    coreCrystal.position.y = 0.92;
    root.add(coreCrystal);

    const gyroRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.014, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0x93c0ff, roughness: 0.25, metalness: 0.85 }),
    );
    gyroRing.position.y = 0.92;
    root.add(gyroRing);

    // Carousel group holding the 6 sculpted 3D deliverable volumes
    const wheel = new THREE.Group();
    root.add(wheel);

    const pageMat = new THREE.MeshStandardMaterial({ color: 0xf7f8fa, roughness: 0.72, metalness: 0.05 });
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
    <div className="relative overflow-hidden rounded-xl border lg:grid lg:grid-cols-12 lg:items-stretch lg:divide-x lg:divide-[#3D5478]/14 border-[#6AA8FF]/28 bg-[#091122] divide-[#9FB3D4]/14 shadow-[0_18px_44px_-24px_rgb(9_12_18/0.85)]">
      <div
        data-deliverable-3d=""
        className="flex flex-col bg-[#111C33] text-[#FCFCFA] lg:col-span-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#6AA8FF]/18 px-5 py-3.5">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6AA8FF]">
            {copy.page.vaultKicker}
          </span>
          <span className="font-mono text-[11px] tracking-[0.06em] text-[#9FB3D4]">
            {items[selected]?.indexLabel} / {String(items.length).padStart(2, "0")} | {items[selected]?.file}
          </span>
        </div>

        <div
          ref={wrapRef}
          className="relative min-h-[22rem] flex-1 w-full overflow-hidden bg-[radial-gradient(90%_82%_at_50%_45%,#182947_0%,#0F1C32_48%,#08111F_100%)]"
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
          <p className="pointer-events-none absolute bottom-3 left-4 right-4 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-[#9FB3D4]/90">
            {copy.page.vaultHint}
          </p>
        </div>
      </div>

      <ol className="flex flex-col divide-y border-t lg:col-span-5 lg:border-t-0 divide-[#9FB3D4]/14 border-[#9FB3D4]/14">
        {items.map((item, i) => {
          const isSelected = selected === i;
          return (
            <li key={item.file} className="flex flex-1">
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => selectIndex(i, true)}
                className={`flex min-h-11 w-full items-center justify-between gap-4 border-l-2 px-5 py-3.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#6AA8FF] ${
                  isSelected
                    ? "border-[#6AA8FF] bg-[#111C33] text-[#FCFCFA]"
                    : "border-[transparent] bg-[#091122] text-[#FCFCFA] hover:bg-[#111C33]/70"
                }`}
              >
                <div className="flex min-w-0 items-baseline gap-3">
                  <span
                    className={`shrink-0 font-mono text-xs font-bold tabular-nums ${
                      isSelected ? "text-[#6AA8FF]" : "text-[#9FB3D4]"
                    }`}
                  >
                    {item.indexLabel}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{item.title}</p>
                    <p
                      className={`mt-0.5 truncate font-mono text-[11px] ${
                        isSelected ? "text-[#6AA8FF]" : "text-[#9FB3D4]"
                      }`}
                    >
                      {item.file}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-4 rounded-full ring-1 ${
                      isSelected ? "ring-[#6AA8FF]/65" : "ring-[#9FB3D4]/30"
                    } ${SWATCH_CLASS[i % SWATCH_CLASS.length]}`}
                  />
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                      isSelected
                        ? "border-[#6AA8FF]/45 bg-[#1A2947] text-[#93C0FF]"
                        : "border-[#9FB3D4]/20 bg-[#111C33] text-[#9FB3D4]"
                    }`}
                  >
                    {item.kind}
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
