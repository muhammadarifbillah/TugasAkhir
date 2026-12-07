import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GATE_MAPPING, TEMPER as STAGE_TEMPER } from "@/lib/landing-facts";
import { SCORE_WEIGHTS } from "@/lib/scanner/score";
import { COPY, type Lang, langOf } from "./copy";
import { ARTIFACT_IDS, ARTIFACTS, DETAILS, HOTSPOT_IDS, artifactOf } from "./content";
import { keyAction } from "./controls";
import {
  BOOKS,
  DELIVERABLE_FILES,
  LATERAL_MAX,
  LIGHT,
  MANUAL_CHAPTERS,
  REQUIREMENT_IDS,
  SAMPLE_FINDINGS,
  SCAN_TOOLS,
  SCAN_WEIGHTS,
  SCORE_AFTER,
  SCORE_BEFORE,
  STATION_STOPS,
  STRAFE_MAX,
  STRAFE_RAMP,
  STRAFE_SPEED,
  type Strafer,
  TAP_METRES,
  TAP_STEP,
  VIDEO_SIDE,
  WALK_RAMP,
  WALK_SPEED,
  type Walker,
  atRoomEnd,
  chase,
  exposureFor,
  formatTime,
  hasPlayer,
  lateral,
  playingStage,
  relative,
  scoreOf,
  strafe,
  walk,
  warmStage,
} from "./facts";
import { PRINT_INK, TEMPER, TEMPER_C } from "./palette";
import { EXHIBITS } from "./exhibits";
import { glow } from "./exhibits/kit";
import { drawFilm } from "./reel/film";
import { LECTERNS, buildLecterns } from "./room";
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

  it("keeps both languages the same shape", () => {
    const { id, en } = COPY;
    expect(en.beats.map((b) => b.id)).toEqual(id.beats.map((b) => b.id));
    expect(en.limits).toHaveLength(id.limits.length);
    expect(en.scene.requirements).toHaveLength(4);
    expect(en.scene.structure.layers).toHaveLength(3);
    expect(en.scene.structure.parts.map((p) => p.length)).toEqual(id.scene.structure.parts.map((p) => p.length));
    expect(Object.keys(en.ui).sort()).toEqual(Object.keys(id.ui).sort());
    for (const lang of LANGS) {
      expect(COPY[lang].ui.lecterns.length).toBeGreaterThan(0);
      expect(COPY[lang].ui.leaveBook.length).toBeGreaterThan(0);
    }
    expect(langOf("en")).toBe("en");
    expect(langOf("fr")).toBe("id");
  });
});

describe("Lorong Bukti: six books", () => {
  it("gives every deliverable its own book, in hand-over order", () => {
    expect(BOOKS.map((b) => b.id)).toEqual([...ARTIFACT_IDS]);
    BOOKS.forEach((b, i) => {
      expect(b.file).toBe(DELIVERABLE_FILES[i].file);
      expect(b.chapters).toHaveLength(5);
      // paintChapter fits five lines; a sixth runs into the folio.
      for (const ch of b.chapters) expect(ch.lines.length).toBeGreaterThanOrEqual(3);
      for (const ch of b.chapters) expect(ch.lines.length).toBeLessThanOrEqual(5);
      expect(b.notes.length).toBeGreaterThan(0);
    });
    expect(BOOKS[0].chapters).toBe(MANUAL_CHAPTERS);
  });

  it("gives every book its own leather, so six covers are tellable apart", () => {
    expect(new Set(BOOKS.map((b) => b.tint)).size).toBe(BOOKS.length);
  });

  it("keeps the ISO book's gap chapter honest when every control is implemented", () => {
    const implemented = BOOKS[1].chapters[2].lines.every((l) => l.includes("Implemented"));
    const gaps = BOOKS[1].chapters[3].lines.join(" ");
    if (implemented) {
      // buildComplianceReport lists only tasks whose status is not "Implemented".
      expect(gaps).not.toMatch(/·|critical|high|medium|low/);
      expect(gaps.toLowerCase()).toMatch(/no open gaps|none/);
    }
  });

  it("titles the ISO and matrix books after sections docs.ts really writes", () => {
    const docs = source("src/lib/docs.ts");
    const iso = BOOKS[1].chapters.map((c) => c.title);
    const matrix = BOOKS[2].chapters.map((c) => c.title);
    for (const t of ["Executive Summary", "Crosswalk Matrix", "Gap Analysis"]) {
      expect(iso).toContain(t);
      expect(docs).toContain(`## ${t}`);
    }
    for (const t of ["Summary", "Matrix", "Gaps & Issues"]) {
      expect(matrix).toContain(t);
      expect(docs).toContain(`## ${t}`);
    }
  });
});

describe("Lorong Bukti: stations", () => {
  it("switches copy midway between stops", () => {
    COPY.id.beats.forEach((beat, i) => {
      expect(beat.at).toBeCloseTo((STATION_STOPS[i] + STATION_STOPS[i + 1]) / 2);
    });
  });

  // r31: free walking, no stage snap (owner 2026-11-30)
  const run = (s: Walker, dir: -1 | 0 | 1, seconds: number, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) s = walk(s, dir, dt);
    return s;
  };

  it("walks one stage in about three seconds of holding, with no snap", () => {
    const s = run({ p: 0.2, v: 0 }, 1, 3 + WALK_RAMP / 2);
    expect(s.p).toBeGreaterThan(0.39);
    expect(s.p).toBeLessThan(0.41);
  });

  it("ramps up and down within WALK_RAMP and stops where released", () => {
    expect(run({ p: 0.2, v: 0 }, 1, WALK_RAMP + 0.01).v).toBeCloseTo(WALK_SPEED, 5);
    const moving = run({ p: 0.2, v: 0 }, 1, 2);
    const stopped = run(moving, 0, WALK_RAMP + 0.01);
    expect(stopped.v).toBe(0);
    expect(stopped.p - moving.p).toBeLessThan(WALK_SPEED * WALK_RAMP);
    expect(run(stopped, 0, 2).p).toBe(stopped.p); // stays put: nothing pulls it to 0.4 or 0.2
  });

  it("clamps at both ends of the corridor", () => {
    expect(run({ p: 0.99, v: WALK_SPEED }, 1, 2)).toEqual({ p: 1, v: 0 });
    expect(run({ p: 0.01, v: -WALK_SPEED }, -1, 2)).toEqual({ p: 0, v: 0 });
  });

  it("ignores a frame with no time", () => {
    const s = { p: 0.5, v: 0.03 };
    for (const dt of [0, -1, Number.NaN]) expect(walk(s, 1, dt)).toEqual(s);
  });

  it("a tap moves a little, never a whole stage", () => {
    expect(TAP_STEP).toBeGreaterThan(0);
    expect(TAP_STEP).toBeLessThan(0.2 / 4);
  });
});

