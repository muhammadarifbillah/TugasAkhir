import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COMPLIANCE_TEXT } from "@/lib/docs";
import { GATE_MAPPING, TEMPER as STAGE_TEMPER } from "@/lib/landing-facts";
import { SCORE_WEIGHTS } from "@/lib/scanner/score";
import { COPY, type Lang, langOf } from "./copy";
import { ARTIFACT_IDS, ARTIFACTS, DETAILS, detailOf, HOTSPOT_DETAILS, HOTSPOT_IDS, hotspotsForStation, artifactOf } from "./content";
import { keyAction } from "./controls";
import {
  BOOKS,
  CORRIDOR,
  corridorProgress,
  DELIVERABLE_FILES,
  LATERAL_MAX,
  LIGHT,
  MANUAL_CHAPTERS,
  REQUIREMENT_IDS,
  SAMPLE_FINDINGS,
  SAMPLE_PROJECT,
  SCAN_TOOLS,
  SCAN_WEIGHTS,
  SCORE_AFTER,
  SCORE_BEFORE,
  SPRINT_MULTIPLIER,
  STATION_Z,
  STRAFE_MAX,
  STRAFE_RAMP,
  STRAFE_SPEED,
  type Strafer,
  TAP_METRES,
  WALK_RAMP,
  WALK_SPEED_MPS,
  chase,
  exposureFor,
  lateral,
  relative,
  scoreOf,
  strafe,
  walkZ,
  zoneAtZ,
} from "./facts";
import { PRINT_INK, TEMPER, TEMPER_C } from "./palette";
import { EXHIBITS } from "./exhibits";
import { batchStaticExhibit } from "./batch";
import { proofOf } from "./proof";
import { drawFilm } from "./reel/film";
import { buildRoom, LECTERNS, buildLecterns } from "./room";
import { createSentinelDrone } from "./sentinel";
import { createFloorCausticMaterial, createLivingDustMaterial } from "./shaders";
import * as THREE from "three";

const source = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
const LANGS: Lang[] = ["id", "en"];

describe("Lorong Bukti: matches the product", () => {
  it("lights the corridor with the five real temper values", () => {
    expect([...TEMPER_C]).toEqual(STAGE_TEMPER.map((t) => t.celsius));
    expect(TEMPER).toHaveLength(STAGE_TEMPER.length);
  });

  it.each(LANGS)("gives every gate the live crosswalk (%s)", (lang) => {
    const { beats } = COPY[lang];
    expect(beats).toHaveLength(5);
    beats.forEach((beat, i) => {
      expect(beat.nist).toBe(GATE_MAPPING[i].nist);
      expect(beat.iso).toBe(GATE_MAPPING[i].iso.join(" · "));
    });
  });

  it("scans with the runner's four tools", () => {
    const union = source("src/lib/scanner/run.ts").match(/export type ScannerTool = ([^;]+);/)?.[1] ?? "";
    expect(union.match(/"([^"]+)"/g)?.map((s) => s.slice(1, -1))).toEqual([...SCAN_TOOLS]);
  });

  it("scores with the real weights and lands on 91 after fixes", () => {
    expect(SCAN_WEIGHTS).toEqual(SCORE_WEIGHTS);
    expect(SCORE_BEFORE).toBe(scoreOf(SAMPLE_FINDINGS));
    expect(SCORE_BEFORE).toBeLessThan(SCORE_AFTER);
    expect(SCORE_AFTER).toBe(91);
  });

  it("opens the Manual Book on the chapters buildManualBook writes", () => {
    const docs = source("src/lib/docs.ts");
    MANUAL_CHAPTERS.forEach((chapter, i) => expect(docs).toContain(`## ${i + 1}. ${chapter.title}`));
  });

  it("hands over only files the export route really serves", () => {
    const route = source("src/app/api/export/doc/route.ts");
    for (const file of ["MANUAL-BOOK.pdf", "ISO-27001-COMPLIANCE.pdf", "TRACEABILITY-MATRIX.md"]) {
      expect(DELIVERABLE_FILES.some((d) => d.file === file)).toBe(true);
      expect(route).toContain(file);
    }
    for (const lang of LANGS) expect(COPY[lang].scene.deliverables).toHaveLength(DELIVERABLE_FILES.length);
  });

  it("promises no number of recommendations in Stage 1, and keeps the columns of its gate list", () => {
    for (const file of ["content.ts", "proof.ts", "exhibits/analisis.ts"]) {
      expect(source(`src/components/landing/lorong/${file}`), file).not.toMatch(/(?:minim(?:al|um)|at least) 3|(?:>=|≥) ?3|3\+/i);
    }
    for (const lang of ["id", "en"] as const) {
      const ends = proofOf(lang, "s1-substep-tower")!.lines.map(({ text }) => text.lastIndexOf(". "));
      expect(new Set(ends).size, lang).toBe(1);
    }
  });

  it("keeps both languages the same shape", () => {
    const { id, en } = COPY;
    expect(en.beats.map((b) => b.id)).toEqual(id.beats.map((b) => b.id));
    expect(en.limits).toHaveLength(id.limits.length);
    expect(en.scene.requirements).toHaveLength(4);
    expect(en.scene.structure.layers).toHaveLength(3);
    expect(en.scene.structure.parts.map((p) => p.length)).toEqual(id.scene.structure.parts.map((p) => p.length));
    expect(Object.keys(en.ui).sort()).toEqual(Object.keys(id.ui).sort());
    expect(langOf("en")).toBe("en");
    expect(langOf("fr")).toBe("id");
  });
});

describe("Lorong Bukti: zero video & zero coffee examples", () => {
  it("removes all video elements, VideoTextures, and center screen assets", () => {
    const vidDir = join(process.cwd(), "public/videos/lorong");
    const webms = existsSync(vidDir) ? readdirSync(vidDir).filter((f) => f.endsWith(".webm")) : [];
    expect(webms).toEqual([]);

    for (const file of [
      "src/components/landing/lorong/facts.ts",
      "src/components/landing/lorong/room.ts",
      "src/components/landing/lorong/scene.ts",
      "src/components/landing/lorong/lorong-suite.tsx",
    ]) {
      const code = source(file);
      expect(code, file).not.toContain("VideoTexture");
      expect(code, file).not.toContain(".webm");
      expect(code, file).not.toContain("VIDEO_SIDE");
    }
  });

  it("purges coffee-shop sample strings and keeps copy free of em dashes", () => {
    expect(SAMPLE_PROJECT.slug).not.toMatch(/kopi|coffee/i);
    for (const file of [
      "src/components/landing/lorong/facts.ts",
      "src/components/landing/lorong/copy.ts",
      "src/components/landing/lorong/content.ts",
      "src/components/landing/lorong/exhibits/analisis.ts",
      "src/components/landing/lorong/exhibits/desain.ts",
      "src/components/landing/lorong/exhibits/pengembangan.ts",
      "src/components/landing/lorong/exhibits/pengujian.ts",
      "src/components/landing/lorong/lorong-suite.tsx",
    ]) {
      const text = source(file);
      expect(text, file).not.toMatch(/toko kopi|kopi senja|kopi susu|americano|croissant|kopisenja|iced latte|\u2615/i);
    }
    expect(source("src/components/landing/lorong/copy.ts")).not.toContain("\u2014");
    expect(source("src/components/landing/lorong/content.ts")).not.toContain("\u2014");
    expect(source("src/components/landing/lorong/facts.ts")).not.toContain("\u2014");
  });
});

describe("Lorong Bukti: six books", () => {
  it("gives every deliverable its own book, in hand-over order", () => {
    expect(BOOKS.map((b) => b.id)).toEqual([...ARTIFACT_IDS]);
    BOOKS.forEach((b, i) => {
      expect(b.file).toBe(DELIVERABLE_FILES[i].file);
      expect(b.chapters).toHaveLength(5);
      for (const ch of b.chapters) expect(ch.lines.length).toBeGreaterThanOrEqual(3);
      for (const ch of b.chapters) expect(ch.lines.length).toBeLessThanOrEqual(5);
      expect(b.notes.length).toBeGreaterThan(0);
    });
    expect(BOOKS[0].chapters).toBe(MANUAL_CHAPTERS);
  });

  it("gives every book its own leather colour", () => {
    expect(new Set(BOOKS.map((b) => b.tint)).size).toBe(BOOKS.length);
  });

  it("the ISO and matrix books use only the status words the exported documents print", () => {
    const docs = source("src/lib/docs.ts");
    const iso = BOOKS[1].chapters.flatMap((c) => c.lines);
    const statuses = iso.filter((l) => /^[A-Z]{2}\.\d\.\d · /.test(l)).map((l) => l.split(" · ")[1]);
    expect(statuses.length).toBeGreaterThan(0);
    for (const s of statuses) expect(docs).toContain(`"${s}"`);
    const words = [...iso, ...BOOKS[2].chapters.flatMap((c) => c.lines)].join(" ");
    expect(words).not.toMatch(/implemented|compliant|certified/i);
  });

  it("titles the ISO and matrix books after sections docs.ts really writes", () => {
    const docs = source("src/lib/docs.ts");
    const iso = BOOKS[1].chapters.map((c) => c.title);
    const matrix = BOOKS[2].chapters.map((c) => c.title);
    for (const t of ["Executive Summary", "Crosswalk Matrix", "Stage-Check Evidence", "Gap Analysis", "Disclaimer"]) {
      expect(iso).toContain(t);
      expect(COMPLIANCE_TEXT.contents).toContain(t);
    }
    // The Executive Summary holds the headline counts; the scan has its own section.
    expect(BOOKS[1].chapters[0].lines.join(" ")).not.toMatch(/scan/i);
    for (const t of ["Summary", "Matrix", "Gaps & Issues"]) {
      expect(matrix).toContain(t);
      expect(docs).toContain(`## ${t}`);
    }
  });
});

describe("Lorong Bukti: unrestricted end-to-end free walking & portal loop", () => {
  const runZ = (s: { z: number; vz: number }, dir: -1 | 0 | 1, seconds: number, dt = 1 / 60, sprint = false) => {
    let cur = { ...s, wrapped: 0 as -1 | 0 | 1 };
    for (let t = 0; t < seconds - 1e-9; t += dt) cur = walkZ(cur, dir, dt, sprint);
    return cur;
  };

  it("walks smoothly along the full corridor and stops where released with no snap", () => {
    const s = runZ({ z: 0, vz: 0 }, 1, WALK_RAMP + 1);
    expect(s.vz).toBeCloseTo(WALK_SPEED_MPS, 4);
    expect(s.z).toBeLessThan(-WALK_SPEED_MPS);
    const stopped = runZ(s, 0, WALK_RAMP + 0.05);
    expect(stopped.vz).toBe(0);
    expect(runZ(stopped, 0, 1).z).toBe(stopped.z);
  });

  it("supports faster sprint multiplier and wraps seamlessly across both portal ends", () => {
    const fast = runZ({ z: 0, vz: 0 }, 1, WALK_RAMP + 0.5, 1 / 60, true);
    expect(fast.vz).toBeCloseTo(WALK_SPEED_MPS * SPRINT_MULTIPLIER, 4);

    const forwardWrap = walkZ({ z: CORRIDOR.walkBack + 0.02, vz: WALK_SPEED_MPS }, 1, 0.05);
    expect(forwardWrap.wrapped).toBe(1);
    expect(forwardWrap.z).toBe(CORRIDOR.wrapFrontIn);

    const backWrap = walkZ({ z: CORRIDOR.walkFront - 0.02, vz: -WALK_SPEED_MPS }, -1, 0.05);
    expect(backWrap.wrapped).toBe(-1);
    expect(backWrap.z).toBe(CORRIDOR.wrapBackIn);
  });

  it("maps Z positions cleanly to vestibule, 5 stations, and release portal", () => {
    expect(zoneAtZ(22)).toEqual({ kind: "vestibule", station: -1 });
    STATION_Z.forEach((z, idx) => expect(zoneAtZ(z)).toEqual({ kind: "station", station: idx }));
    expect(zoneAtZ(-92)).toEqual({ kind: "release", station: 4 });
    expect(corridorProgress(CORRIDOR.walkFront)).toBe(0);
    expect(corridorProgress(CORRIDOR.walkBack)).toBe(1);
  });

  it("decouples in-corridor walking from 600svh page scroll traps", () => {
    const suite = source("src/components/landing/lorong/lorong-suite.tsx");
    expect(suite).not.toContain('"600svh"');
    expect(suite).toContain('"100svh"');
    expect(suite).toContain("lockMainScroll(false)");
    expect(suite).toContain('main.style.overflowY = ""');
    expect(suite).toContain("walkZ(");
    expect(suite).toContain("data-lorong-exit");
  });
});