describe("Lorong Bukti: free walking", () => {
  const suite = () => source("src/components/landing/lorong/lorong-suite.tsx");

  it("never pulls the visitor back to a stage", () => {
    const s = suite();
    for (const gone of ["nearestStop(", "snapTimer", "nextStop(", "pendingRef"]) expect(s, gone).not.toContain(gone);
  });

  it("walks while a button or key is held, and stops on every way out", () => {
    const s = suite();
    for (const needed of ["walk(", "requestAnimationFrame", "onPointerDown", "onPointerUp", "onPointerLeave", "onPointerCancel", '"keyup"', '"blur"', "event.repeat", "TAP_STEP"])
      expect(s, needed).toContain(needed);
  });

  it("keeps the corridor walkable under reduced motion", () => {
    const s = suite();
    expect(s).not.toMatch(/height:\s*still\s*\?/);
    expect(s).toContain('"600svh"');
  });

  it("no longer walks from a click in the middle of the canvas", () => {
    expect(suite()).not.toMatch(/type Zone = [^;]*"forward"/);
  });

  it.each(LANGS)("explains hold-to-walk in the room hint (%s)", (lang) => {
    const { ui } = COPY[lang];
    expect(ui.holdHint.length).toBeGreaterThan(0);
    expect(COPY[lang].ui.nextStage.length).toBeGreaterThan(0);
    expect(ui.roomHint).not.toMatch(/klik tengah|centre click/i);
  });

  // r41: the hero scrolls the page; the camera only runs once the visitor steps in (owner 2026-12-01)
  it("leaves the page scroll alone until the visitor steps in", () => {
    const s = suite();
    expect(s).toContain('entered ? "600svh" : "100svh"');
    expect(s).toContain("if (!enteredRef.current) return;");
    expect(s).toMatch(/if \(!enteredRef\.current\) \{\s*enter\(\);/);
  });

  it("grows the room to its full length and walks in on entry", () => {
    const s = suite();
    expect(s).toContain("enterStopRef.current(STATION_STOPS[1])");
    expect(s).toContain("trigger.refresh()");
    expect(s).toContain("activeLenis.resize()");
  });
});

describe("Lorong Bukti: banners instead of gates", () => {
  const room = () => source("src/components/landing/lorong/room.ts");
  const scene = () => source("src/components/landing/lorong/scene.ts");

  it("hangs a banner over the walkway, above head height and narrower than the corridor", async () => {
    const { BANNER, HALF_W, ROOM_H } = await import("./room");
    expect(BANNER.y - BANNER.h / 2).toBeGreaterThanOrEqual(3.6);
    expect(BANNER.y + BANNER.h / 2).toBeLessThan(ROOM_H);
    expect(BANNER.w).toBeLessThanOrEqual(HALF_W * 2 * 0.6);
  });

  it("builds no steel portals or return plates any more", () => {
    expect(room()).not.toContain("lintel");
    expect(room()).not.toContain("export function buildReturnPlate");
    expect(scene()).not.toContain("buildReturnPlate");
    expect(scene()).toContain("buildBanner(");
  });

  it.each(LANGS)("names the next stage on the front and the last one on the back (%s)", (lang) => {
    expect(scene()).toMatch(/buildBanner\([^)]*beats\[i\][\s\S]*?(beats\[i - 1\]|prev)/);
    expect(COPY[lang].beats).toHaveLength(5);
  });

  // r41: the stage films hang over the walkway, where walking straight brings them into view.
  it("hangs each stage film over the walkway, facing the visitor", async () => {
    const { FILM, HALF_W, ROOM_H } = await import("./room");
    expect(FILM.y - FILM.h / 2).toBeGreaterThan(2.2);
    expect(FILM.y + FILM.h / 2).toBeLessThan(ROOM_H);
    expect(FILM.w).toBeLessThan(HALF_W);
    expect(FILM.gap).toBeGreaterThan(0);
    expect(FILM.tilt).toBeLessThan(0);
    const text = source("src/components/landing/lorong/scene.ts");
    expect(text).toContain("STATION_Z[station] - FILM.gap");
    expect(text).not.toContain("side * 6.1");
  });
});

describe("Lorong Bukti: keyboard", () => {
  const closed = { bookOpen: false, look: 0 as const };

  it("steps with up/down and page keys", () => {
    expect(keyAction("ArrowDown", closed)).toEqual({ type: "step", dir: 1 });
    expect(keyAction("PageUp", closed)).toEqual({ type: "step", dir: -1 });
  });

  it("walks with W and S as well", () => {
    expect(keyAction("w", closed)).toEqual({ type: "step", dir: 1 });
    expect(keyAction("S", closed)).toEqual({ type: "step", dir: -1 });
  });

  it("turns the head one notch at a time", () => {
    expect(keyAction("q", closed)).toEqual({ type: "look", look: -1 });
    expect(keyAction("q", { bookOpen: false, look: 1 })).toEqual({ type: "look", look: 0 });
    expect(keyAction("q", { bookOpen: false, look: -1 })).toEqual({ type: "look", look: -1 });
    expect(keyAction("Escape", { bookOpen: false, look: 1 })).toEqual({ type: "look", look: 0 });
    expect(keyAction("Escape", closed)).toBeNull();
  });

  it("moves with the arrow keys and turns with Q and E", () => {
    const closed = { bookOpen: false, look: 0 as const };
    expect(keyAction("ArrowLeft", closed)).toEqual({ type: "strafe", dir: -1 });
    expect(keyAction("ArrowRight", closed)).toEqual({ type: "strafe", dir: 1 });
    expect(keyAction("q", closed)).toEqual({ type: "look", look: -1 });
    expect(keyAction("e", closed)).toEqual({ type: "look", look: 1 });
    expect(keyAction("E", { bookOpen: false, look: 1 })).toEqual({ type: "look", look: 1 });
  });

  it("gives ←/→ and Esc to an open book", () => {
    const open = { bookOpen: true, look: -1 as const };
    expect(keyAction("ArrowRight", open)).toEqual({ type: "page", dir: 1 });
    expect(keyAction("ArrowLeft", open)).toEqual({ type: "page", dir: -1 });
    expect(keyAction("Escape", open)).toEqual({ type: "closeBook" });
    expect(keyAction("ArrowDown", open)).toEqual({ type: "step", dir: 1 });
  });

  it("gives a book being read ←/→, and Esc leaves it once closed", () => {
    const reading = { bookOpen: false, look: -1 as const, reading: true };
    expect(keyAction("ArrowRight", reading)).toEqual({ type: "page", dir: 1 });
    expect(keyAction("ArrowLeft", reading)).toEqual({ type: "page", dir: -1 });
    expect(keyAction("Escape", reading)).toEqual({ type: "leaveBook" });
    expect(keyAction("Escape", { ...reading, bookOpen: true })).toEqual({ type: "closeBook" });
  });
});

describe("Lorong Bukti: WASD strafe", () => {
  const closed = { bookOpen: false, look: 0 as const };
  const runStrafe = (s: Strafer, dir: -1 | 0 | 1, seconds: number, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) s = strafe(s, dir, dt);
    return s;
  };

  it("slides across the walkway with a short ramp and stops at the walls", () => {
    expect(runStrafe({ x: 0, vx: 0 }, 1, STRAFE_RAMP + 0.01).vx).toBeCloseTo(STRAFE_SPEED, 5);
    expect(runStrafe({ x: 0, vx: 0 }, 1, 5).x).toBe(STRAFE_MAX);
    expect(runStrafe({ x: 0, vx: 0 }, -1, 5).x).toBe(-STRAFE_MAX);
    const moving = runStrafe({ x: 0, vx: 0 }, 1, 1);
    const stopped = runStrafe(moving, 0, STRAFE_RAMP + 0.01);
    expect(stopped.vx).toBe(0);
    expect(runStrafe(stopped, 0, 2).x).toBe(stopped.x);
  });

  it("ignores a frame with no time while strafing", () => {
    const s = { x: 0.4, vx: 0.2 };
    for (const dt of [0, -1, Number.NaN]) expect(strafe(s, 1, dt)).toEqual(s);
  });

  it("strafes with A and D instead of turning", () => {
    expect(keyAction("a", closed)).toEqual({ type: "strafe", dir: -1 });
    expect(keyAction("D", closed)).toEqual({ type: "strafe", dir: 1 });
    expect(keyAction("a", { ...closed, reading: true })).toBeNull();
  });

  it("hands the offset to the room", () => {
    const s = source("src/components/landing/lorong/lorong-suite.tsx");
    expect(s).toContain("setStrafe(");
    expect(s).toContain('"strafe"');
    expect(source("src/components/landing/lorong/scene.ts")).toContain("setStrafe(x");
  });

  it("keeps the camera clear of the exhibits", () => {
    expect(lateral(0)).toBe(0);
    expect(lateral(1.2)).toBe(1.2);
    expect(lateral(9)).toBe(LATERAL_MAX);
    expect(lateral(-9)).toBe(-LATERAL_MAX);
    expect(STRAFE_MAX).toBe(LATERAL_MAX);
    // Exhibits stand at |x| = 4.5 with faces reaching inward to 3.35 m.
    expect(LATERAL_MAX).toBeLessThanOrEqual(3);
    const scene = source("src/components/landing/lorong/scene.ts");
    expect(scene).toContain("lateral(");
  });
});