describe("Lorong Bukti: grand architectural gallery room", () => {
  it("expands corridor proportions and clears HVAC, crates, and rope stanchions", async () => {
    const { BANNER, HALF_W, ROOM_H } = await import("./room");
    expect(HALF_W).toBeGreaterThanOrEqual(8);
    expect(ROOM_H).toBeGreaterThanOrEqual(7.2);
    expect(BANNER.y - BANNER.h / 2).toBeGreaterThanOrEqual(3.6);
    expect(BANNER.y + BANNER.h / 2).toBeLessThan(ROOM_H);

    const room = source("src/components/landing/lorong/room.ts");
    expect(room).not.toContain("crateSide");
    expect(room).not.toContain("export const FILM");
    expect(room).toContain("YANG ANDA LAKUKAN");
    expect(room).toContain("YANG ANDA DAPATKAN");
    expect(room).toContain("buildPortalWall");
  });
});

describe("Lorong Bukti: keyboard & lateral movement", () => {
  const closed = { bookOpen: false, look: 0 as const };

  it("steps with W/S and arrows and looks with Q/E and Esc", () => {
    expect(keyAction("ArrowDown", closed)).toEqual({ type: "step", dir: 1 });
    expect(keyAction("PageUp", closed)).toEqual({ type: "step", dir: -1 });
    expect(keyAction("w", closed)).toEqual({ type: "step", dir: 1 });
    expect(keyAction("S", closed)).toEqual({ type: "step", dir: -1 });
    expect(keyAction("ArrowLeft", closed)).toEqual({ type: "strafe", dir: -1 });
    expect(keyAction("D", closed)).toEqual({ type: "strafe", dir: 1 });
    expect(keyAction("q", closed)).toEqual({ type: "look", look: -1 });
    expect(keyAction("e", closed)).toEqual({ type: "look", look: 1 });
    expect(keyAction("Escape", { bookOpen: false, look: 1 })).toEqual({ type: "look", look: 0 });
    expect(keyAction("Escape", closed)).toBeNull();
  });

  it("lets Esc leave a close-up before turning the head and handles book controls", () => {
    const closeUp = { bookOpen: false, look: 1 as const, inspecting: true };
    expect(keyAction("Escape", closeUp)).toEqual({ type: "closeInspect" });
    expect(keyAction("ArrowLeft", closeUp)).toBeNull();

    const reading = { bookOpen: false, look: -1 as const, reading: true };
    expect(keyAction("ArrowRight", reading)).toEqual({ type: "page", dir: 1 });
    expect(keyAction("Escape", reading)).toEqual({ type: "leaveBook" });
    expect(keyAction("Escape", { ...reading, bookOpen: true })).toEqual({ type: "closeBook" });
  });

  it("slides wider across the gallery walkway without touching exhibit alcoves", () => {
    let s: Strafer = { x: 0, vx: 0 };
    for (let t = 0; t < STRAFE_RAMP + 0.05; t += 1 / 60) s = strafe(s, 1, 1 / 60);
    expect(s.vx).toBeCloseTo(STRAFE_SPEED, 4);
    for (let t = 0; t < 2; t += 1 / 60) s = strafe(s, 1, 1 / 60);
    expect(s).toEqual({ x: STRAFE_MAX, vx: 0 });
    expect(LATERAL_MAX).toBeGreaterThanOrEqual(3.5);
    expect(STRAFE_MAX).toBe(LATERAL_MAX);
    expect(lateral(9)).toBe(LATERAL_MAX);
    expect(lateral(-9)).toBe(-LATERAL_MAX);
    expect(TAP_METRES).toBeGreaterThan(2);
    expect(relative(1, 0, Math.PI / 2).across).toBeCloseTo(1, 6);
    expect(chase(1, 5)).toBeCloseTo(chase(1, 1 / 30), 10);
  });
});

describe("Lorong Bukti: lighting & HUD readability", () => {
  it("keeps focused exhibit lighting balanced and exposure dimmed on close-ups", () => {
    expect(LIGHT.spotAngle).toBeLessThan(0.5);
    expect(LIGHT.spotPenumbra).toBeGreaterThan(0.7);
    expect(LIGHT.spotMax).toBeGreaterThan(88);
    expect(LIGHT.fillMax).toBeLessThan(30);
    expect(LIGHT.hemi).toBeLessThan(0.6);
    expect(LIGHT.env).toBeLessThan(0.45);
    expect(LIGHT.trofferGlow).toBeLessThan(0.16);
    expect(exposureFor(true)).toBeLessThan(exposureFor(false));

    const lum = (hexStr: string) => {
      const n = Number.parseInt(hexStr.slice(1), 16);
      const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
    };
    expect(lum(PRINT_INK)).toBeLessThanOrEqual(0.78);
  });

  it("uses solid Starlight Navy surfaces on HUD overlays instead of backdrop-blur", () => {
    for (const file of ["src/components/landing/lorong/lorong-suite.tsx", "src/components/landing/lorong/minimap.tsx"]) {
      const uiSource = source(file);
      expect(uiSource, file).not.toContain("backdrop-blur");
      expect(uiSource, file).not.toContain("backdrop-filter");
      // Starlight Cobalt (#091122 canvas, #111C33 card) replaced the old graphite HUD tones.
      const opacities = [...uiSource.matchAll(/bg-\[#(?:091122|111C33)\]\/(\d+)/gi)].map((m) => Number(m[1]));
      if (file.endsWith("lorong-suite.tsx")) expect(opacities.length).toBeGreaterThan(5);
      for (const o of opacities) expect(o, file).toBeGreaterThanOrEqual(85);
    }
  });
});

describe("Lorong Bukti: 38 game-style interactive hotspots & Action/Output split", () => {
  it.each(LANGS)("defines all 38 clickable objects with Action on Left and Output on Right (%s)", (lang) => {
    const allIds = [...HOTSPOT_IDS, ...ARTIFACT_IDS];
    expect(allIds).toHaveLength(38);
    expect(HOTSPOT_DETAILS[lang]).toHaveLength(38);

    for (const id of allIds) {
      const item = detailOf(lang, id);
      expect(item, `${lang}:${id}`).not.toBeNull();
      expect(item!.title.length).toBeGreaterThan(4);
      expect(item!.summary.length).toBeGreaterThan(25);
      expect(item!.bullets).toHaveLength(3);
      for (const b of item!.bullets) expect(b.length).toBeGreaterThan(15);
      expect(item!.nist).toMatch(/^(PO|PW|PS|RV)\./);
      expect(item!.iso).toMatch(/A\.\d+\.\d+/);
      expect(item!.role).toBe(item!.side < 0 ? "action" : "output");
      expect(artifactOf(lang, id)).not.toBeNull();
    }

    for (let st = 0; st < 5; st += 1) {
      const row = hotspotsForStation(lang, st);
      expect(row.filter((r) => r.role === "action"), `station ${st} action`).toHaveLength(st < 4 ? 4 : 3);
      expect(row.filter((r) => r.role === "output"), `station ${st} output`).toHaveLength(st < 4 ? 4 : 3);
    }

    expect(ARTIFACTS[lang]).toHaveLength(6);
    expect(DETAILS[lang]).toHaveLength(5);
  });

  it("keeps every exhibit file free of mojibake and matches duration to loop", () => {
    const walkFiles = (dir: string): string[] =>
      readdirSync(join(process.cwd(), dir), { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? walkFiles(`${dir}/${entry.name}`) : /\.(ts|tsx)$/.test(entry.name) ? [`${dir}/${entry.name}`] : [],
      );
    for (const file of walkFiles("src/components/landing/lorong")) {
      if (file.endsWith(".test.ts")) continue;
      expect(source(file), file).not.toMatch(/[ÃÂâÏ]/);
    }

    const dir = "src/components/landing/lorong/exhibits";
    for (const file of readdirSync(join(process.cwd(), dir)).filter((f) => f.endsWith(".ts") && f !== "kit.ts" && f !== "index.ts")) {
      const text = source(`${dir}/${file}`);
      const durations = [...text.matchAll(/duration: ([\d.]+)/g)].map((m) => Number(m[1]));
      const loops = [...text.matchAll(/loop\(time, ([\d.]+)\)/g)].map((m) => Number(m[1]));
      expect(durations.length, file).toBe(loops.length);
      expect(durations.sort(), file).toEqual(loops.sort());
    }
  });
});

function withCanvasStub<T>(run: (drawnText: string[], ctx: CanvasRenderingContext2D) => T): T {
  const drawnText: string[] = [];
  const prev = (globalThis as { document?: unknown }).document;
  const grad = () => ({ addColorStop() {} });
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    clearRect() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    bezierCurveTo() {},
    quadraticCurveTo() {},
    arc() {},
    ellipse() {},
    roundRect() {},
    stroke() {},
    fill() {},
    save() {},
    restore() {},
    setTransform() {},
    translate() {},
    scale() {},
    rotate() {},
    clip() {},
    rect() {},
    setLineDash() {},
    createLinearGradient: grad,
    createRadialGradient: grad,
    measureText: (s: string) => ({ width: s.length * 8 }),
    fillText(s: string) {
      drawnText.push(String(s));
    },
  };
  (globalThis as { document?: unknown }).document = {
    createElement: () => ({ width: 256, height: 256, getContext: () => ctx }),
  };
  try {
    return run(drawnText, ctx as unknown as CanvasRenderingContext2D);
  } finally {
    if (prev === undefined) delete (globalThis as { document?: unknown }).document;
    else (globalThis as { document?: unknown }).document = prev;
  }
}

describe("Lorong Bukti: 3D exhibits, floating markers, and structural guards", () => {
  it("builds floating game markers for stages 1-4 when showMarkers=true and omits them when showMarkers=false", () => {
    withCanvasStub(() => {
      const seenHotspotIds: string[] = [];
      for (let st = 0; st < 4; st += 1) {
        const [bL, bR] = EXHIBITS[st];
        const titles = [COPY.id.beats[st].left.title, COPY.id.beats[st].right.title] as const;
        for (const [idx, build] of [bL!, bR!].entries()) {
          const withIcons = build(COPY.id.scene, titles[idx], { showMarkers: true });
          expect(withIcons.hotspots?.length).toBeGreaterThanOrEqual(2);
          expect(withIcons.markers.length).toBe(withIcons.hotspots?.length);
          withIcons.markers.forEach((m) => {
            expect(m.hitMesh.userData.markerId).toBe(m.id);
            seenHotspotIds.push(m.id);
          });

          const noIcons = build(COPY.id.scene, titles[idx], { showMarkers: false });
          expect(noIcons.markers).toHaveLength(0);
        }
      }
      expect(seenHotspotIds).toEqual([...HOTSPOT_IDS]);
    });
  });

  it("grounds Stage 01-04 geometry cleanly without overlapping badges or colliding frames", () => {
    withCanvasStub((drawn, ctx) => {
      // Stage 01 Right: NIST/ISO non-overlap + piiLock + stackConsole
      const s1Right = EXHIBITS[0][1]!(COPY.id.scene, COPY.id.beats[0].right.title, { showMarkers: true });
      s1Right.update(0);
      s1Right.update(s1Right.rest);
      s1Right.group.updateMatrixWorld(true);
      let nistMesh: THREE.Object3D | null = null;
      let isoMesh: THREE.Object3D | null = null;
      let piiLock: THREE.Object3D | null = null;
      let hasStackConsole = false;
      s1Right.group.traverse((o) => {
        if (!nistMesh && o.userData.badge === "nist") nistMesh = o;
        if (!isoMesh && o.userData.badge === "iso") isoMesh = o;
        if (o.userData.piiLock) piiLock = o;
        if (o.userData.stackConsole) hasStackConsole = true;
      });
      expect(nistMesh).not.toBeNull();
      expect(isoMesh).not.toBeNull();
      expect(new THREE.Box3().setFromObject(nistMesh!).max.x).toBeLessThan(new THREE.Box3().setFromObject(isoMesh!).min.x);
      expect(piiLock).not.toBeNull();
      expect(hasStackConsole).toBe(true);

      // Stage 02 Left & Right
      drawn.length = 0;
      const s2Left = EXHIBITS[1][0]!(COPY.id.scene, COPY.id.beats[1].left.title, { showMarkers: true });
      s2Left.update(0);
      s2Left.update(s2Left.rest);
      expect(drawn).toContain("STYLE");
      let hasMonitorStand = false;
      let hasDiagramTable = false;
      s2Left.group.traverse((o) => {
        if (o.userData.monitorStand) hasMonitorStand = true;
        if (o.userData.diagramTable) hasDiagramTable = true;
      });
      expect(hasMonitorStand).toBe(true);
      expect(hasDiagramTable).toBe(true);

      drawn.length = 0;
      const s2Right = EXHIBITS[1][1]!(COPY.id.scene, COPY.id.beats[1].right.title, { showMarkers: true });
      s2Right.update(0);
      s2Right.update(s2Right.rest);
      expect(drawn).toContain("STRIDE");

      // Stage 03 Left & Right
      const s3Left = EXHIBITS[2][0]!(COPY.id.scene, COPY.id.beats[2].left.title, { showMarkers: true });
      s3Left.update(11.5);
      let hasCodeSurface = false;
      let hasAppBracket = false;
      s3Left.group.traverse((o) => {
        if (o.userData.codeSurface) hasCodeSurface = true;
        if (o.userData.appBracket) hasAppBracket = true;
      });
      expect(hasCodeSurface).toBe(true);
      expect(hasAppBracket).toBe(true);

      const s3Right = EXHIBITS[2][1]!(COPY.id.scene, COPY.id.beats[2].right.title, { showMarkers: true });
      s3Right.update(s3Right.rest);
      let hasSealClamp = false;
      let hasParamGate = false;
      let hasShardTray = false;
      s3Right.group.traverse((o) => {
        if (o.userData.sealClamp) hasSealClamp = true;
        if (o.userData.paramGate) hasParamGate = true;
        if (o.userData.shardTray) hasShardTray = true;
      });
      expect(hasSealClamp).toBe(true);
      expect(hasParamGate).toBe(true);
      expect(hasShardTray).toBe(true);

      // Stage 04 Left: dockPad clears every city block and sweeping laser carriage
      const s4Left = EXHIBITS[3][0]!(COPY.id.scene, COPY.id.beats[3].left.title, { showMarkers: true });
      s4Left.update(6.99);
      s4Left.group.updateMatrixWorld(true);
      let dockPadObj: THREE.Object3D | null = null;
      let laserObj: THREE.Object3D | null = null;
      const cityBlocks: THREE.Object3D[] = [];
      s4Left.group.traverse((o) => {
        if (o.userData.dockPad) dockPadObj = o;
        if (o.userData.laserCarriage) laserObj = o;
        if (o.userData.cityBlock) cityBlocks.push(o);
      });
      expect(dockPadObj).not.toBeNull();
      expect(laserObj).not.toBeNull();
      expect(cityBlocks).toHaveLength(28);
      for (const blk of cityBlocks) {
        expect(Math.hypot(blk.position.x - dockPadObj!.position.x, blk.position.z - dockPadObj!.position.z)).toBeGreaterThan(0.65);
      }
      expect(laserObj!.position.x).toBeLessThan(dockPadObj!.position.x - 0.38);

      // Stage 04 Right: formulaStand touches plinth & chute posts clear bezel
      const s4Right = EXHIBITS[3][1]!(COPY.id.scene, COPY.id.beats[3].right.title, { showMarkers: true });
      s4Right.update(s4Right.rest);
      s4Right.group.updateMatrixWorld(true);
      let formulaObj: THREE.Object3D | null = null;
      let bezelObj: THREE.Object3D | null = null;
      let leftChutePost: THREE.Object3D | null = null;
      s4Right.group.traverse((o) => {
        if (o.userData.formulaStand) formulaObj = o;
        if (o.userData.dialBezel) bezelObj = o;
        if (o.userData.chuteLeftPost) leftChutePost = o;
      });
      expect(new THREE.Box3().setFromObject(formulaObj!).min.y).toBeLessThanOrEqual(0.26);
      expect(new THREE.Box3().setFromObject(leftChutePost!).min.x).toBeGreaterThan(
        new THREE.Box3().setFromObject(bezelObj!).max.x + 0.06,
      );

      // Option B Annex Machines: grounded & clear of neighbor components across Stages 01-04
      const s1Left = EXHIBITS[0][0]!(COPY.id.scene, COPY.id.beats[0].left.title, { showMarkers: true });
      s1Left.update(s1Left.rest);
      s1Left.group.updateMatrixWorld(true);
      let prismObj: THREE.Object3D | null = null;
      let briefObj: THREE.Object3D | null = null;
      s1Left.group.traverse((o) => {
        if (o.userData.compliancePrism) prismObj = o;
        if (o.userData.briefConsole) briefObj = o;
      });
      expect(prismObj).not.toBeNull();
      expect(briefObj).not.toBeNull();
      const prismBox = new THREE.Box3().setFromObject(prismObj!);
      const briefBox = new THREE.Box3().setFromObject(briefObj!);
      expect(prismBox.min.y).toBeLessThanOrEqual(0.05);
      expect(prismBox.max.x).toBeLessThan(briefBox.min.x - 0.1);

      let authRelayObj: THREE.Object3D | null = null;
      s2Right.group.updateMatrixWorld(true);
      s2Right.group.traverse((o) => {
        if (o.userData.authRelay) authRelayObj = o;
      });
      expect(authRelayObj).not.toBeNull();
      expect(new THREE.Box3().setFromObject(authRelayObj!).min.y).toBeLessThanOrEqual(0.05);

      let secretsVaultObj: THREE.Object3D | null = null;
      s3Left.group.updateMatrixWorld(true);
      s3Left.group.traverse((o) => {
        if (o.userData.secretsVault) secretsVaultObj = o;
      });
      expect(secretsVaultObj).not.toBeNull();
      expect(new THREE.Box3().setFromObject(secretsVaultObj!).min.y).toBeLessThanOrEqual(0.05);

      let patchForgeObj: THREE.Object3D | null = null;
      s4Right.group.traverse((o) => {
        if (o.userData.patchForge) patchForgeObj = o;
      });
      expect(patchForgeObj).not.toBeNull();
      const forgeBox = new THREE.Box3().setFromObject(patchForgeObj!);
      const dialBox = new THREE.Box3().setFromObject(bezelObj!);
      expect(forgeBox.min.y).toBeLessThanOrEqual(0.05);
      expect(forgeBox.max.x).toBeLessThan(dialBox.min.x - 0.3);

      // Symmetric Stage 01-04 Annex Machines: grounded & clear of neighbor components
      let specLedgerObj: THREE.Object3D | null = null;
      let reqRackObj: THREE.Object3D | null = null;
      s1Right.group.traverse((o) => {
        if (o.userData.specLedger) specLedgerObj = o;
        if (o.userData.reqRack) reqRackObj = o;
      });
      expect(specLedgerObj).not.toBeNull();
      expect(reqRackObj).not.toBeNull();
      const specLedgerBox = new THREE.Box3().setFromObject(specLedgerObj!);
      const reqRackBox = new THREE.Box3().setFromObject(reqRackObj!);
      expect(specLedgerBox.min.y).toBeLessThanOrEqual(0.05);
      expect(specLedgerBox.max.x).toBeLessThan(reqRackBox.min.x - 0.1);

      let tokenFoundryObj: THREE.Object3D | null = null;
      let uiConsoleObj: THREE.Object3D | null = null;
      s2Left.group.updateMatrixWorld(true);
      s2Left.group.traverse((o) => {
        if (o.userData.tokenFoundry) tokenFoundryObj = o;
        if (o.userData.uiConsole) uiConsoleObj = o;
      });
      expect(tokenFoundryObj).not.toBeNull();
      expect(uiConsoleObj).not.toBeNull();
      const foundryBox = new THREE.Box3().setFromObject(tokenFoundryObj!);
      const uiConsoleBox = new THREE.Box3().setFromObject(uiConsoleObj!);
      expect(foundryBox.min.y).toBeLessThanOrEqual(0.05);
      expect(foundryBox.max.x).toBeLessThan(uiConsoleBox.min.x - 0.1);

      let headersShieldObj: THREE.Object3D | null = null;
      let cassetteObj: THREE.Object3D | null = null;
      s3Right.group.updateMatrixWorld(true);
      s3Right.group.traverse((o) => {
        if (o.userData.headersShield) headersShieldObj = o;
        if (o.userData.runCassette) cassetteObj = o;
      });
      expect(headersShieldObj).not.toBeNull();
      expect(cassetteObj).not.toBeNull();
      const headersBox = new THREE.Box3().setFromObject(headersShieldObj!);
      const cassetteBox = new THREE.Box3().setFromObject(cassetteObj!);
      expect(headersBox.min.y).toBeLessThanOrEqual(0.05);
      expect(headersBox.max.x).toBeLessThan(cassetteBox.min.x - 0.1);

      let sbomScannerObj: THREE.Object3D | null = null;
      let gantryRailsObj: THREE.Object3D | null = null;
      s4Left.group.traverse((o) => {
        if (o.userData.sbomScanner) sbomScannerObj = o;
        if (o.userData.gantryRails) gantryRailsObj = o;
      });
      expect(sbomScannerObj).not.toBeNull();
      expect(gantryRailsObj).not.toBeNull();
      const sbomBox = new THREE.Box3().setFromObject(sbomScannerObj!);
      const gantryBox = new THREE.Box3().setFromObject(gantryRailsObj!);
      expect(sbomBox.min.y).toBeLessThanOrEqual(0.05);
      expect(sbomBox.max.x).toBeLessThan(gantryBox.min.x - 0.1);

      let riskConsoleObj: THREE.Object3D | null = null;
      let s1BoardObj: THREE.Object3D | null = null;
      s1Left.group.traverse((o) => {
        if (o.userData.riskConsole) riskConsoleObj = o;
        if (o.userData.displayBoard) s1BoardObj = o;
      });
      expect(riskConsoleObj).not.toBeNull();
      expect(s1BoardObj).not.toBeNull();
      const riskBox = new THREE.Box3().setFromObject(riskConsoleObj!);
      const s1BoardBox = new THREE.Box3().setFromObject(s1BoardObj!);
      expect(riskBox.min.y).toBeLessThanOrEqual(0.05);
      expect(riskBox.min.x).toBeGreaterThan(2.85);
      expect(riskBox.max.x).toBeLessThan(s1BoardBox.min.x - 0.05);

      let authForgeObj: THREE.Object3D | null = null;
      let s3BoardObj: THREE.Object3D | null = null;
      s3Left.group.traverse((o) => {
        if (o.userData.authForge) authForgeObj = o;
        if (o.userData.displayBoard) s3BoardObj = o;
      });
      expect(authForgeObj).not.toBeNull();
      expect(s3BoardObj).not.toBeNull();
      const authForgeBox = new THREE.Box3().setFromObject(authForgeObj!);
      const s3BoardBox = new THREE.Box3().setFromObject(s3BoardObj!);
      expect(authForgeBox.min.y).toBeLessThanOrEqual(0.05);
      expect(authForgeBox.min.x).toBeGreaterThan(2.85);
      expect(authForgeBox.max.x).toBeLessThan(s3BoardBox.min.x - 0.05);

      let owaspInspectorObj: THREE.Object3D | null = null;
      let s4LeftBoardObj: THREE.Object3D | null = null;
      s4Left.group.traverse((o) => {
        if (o.userData.owaspInspector) owaspInspectorObj = o;
        if (o.userData.displayBoard) s4LeftBoardObj = o;
      });
      expect(owaspInspectorObj).not.toBeNull();
      expect(s4LeftBoardObj).not.toBeNull();
      const owaspBox = new THREE.Box3().setFromObject(owaspInspectorObj!);
      const s4LeftBoardBox = new THREE.Box3().setFromObject(s4LeftBoardObj!);
      expect(owaspBox.min.y).toBeLessThanOrEqual(0.05);
      expect(owaspBox.min.x).toBeGreaterThan(2.85);
      expect(owaspBox.max.x).toBeLessThan(s4LeftBoardBox.min.x - 0.05);

      let gateSealObj: THREE.Object3D | null = null;
      let s4RightBoardObj: THREE.Object3D | null = null;
      s4Right.group.traverse((o) => {
        if (o.userData.gateSeal) gateSealObj = o;
        if (o.userData.displayBoard) s4RightBoardObj = o;
      });
      expect(gateSealObj).not.toBeNull();
      expect(s4RightBoardObj).not.toBeNull();
      const gateSealBox = new THREE.Box3().setFromObject(gateSealObj!);
      const s4RightBoardBox = new THREE.Box3().setFromObject(s4RightBoardObj!);
      expect(gateSealBox.min.y).toBeLessThanOrEqual(0.05);
      expect(gateSealBox.min.x).toBeGreaterThan(2.85);
      expect(gateSealBox.max.x).toBeLessThan(s4RightBoardBox.min.x - 0.05);

      // Reel compatibility check preserved
      for (const lang of LANGS) {
        drawn.length = 0;
        drawFilm(ctx, 1, 6, lang, { w: 1280, h: 720 });
        expect(drawn.join("")).toContain(REQUIREMENT_IDS[0].id);
      }
    });
  });

  it("keeps Stage 05 lecterns grounded and leaves the book modules untouched", () => {
    withCanvasStub(() => {
      const testScene = new THREE.Scene();
      const built = buildLecterns(testScene, COPY.id.scene.deliverables);
      expect(built).toHaveLength(LECTERNS.length);
      built.forEach((lectern, i) => {
        expect(lectern.position.x).toBe(LECTERNS[i].x);
        expect(lectern.position.z).toBe(LECTERNS[i].z);
        let hasBookStop = false;
        let hasCollar = false;
        lectern.traverse((o) => {
          if (o.userData.bookStop) hasBookStop = true;
          if (o.userData.collar) hasCollar = true;
        });
        expect(hasBookStop).toBe(true);
        expect(hasCollar).toBe(true);
      });
    });

    const bookDiff = execFileSync(
      "git",
      ["diff", "--", "src/components/landing/lorong/book.ts", "src/components/landing/lorong/panels/book-pages.ts"],
      { encoding: "utf8" },
    );
    // Book geometry and layout stay as committed; only colour literals may differ (corridor re-tint).
    const colourless = (sign: "-" | "+") =>
      bookDiff
        .split("\n")
        .filter((l) => l.startsWith(sign) && !l.startsWith(sign.repeat(3)))
        .map((l) => l.slice(1).replace(/(#|0x)[0-9a-f]{6}\b/gi, "COLOUR").replace(/rgba?\(\d+,\s*\d+,\s*\d+/g, "rgb(COLOUR"));
    expect(colourless("+")).toEqual(colourless("-"));
  });

  it("batches static exhibit meshes across Stages 01-04 without breaking hotspots or animation updates", () => {
    withCanvasStub(() => {
      let totalBefore = 0;
      let totalAfter = 0;
      const isDescendant = (node: THREE.Object3D, root: THREE.Object3D) => {
        for (let cur: THREE.Object3D | null = node; cur; cur = cur.parent) {
          if (cur === root) return true;
        }
        return false;
      };

      for (let st = 0; st < 4; st += 1) {
        const pair = EXHIBITS[st];
        const titles = [COPY.id.beats[st].left.title, COPY.id.beats[st].right.title] as const;
        for (const [idx, build] of [pair[0]!, pair[1]!].entries()) {
          const ex = build(COPY.id.scene, titles[idx], { showMarkers: true });
          const hotspotCount = ex.hotspots?.length ?? 0;
          const res = batchStaticExhibit(ex);
          totalBefore += res.before;
          totalAfter += res.after;
          expect(res.after).toBeLessThanOrEqual(res.before);
          expect(ex.hotspots?.length ?? 0).toBe(hotspotCount);

          const captureTransforms = () => {
            ex.group.updateMatrixWorld(true);
            const snaps: number[] = [];
            ex.group.traverse((o) => {
              if ((o as THREE.Mesh).isMesh) {
                for (let k = 0; k < 16; k += 1) snaps.push(o.matrixWorld.elements[k]);
                snaps.push(o.visible ? 1 : 0);
              }
            });
            return snaps;
          };
          ex.update(0);
          const atZero = captureTransforms();
          ex.update(ex.duration * 0.45);
          const atMid = captureTransforms();
          const movedNodes = atZero.some((val, k) => Math.abs(val - atMid[k]) > 1e-4);
          expect(movedNodes, `${st}-${idx}`).toBe(true);
          ex.update(ex.rest);

          for (const hs of ex.hotspots ?? []) {
            expect(isDescendant(hs.object, ex.group), hs.id).toBe(true);
            let meshCount = 0;
            hs.object.traverse((o) => {
              if ((o as THREE.Mesh).isMesh) meshCount += 1;
            });
            expect(meshCount, hs.id).toBeGreaterThan(0);
          }
        }
      }
      expect(totalAfter).toBeLessThan(totalBefore * 0.55);
    });
  });

  it("provides authentic FUSE proof artifacts, interactive 3D Sentinel Drone, and Cathedral room systems", () => {
    for (const lang of LANGS) {
      for (const id of HOTSPOT_IDS) {
        const p = proofOf(lang, id);
        expect(p, `${lang}:${id}`).not.toBeNull();
        expect(p!.sourceLabel.length).toBeGreaterThan(3);
        expect(p!.lines.length).toBeGreaterThanOrEqual(4);
        expect(p!.simAction?.buttonLabel.length).toBeGreaterThan(6);
        expect(p!.simAction?.resultBanner.length).toBeGreaterThan(12);
        const joined = `${p!.sourceLabel} ${p!.lines.map((l) => l.text).join(" ")} ${p!.simAction!.buttonLabel} ${p!.simAction!.resultBanner}`;
        expect(joined).not.toContain("\u2014");
        expect(joined.toLowerCase()).not.toMatch(/kopi|coffee|latte|espresso/);
        expect(joined).not.toMatch(/[ÃÂâÏ]/);
      }
      for (const id of ARTIFACT_IDS) {
        const p = proofOf(lang, id);
        expect(p, `${lang}:${id}`).not.toBeNull();
        expect(p!.lines.length).toBeGreaterThanOrEqual(3);
        expect(p!.simAction).toBeUndefined();
      }
    }

    withCanvasStub(() => {
      const testScene = new THREE.Scene();
      const drone = createSentinelDrone(testScene);
      let droneLight: THREE.PointLight | null = null;
      drone.group.traverse((o) => {
        if (o instanceof THREE.PointLight && o.userData.sentinelLight) droneLight = o;
      });
      expect(droneLight).not.toBeNull();

      const dustShader = createLivingDustMaterial(1.5);
      expect(dustShader.uniforms.uPixelRatio.value).toBe(1.5);
      expect(dustShader.uniforms.uTime).toBeDefined();
      expect(dustShader.uniforms.uCamZ).toBeDefined();
      expect(createFloorCausticMaterial().uniforms.uCamX).toBeDefined();

      const camPos = new THREE.Vector3(0, 2.65, 16);
      const targetPos = new THREE.Vector3(-4.2, 1.8, 0);

      drone.update(0.1, 1 / 60, {
        entered: false,
        camPos,
        camYaw: 0,
        targetPos: null,
        targetRole: "action",
        inspecting: false,
        activeMotion: true,
        still: false,
        rush: 0.2,
      });
      drone.update(1.0, 1 / 60, {
        entered: true,
        camPos: new THREE.Vector3(0, 2.65, -2),
        camYaw: 0.1,
        targetPos,
        targetRole: "output",
        inspecting: true,
        activeMotion: true,
        still: false,
        rush: 0.75,
      });
      drone.triggerPulse(targetPos, 0x5fbf8f);
      drone.update(1.4, 1 / 60, {
        entered: true,
        camPos,
        camYaw: 0,
        targetPos,
        targetRole: "output",
        inspecting: true,
        activeMotion: false,
        still: false,
      });
      expect(drone.group.userData.sentinelDrone).toBe(true);

      const roomCtrl = buildRoom(testScene);
      roomCtrl.update(0.2, 16, 0.2);
      roomCtrl.triggerStageSurge(2, -1);
      roomCtrl.setSealedStages([true, true, false, false, false]);
      roomCtrl.update(1.5, -60, 0.8, true, 0, 1.25);

      let fiberPhaseAtPause = 0;
      let floorCamXAtPause = Number.NaN;
      let gateVisibleFar = true;
      testScene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        const mat = mesh.material as THREE.ShaderMaterial | undefined;
        if (mat?.uniforms?.uFlowPhase) fiberPhaseAtPause = Number(mat.uniforms.uFlowPhase.value);
        if (mat?.uniforms?.uCamX) floorCamXAtPause = Number(mat.uniforms.uCamX.value);
        if (Math.abs(o.position.z - (STATION_Z[0] + 7.2)) < 0.05 && mat?.uniforms?.uTrigger) gateVisibleFar = o.visible;
      });
      expect(gateVisibleFar).toBe(false);
      expect(floorCamXAtPause).toBe(1.25);

      roomCtrl.update(3.2, 7.2, 0.8, false, 0, 2.5);
      let fiberPhaseAfterPausedStep = 0;
      let floorCamXAfterPause = Number.NaN;
      let gateVisibleNearPaused = false;
      testScene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        const mat = mesh.material as THREE.ShaderMaterial | undefined;
        if (mat?.uniforms?.uFlowPhase) fiberPhaseAfterPausedStep = Number(mat.uniforms.uFlowPhase.value);
        if (mat?.uniforms?.uCamX) floorCamXAfterPause = Number(mat.uniforms.uCamX.value);
        if (Math.abs(o.position.z - (STATION_Z[0] + 7.2)) < 0.05 && mat?.uniforms?.uTrigger) gateVisibleNearPaused = o.visible;
      });
      expect(gateVisibleNearPaused).toBe(true);
      expect(fiberPhaseAfterPausedStep).toBe(fiberPhaseAtPause);
      expect(floorCamXAfterPause).toBe(1.25);
    });

    const suiteSrc = readFileSync(join(process.cwd(), "src/components/landing/lorong/lorong-suite.tsx"), "utf8");
    expect(suiteSrc).not.toContain("created.setStill(true)");
    expect(suiteSrc).not.toContain("{entered && !still &&");
    expect(suiteSrc).not.toContain("<nav");
    const minimapSrc = readFileSync(join(process.cwd(), "src/components/landing/lorong/minimap.tsx"), "utf8");
    expect(minimapSrc).toContain("<nav aria-label={ariaLabel ?? mapLabel}");
  });
});