describe("Lorong Bukti: focused lighting", () => {
  it("lights each exhibit with a narrow, bright spot instead of a wash", () => {
    expect(LIGHT.spotAngle).toBeLessThan(0.5);
    expect(LIGHT.spotPenumbra).toBeGreaterThan(0.7);
    // Narrowing the cone does not concentrate three.js spotlights on its own, so the spot carries the
    // brightness while the wash is what drops.
    expect(LIGHT.spotMax).toBeGreaterThan(88);
    expect(LIGHT.fillMax).toBeLessThan(30);
    expect(LIGHT.hemi).toBeLessThan(0.6);
    expect(LIGHT.env).toBeLessThan(0.62);
    expect(LIGHT.trofferGlow).toBeLessThan(0.16);
  });

  it("keeps the printed ink below a lamp and above a whisper", () => {
    // WCAG relative luminance.
    const lum = (hexStr: string) => {
      const n = Number.parseInt(hexStr.slice(1), 16);
      const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
    };
    const contrast = (a: string, b: string) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    // Dazzle ceiling: the ink must stop short of paper white.
    expect(lum(PRINT_INK)).toBeLessThanOrEqual(0.78);
    // Readability floor against the darkest print plate.
    expect(contrast(PRINT_INK, "#0f2238")).toBeGreaterThanOrEqual(7);
  });

  it("dims the exposure for a close-up", () => {
    expect(exposureFor(false)).toBe(1.2);
    expect(exposureFor(true)).toBe(1.05);
    expect(exposureFor(true)).toBeLessThan(exposureFor(false));
  });

  it("keeps the room dim but lights the accents", () => {
    const channels = (hex: number) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
    const luma = channels(LIGHT.troffer).reduce((sum, v, i) => sum + v * [0.299, 0.587, 0.114][i], 0);
    // Bright enough to read as a fixture, far from the white 0xe8f1fa that glared.
    expect(luma).toBeGreaterThan(150);
    expect(luma).toBeLessThan(200);
    expect(LIGHT.wallWash).toBeGreaterThan(0.4);
    expect(LIGHT.wallWash).toBeLessThan(0.7);
    expect(LIGHT.guideLine).toBeGreaterThan(0.15);
    expect(LIGHT.hemi).toBeLessThan(0.6);
    expect(LIGHT.env).toBeLessThan(0.45);
    expect(LIGHT.fillMax).toBeLessThan(30);
  });

  it("uses those numbers in the room", () => {
    const scene = source("src/components/landing/lorong/scene.ts");
    const room = source("src/components/landing/lorong/room.ts");
    expect(scene).toContain("LIGHT.spotAngle");
    expect(scene).toContain("LIGHT.fillMax");
    expect(room).toContain("LIGHT.hemi");
    expect(room).toContain("LIGHT.troffer");
    expect(scene).not.toMatch(/SpotLight\([\s\S]{0,80}0\.62/);
  });
});

describe("Lorong Bukti: stage boundaries", () => {
  it("previews the next stage on both walls at every boundary", async () => {
    const { PREVIEW } = await import("./room");
    expect(PREVIEW.y - PREVIEW.h / 2).toBeGreaterThan(1.4);
    expect(PREVIEW.y + PREVIEW.h / 2).toBeLessThan(3.3);
    const room = source("src/components/landing/lorong/room.ts");
    expect(room).toContain("export function buildPreview");
    expect(room).toContain("export function buildThreshold");
    const scene = source("src/components/landing/lorong/scene.ts");
    expect(scene).toContain("buildPreview(");
    expect(scene).toContain("buildThreshold(");
  });

  it("puts the boundary panels between the handrail and the wall washer", async () => {
    const { PREVIEW } = await import("./room");
    expect(PREVIEW.w).toBeGreaterThan(2.4);
    expect(PREVIEW.y - PREVIEW.h / 2).toBeGreaterThan(1.4);
    expect(PREVIEW.y + PREVIEW.h / 2).toBeLessThan(3.2);
  });

  it("does not stop a held strafe when the on-screen walk button is released", () => {
    const s = source("src/components/landing/lorong/lorong-suite.tsx");
    const stopWalk = s.slice(s.indexOf("const stopWalk = useCallback"));
    expect(stopWalk.slice(0, 400)).not.toContain("heldStrafeRef");
    expect(s).toContain("const stopAll = useCallback");
    expect(s).toContain('addEventListener("blur", stopAll)');
  });
});

describe("Lorong Bukti: clickable content", () => {
  it.each(LANGS)("explains both sides of all five stations (%s)", (lang) => {
    const { beats } = COPY[lang];
    const details = DETAILS[lang];
    expect(details).toHaveLength(5);
    details.forEach((row, i) => {
      for (const side of ["left", "right"] as const) {
        expect(row[side].length, `${lang} ${beats[i].id} ${side}`).toBeGreaterThan(beats[i][side].note.length);
      }
    });
  });

  it.each(LANGS)("explains all six hand-over artifacts in deliverable order (%s)", (lang) => {
    expect(ARTIFACT_IDS).toHaveLength(DELIVERABLE_FILES.length);
    const list = ARTIFACTS[lang];
    expect(list.map((a) => a.id)).toEqual([...ARTIFACT_IDS]);
    expect(list[3].body).toContain(DELIVERABLE_FILES[3].file);
    for (const artifact of list) expect(artifact.body.length).toBeGreaterThan(80);
  });

  it("lets Esc leave a close-up before it turns the head", () => {
    const closeUp = { bookOpen: false, look: 1 as const, inspecting: true };
    expect(keyAction("Escape", closeUp)).toEqual({ type: "closeInspect" });
    expect(keyAction("ArrowLeft", closeUp)).toBeNull();
    expect(keyAction("ArrowDown", closeUp)).toEqual({ type: "step", dir: 1 });
  });
});

describe("Lorong Bukti: the exhibit player", () => {
  it("prints a video timecode", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(7.9)).toBe("0:07");
    expect(formatTime(83)).toBe("1:23");
    expect(formatTime(Number.NaN)).toBe("0:00");
    expect(formatTime(-4)).toBe("0:00");
  });

  it("keeps films only at stages 2-4, and none at the entrance or handover", () => {
    expect(VIDEO_SIDE).toHaveLength(COPY.id.beats.length);
    expect(VIDEO_SIDE).toEqual([null, -1, -1, -1, null]);
  });

  it("shows the player on all eight animated exhibits in stages 1-4, and none at handover", () => {
    const kept = [0, 1, 2, 3, 4].flatMap((s) => ([-1, 1] as const).filter((side) => hasPlayer(s, side)).map((side) => `${s}:${side}`));
    expect(kept).toEqual(["0:-1", "0:1", "1:-1", "1:1", "2:-1", "2:1", "3:-1", "3:1"]);
    expect(hasPlayer(1, 0)).toBe(false);
    expect(hasPlayer(-1, -1)).toBe(false);
    expect(hasPlayer(4, -1)).toBe(false);
    expect(hasPlayer(4, 1)).toBe(false);
  });

  it("keeps every lorong source file free of mojibake and localises the release portal", () => {
    const walkFiles = (dir: string): string[] =>
      readdirSync(join(process.cwd(), dir), { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? walkFiles(`${dir}/${entry.name}`) : /\.(ts|tsx)$/.test(entry.name) ? [`${dir}/${entry.name}`] : [],
      );
    for (const file of walkFiles("src/components/landing/lorong")) {
      if (file.endsWith(".test.ts")) continue;
      expect(source(file), file).not.toMatch(/[ÃÂâÏ]/);
    }
    for (const lang of LANGS) {
      expect(COPY[lang].ui.releaseExit).toContain("→");
      expect(COPY[lang].ui.releaseCta.length).toBeGreaterThan(4);
    }
    expect(source("src/components/landing/lorong/scene.ts")).toContain("buildRoom(scene, copy.ui.releaseExit)");
  });

  it("maps each requirement to both a NIST task and an ISO 27001 control, and resolves stage hotspots", () => {
    for (const req of REQUIREMENT_IDS) {
      expect(req.nist).toMatch(/^(PO|PW|PS|RV)\./);
      expect(req.iso).toMatch(/^A\.\d+\.\d+$/);
    }
    expect(HOTSPOT_IDS).toEqual([
      "req-rack",
      "pii-vault",
      "ui-plan",
      "stride-gate",
      "run-manifest",
      "param-gate",
      "code-scanner",
      "score-gauge",
    ]);
    for (const lang of LANGS) {
      expect(ARTIFACTS[lang]).toHaveLength(6);
      for (const id of HOTSPOT_IDS) {
        const spot = artifactOf(lang, id);
        expect(spot, `${lang}:${id}`).not.toBeNull();
        expect(spot!.body.length).toBeGreaterThan(60);
      }
    }
  });

  it("ships a recorded clip for every stage, in both languages", () => {
    const dir = join(process.cwd(), "public/videos/lorong");
    const files = readdirSync(dir);
    for (const stage of [2, 3, 4]) {
      for (const lang of ["id", "en"]) {
        const name = `stage-${stage}${lang === "en" ? "-en" : ""}.webm`;
        expect(files, name).toContain(name);
      }
    }
    // The scene must build the same path it looks the file up by.
    expect(source("src/components/landing/lorong/scene.ts")).toContain(
      "/videos/lorong/stage-${station + 1}${lang === \"en\" ? \"-en\" : \"\"}.webm",
    );
  });

  it("draws stages 1, 2, 3 and 4 from their own board modules without leaking a red scan sweep onto build", () => {
    const film = source("src/components/landing/lorong/reel/film.ts");
    for (const board of ["board-analysis", "board-design", "board-build", "board-scan"]) {
      expect(film, board).toContain(`from "./${board}"`);
    }
    expect(film).not.toContain("if (f.stage !== 4) scanOverlay(f);");
    expect(film).toContain("if (f.stage === 5) scanOverlay(f);");
  });

  it("leaves the head where the visitor dropped it", () => {    const scene = source("src/components/landing/lorong/scene.ts");
    // No snap to the nearest quarter turn, and no cursor-driven camera.
    expect(scene).not.toContain("Math.round(yaw / quarter)");
    expect(scene).not.toContain("shownPointer");
    expect(scene).not.toContain("setPointer");
    expect(scene).toContain("yawTarget = yaw;");
  });

  it("gives every exhibit a duration equal to its own loop", () => {
    const dir = "src/components/landing/lorong/exhibits";
    for (const file of readdirSync(join(process.cwd(), dir)).filter((f) => f.endsWith(".ts") && f !== "kit.ts")) {
      const text = source(`${dir}/${file}`);
      const durations = [...text.matchAll(/duration: ([\d.]+)/g)].map((m) => Number(m[1]));
      const loops = [...text.matchAll(/loop\(time, ([\d.]+)\)/g)].map((m) => Number(m[1]));
      expect(durations.length, file).toBe(loops.length);
      expect(durations.sort(), file).toEqual(loops.sort());
    }
  });
});

describe("Lorong Bukti: readable over the canvas", () => {
  it("paints solid panels instead of blurring the room behind them", () => {
    const suite = source("src/components/landing/lorong/lorong-suite.tsx");
    expect(suite).not.toContain("backdrop-blur");
    expect(suite).not.toContain("backdrop-filter");
    // Without a blur the panels have to be nearly solid.
    const opacities = [...suite.matchAll(/bg-\[#0A1533\]\/(\d+)/gi)].map((m) => Number(m[1]));
    expect(opacities.length).toBeGreaterThan(5);
    for (const o of opacities) expect(o).toBeGreaterThanOrEqual(92);
  });

  it("lifts the stage copy above the wrapped button row on a phone", () => {
    const suite = source("src/components/landing/lorong/lorong-suite.tsx");
    const copy = suite.slice(suite.indexOf('className="pointer-events-none absolute bottom-24 left-12'));
    expect(copy.slice(0, 200)).toContain("max-sm:bottom-40");
    // The body paragraph is the tallest variable block; it gives way on a phone.
    expect(copy.slice(0, 900)).toContain("max-sm:hidden");
  });

  it("shows an exit-corridor button once inside that collapses the 600svh lock and scrolls to #masalah", () => {
    expect(COPY.id.ui.exitCorridor).toBe("Keluar lorong");
    expect(COPY.en.ui.exitCorridor).toBe("Exit corridor");
    const suite = source("src/components/landing/lorong/lorong-suite.tsx");
    expect(suite).toContain("data-lorong-exit");
    expect(suite).toContain("onClick={exitCorridor}");
    expect(suite).toContain("setEntered(false)");
    expect(suite).toContain('document.getElementById("masalah")');
  });
});

describe("Lorong Bukti: jalan mengikuti arah pandang", () => {
  const H = Math.PI / 2;
  it("walks the way the visitor faces", () => {
    expect(relative(1, 0, 0).along).toBeCloseTo(1, 6);
    expect(relative(1, 0, 0).across).toBeCloseTo(0, 6);
    expect(relative(1, 0, H).along).toBeCloseTo(0, 6);
    expect(relative(1, 0, H).across).toBeCloseTo(1, 6);
    expect(relative(1, 0, -H).across).toBeCloseTo(-1, 6);
    expect(relative(1, 0, Math.PI).along).toBeCloseTo(-1, 6);
  });
  it("turns a sideways push into the corridor", () => {
    expect(relative(0, 1, 0).across).toBeCloseTo(1, 6);
    // Facing the right wall, D points back down the corridor and A points deeper in.
    expect(relative(0, 1, H).along).toBeCloseTo(-1, 6);
    expect(relative(0, 1, -H).along).toBeCloseTo(1, 6);
  });
  it("keeps a diagonal at the speed of one key", () => {
    expect(Math.hypot(...Object.values(relative(1, 1, 0)))).toBeCloseTo(1, 6);
    for (let a = -Math.PI; a < Math.PI; a += 0.37) {
      const r = relative(1, 0, a);
      expect(Math.hypot(r.along, r.across)).toBeCloseTo(1, 6);
    }
  });
  it("does nothing with no key held", () => {
    expect(relative(0, 0, 1.2)).toEqual({ along: 0, across: 0 });
  });
  it("lets a fractional axis run at fractional speed", () => {
    let s: Walker = { p: 0, v: 0 };
    for (let t = 0; t < 1; t += 1 / 60) s = walk(s, 0.5, 1 / 60);
    expect(s.v).toBeCloseTo(WALK_SPEED * 0.5, 5);
    let x: Strafer = { x: 0, vx: 0 };
    for (let t = 0; t < 1; t += 1 / 60) x = strafe(x, 0.5, 1 / 60);
    expect(x.vx).toBeCloseTo(STRAFE_SPEED * 0.5, 5);
  });
  it("makes a tap across the walkway as long as a tap down it", () => {
    // 0.02 progress is 2 m: the stops sit 0.2 apart and the stages 20 m apart.
    expect(TAP_METRES).toBe(2);
    expect(TAP_STEP * 100).toBe(TAP_METRES);
  });
  it("reports the heading so the walker can follow the eyes", () => {
    const s = source("src/components/landing/lorong/scene.ts");
    expect(s).toContain("heading(): number");
    expect(s).toMatch(/heading\(\)\s*\{\s*return wrapAngle\(yaw\);/);
  });
  it("never turns the head when the visitor walks", () => {
    const suite = source("src/components/landing/lorong/lorong-suite.tsx");
    const start = suite.slice(suite.indexOf("const startWalk"));
    expect(start.slice(0, 320)).not.toContain("setLook");
    const tap = suite.slice(suite.indexOf("const tap"));
    expect(tap.slice(0, 700)).not.toContain("goTo(");
  });
  it("projects every held key onto the way the visitor faces", () => {
    const suite = source("src/components/landing/lorong/lorong-suite.tsx");
    expect(suite).toMatch(/relative\(heldRef\.current, heldStrafeRef\.current/);
    expect(suite).toContain("heading()");
  });
  it("names the moving and turning keys in both languages", () => {
    for (const lang of ["id", "en"] as const) {
      const { ui } = COPY[lang];
      expect(ui.roomHint).toContain("WASD");
      expect(ui.roomHint).toContain("Q/E");
      expect(ui.holdHint).toContain("WASD");
    }
  });

  it("keeps a sideways push alive at the end of the room", () => {
    // Facing a side wall there is no corridor component: the guard must stand down.
    expect(atRoomEnd(relative(1, 0, Math.PI / 2).along, true, false)).toBe(false);
    expect(atRoomEnd(relative(1, 0, -Math.PI / 2).along, false, true)).toBe(false);
    // A push that really is aimed at an end still hands the page its scroll.
    expect(atRoomEnd(relative(1, 0, 0).along, true, false)).toBe(true);
    expect(atRoomEnd(relative(1, 0, Math.PI).along, false, true)).toBe(true);
    // And a push away from an end never does.
    expect(atRoomEnd(relative(1, 0, Math.PI).along, true, false)).toBe(false);
    expect(atRoomEnd(relative(1, 0, 0).along, false, true)).toBe(false);
  });
});

describe("Lorong Bukti: only one film plays", () => {
  const Z = [40, 20, 0, -20, -40];
  it("plays the closest stage inside the radius, or none", () => {
    expect(playingStage(30, Z, 9)).toBe(-1);
    expect(playingStage(28, Z, 9)).toBe(1);
    expect(playingStage(0, Z, 9)).toBe(2);
    expect(playingStage(-41, Z, 9)).toBe(4);
  });
  it("warms the closest stage's film well before arrival", () => {
    expect(warmStage(28, Z)).toBe(1);
    expect(warmStage(45, Z)).toBe(0);
    expect(warmStage(75, Z)).toBe(-1);
    expect(warmStage(0, Z)).toBe(2);
  });
});

describe("Lorong Bukti: a stall never throws the camera", () => {
  it("closes the gap at a frame-rate-independent pace, capped at one 30 Hz frame", () => {
    expect(chase(1, 1 / 60)).toBeCloseTo(0.07, 5);
    expect(chase(1, 1 / 30)).toBeCloseTo(0.1351, 4);
    expect(chase(1, 5)).toBe(chase(1, 1 / 30));
    expect(chase(-0.5, 1)).toBeLessThan(0);
    expect(chase(-0.5, 1)).toBeCloseTo(-chase(0.5, 1 / 30), 10);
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

describe("Lorong Bukti: crafted stage exhibits", () => {
  it("grounds Stage 01 with an ISO-mapped requirement rack, a top-locked PII vault and both display boards", () => {
    withCanvasStub((drawn) => {
      const [buildLeft, buildRight] = EXHIBITS[0];
      const left = buildLeft!(COPY.id.scene, COPY.id.beats[0].left.title);
      left.update(0);
      left.update(left.rest);
      expect(left.group.children.some((c) => c.userData.displayBoard)).toBe(true);
      expect(left.hotspots?.map((h) => h.id)).toContain("req-rack");
      for (const req of REQUIREMENT_IDS) {
        expect(drawn.some((t) => t.includes(req.iso)), req.iso).toBe(true);
      }

      const right = buildRight!(COPY.id.scene, COPY.id.beats[0].right.title);
      right.update(0);
      right.update(right.rest);
      expect(right.group.children.some((c) => c.userData.displayBoard)).toBe(true);
      expect(right.hotspots?.map((h) => h.id)).toContain("pii-vault");
      let piiLock: { x: number; y: number } | null = null;
      let hasStackConsole = false;
      right.group.traverse((o) => {
        if (o.userData.piiLock) piiLock = { x: o.position.x, y: o.position.y };
        if (o.userData.stackConsole) hasStackConsole = true;
      });
      expect(piiLock).not.toBeNull();
      expect(Math.abs(piiLock!.x - 1.6)).toBeLessThan(0.25);
      expect(piiLock!.y).toBeGreaterThan(1.2);
      expect(hasStackConsole).toBe(true);
    });
  });

  it("grounds Stage 02 with a uiPlan console, swapped STYLE/STRIDE boards, a physical trust gate and no AI orb or emoji", () => {
    const desainSrc = source("src/components/landing/lorong/exhibits/desain.ts");
    expect(desainSrc).not.toContain("IcosahedronGeometry");
    expect(desainSrc).not.toContain("\u2615");
    expect(DETAILS.id[1].right).not.toContain("Tiga kotak bertumpuk");
    expect(DETAILS.en[1].right).not.toContain("Three stacked boxes");

    withCanvasStub((drawn) => {
      const [buildLeft, buildRight] = EXHIBITS[1];
      const left = buildLeft!(COPY.id.scene, COPY.id.beats[1].left.title);
      left.update(0);
      left.update(left.rest);
      expect(left.group.children.some((c) => c.userData.displayBoard)).toBe(true);
      expect(left.hotspots?.map((h) => h.id)).toContain("ui-plan");
      let hasMonitorStand = false;
      left.group.traverse((o) => {
        if (o.userData.monitorStand) hasMonitorStand = true;
      });
      expect(hasMonitorStand).toBe(true);
      expect(drawn).toContain("STYLE");

      drawn.length = 0;
      const right = buildRight!(COPY.id.scene, COPY.id.beats[1].right.title);
      right.update(0);
      right.update(right.rest);
      expect(right.group.children.some((c) => c.userData.displayBoard)).toBe(true);
      expect(right.hotspots?.map((h) => h.id)).toContain("stride-gate");
      let hasTrustGate = false;
      let hasStrideBoard = false;
      right.group.traverse((o) => {
        if (o.userData.trustGate) hasTrustGate = true;
        if (o.userData.strideBoard) hasStrideBoard = true;
      });
      expect(hasTrustGate).toBe(true);
      expect(hasStrideBoard).toBe(true);
      expect(drawn).toContain("STRIDE");
    });
  });

  it("grounds Stage 03 with readable secure code, a mechanical cassette clamp, a side preview and a parameter gate", () => {
    withCanvasStub((drawn) => {
      const [buildLeft, buildRight] = EXHIBITS[2];
      const left = buildLeft!(COPY.id.scene, COPY.id.beats[2].left.title);
      left.update(0);
      left.update(11.5);
      expect(left.group.children.some((c) => c.userData.displayBoard)).toBe(true);
      expect(left.hotspots?.map((h) => h.id)).toContain("run-manifest");
      let hasSealClamp = false;
      let codeStaysVisible = false;
      left.group.traverse((o) => {
        if (o.userData.sealClamp) hasSealClamp = true;
        if (o.userData.codeSurface) codeStaysVisible = o.visible;
      });
      expect(hasSealClamp).toBe(true);
      expect(codeStaysVisible).toBe(true);
      expect(drawn.some((t) => t.includes("argon2") || t.includes("findFirst"))).toBe(true);

      drawn.length = 0;
      const right = buildRight!(COPY.id.scene, COPY.id.beats[2].right.title);
      right.update(0);
      right.update(right.rest);
      expect(right.group.children.some((c) => c.userData.displayBoard)).toBe(true);
      expect(right.hotspots?.map((h) => h.id)).toContain("param-gate");
      let hasParamGate = false;
      let hasShardTray = false;
      right.group.traverse((o) => {
        if (o.userData.paramGate) hasParamGate = true;
        if (o.userData.shardTray) hasShardTray = true;
      });
      expect(hasParamGate).toBe(true);
      expect(hasShardTray).toBe(true);
      expect(drawn.some((t) => t.includes("PW.5.1"))).toBe(true);
    });
  });

  it("grounds Stage 04 with laser gantry rails, a docked pip-audit pad, a pedestal score gauge and an explicit formula plate", () => {
    withCanvasStub((drawn) => {
      const [buildLeft, buildRight] = EXHIBITS[3];
      const left = buildLeft!(COPY.id.scene, COPY.id.beats[3].left.title);
      left.update(0);
      left.update(left.rest);
      expect(left.group.children.some((c) => c.userData.displayBoard)).toBe(true);
      expect(left.hotspots?.map((h) => h.id)).toContain("code-scanner");
      let hasGantryRails = false;
      let hasDockPad = false;
      let skippedY = Number.POSITIVE_INFINITY;
      left.group.traverse((o) => {
        if (o.userData.gantryRails) hasGantryRails = true;
        if (o.userData.dockPad) hasDockPad = true;
        if (o.userData.skippedDrone) skippedY = o.position.y;
      });
      expect(hasGantryRails).toBe(true);
      expect(hasDockPad).toBe(true);
      expect(skippedY).toBeLessThan(1.5);

      drawn.length = 0;
      const right = buildRight!(COPY.id.scene, COPY.id.beats[3].right.title);
      right.update(0);
      right.update(right.rest);
      expect(right.group.children.some((c) => c.userData.displayBoard)).toBe(true);
      expect(right.hotspots?.map((h) => h.id)).toContain("score-gauge");
      let hasGaugePedestal = false;
      right.group.traverse((o) => {
        if (o.userData.gaugePedestal) hasGaugePedestal = true;
      });
      expect(hasGaugePedestal).toBe(true);
      expect(drawn.some((t) => t.includes("20") && t.includes("10") && t.includes("4") && t.includes("1"))).toBe(true);
    });
  });

  it("enriches Stage 05 lecterns with book-stop ledges and release CTAs while leaving the book modules untouched", () => {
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
        expect(hasBookStop, `lectern ${i} bookStop`).toBe(true);
        expect(hasCollar, `lectern ${i} collar`).toBe(true);
      });
    });

    const suite = source("src/components/landing/lorong/lorong-suite.tsx");
    expect(suite).toContain("#hasil");
    expect(suite).toContain("ui.releaseCta");

    const bookDiff = execFileSync(
      "git",
      ["diff", "--", "src/components/landing/lorong/book.ts", "src/components/landing/lorong/panels/book-pages.ts"],
      { encoding: "utf8" },
    );
    expect(bookDiff).toBe("");
  });

  it("keeps floor display boards stationary on spin, double-sides glow planes, localises EN boards, and prevents geometry or HUD collisions", () => {
    expect(glow(0xffffff).side).toBe(THREE.DoubleSide);

    const within = (node: THREE.Object3D, root: THREE.Object3D) => {
      for (let o: THREE.Object3D | null = node; o; o = o.parent) if (o === root) return true;
      return false;
    };

    withCanvasStub((drawn, ctx) => {
      // Stage 01 reel film renders cleanly in both languages without a red SCAN overlay.
      for (const lang of LANGS) {
        drawn.length = 0;
        drawFilm(ctx, 1, 6, lang, { w: 1280, h: 720 });
        const joined = drawn.join("");
        expect(joined).toContain(REQUIREMENT_IDS[0].id);
        expect(drawn).toContain(COPY[lang].scene.requirements[0]);
        expect(joined).not.toContain("SCAN ");
      }

      // Every displayBoard across stages 01-04 carries userData.plinth so turntable spin leaves floor easels put.
      for (let s = 0; s < 4; s += 1) {
        const [bL, bR] = EXHIBITS[s];
        for (const built of [bL!(COPY.en.scene, COPY.en.beats[s].left.title), bR!(COPY.en.scene, COPY.en.beats[s].right.title)]) {
          const boards = built.group.children.filter((c) => c.userData.displayBoard);
          expect(boards.length).toBe(1);
          expect(boards[0].userData.plinth, `stage ${s} displayBoard plinth flag`).toBe(true);
        }
      }

      // Stage 01 EN board uses English dataItems rather than hardcoded Indonesian strings.
      drawn.length = 0;
      EXHIBITS[0][1]!(COPY.en.scene, COPY.en.beats[0].right.title);
      expect(drawn.some((t) => t.includes("Menu, Prices"))).toBe(true);
      expect(drawn.some((t) => t.includes("Harga") || t.includes("Pesanan"))).toBe(false);

      // Stage 01 Left: NIST and ISO badges do not overlap, and front raycast hits req-rack on the first hit.
      const s1Left = EXHIBITS[0][0]!(COPY.id.scene, COPY.id.beats[0].left.title);
      s1Left.update(s1Left.rest);
      s1Left.group.updateMatrixWorld(true);
      let nistMesh: THREE.Object3D | null = null;
      let isoMesh: THREE.Object3D | null = null;
      s1Left.group.traverse((o) => {
        if (!nistMesh && o.userData.badge === "nist") nistMesh = o;
        if (!isoMesh && o.userData.badge === "iso") isoMesh = o;
      });
      expect(nistMesh).not.toBeNull();
      expect(isoMesh).not.toBeNull();
      const nistBox = new THREE.Box3().setFromObject(nistMesh!);
      const isoBox = new THREE.Box3().setFromObject(isoMesh!);
      expect(nistBox.max.x).toBeLessThan(isoBox.min.x);

      const raycaster = new THREE.Raycaster(new THREE.Vector3(0.88, 2.78, 5), new THREE.Vector3(0, 0, -1));
      const hits = raycaster.intersectObjects([s1Left.group], true);
      expect(hits.length).toBeGreaterThan(0);
      const reqSpot = s1Left.hotspots!.find((h) => h.id === "req-rack")!;
      expect(within(hits[0].object, reqSpot.object)).toBe(true);

      // Stage 03: app bracket connects editor to appFrame; paramGate guide rails bridge terminal to PostgreSQL.
      const s3Left = EXHIBITS[2][0]!(COPY.id.scene, COPY.id.beats[2].left.title);
      s3Left.update(s3Left.rest);
      s3Left.group.updateMatrixWorld(true);
      let appBracket: THREE.Object3D | null = null;
      s3Left.group.traverse((o) => {
        if (o.userData.appBracket) appBracket = o;
      });
      expect(appBracket).not.toBeNull();

      const s3Right = EXHIBITS[2][1]!(COPY.id.scene, COPY.id.beats[2].right.title);
      s3Right.update(s3Right.rest);
      s3Right.group.updateMatrixWorld(true);
      let paramGateObj: THREE.Object3D | null = null;
      s3Right.group.traverse((o) => {
        if (o.userData.paramGate) paramGateObj = o;
      });
      const gateBox = new THREE.Box3().setFromObject(paramGateObj!);
      expect(gateBox.min.x).toBeLessThanOrEqual(-1.88);
      expect(gateBox.max.x).toBeGreaterThanOrEqual(1.55);

      // Stage 04 Left: dockPad clears every city block and the sweeping laser carriage.
      const s4Left = EXHIBITS[3][0]!(COPY.id.scene, COPY.id.beats[3].left.title);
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

      // Stage 04 Right: formulaStand touches the plinth and chute posts stay clear of the 60-LED dial bezel.
      const s4Right = EXHIBITS[3][1]!(COPY.id.scene, COPY.id.beats[3].right.title);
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
      expect(formulaObj).not.toBeNull();
      expect(bezelObj).not.toBeNull();
      expect(leftChutePost).not.toBeNull();
      expect(new THREE.Box3().setFromObject(formulaObj!).min.y).toBeLessThanOrEqual(0.26);
      expect(new THREE.Box3().setFromObject(leftChutePost!).min.x).toBeGreaterThan(
        new THREE.Box3().setFromObject(bezelObj!).max.x + 0.06,
      );
    });

    // HUD & navigation guards in lorong-suite.tsx
    const suite = source("src/components/landing/lorong/lorong-suite.tsx");
    expect(suite).toMatch(/const watchable =[^\n]*!inspect/);
    expect(suite).toContain("inert={!sideInfo || Boolean(inspect)}");
    expect(suite).toMatch(/!still && player\.duration > 0 && inspect/);
    const inspectHook = suite.slice(suite.indexOf("created.onInspect"), suite.indexOf("created.onInspect") + 220);
    expect(inspectHook).toContain("setLookState(info.side)");
    expect(suite).toContain('getElementById("keluaran")');
    expect(suite).not.toContain("inline-flex h-9 items-center");
  });
});
