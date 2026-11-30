import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GATE_MAPPING, TEMPER as STAGE_TEMPER } from "@/lib/landing-facts";
import { SCORE_WEIGHTS } from "@/lib/scanner/score";
import { COPY, type Lang, langOf } from "./copy";
import { ARTIFACT_IDS, ARTIFACTS, DETAILS } from "./content";
import { keyAction } from "./controls";
import {
  BOOKS,
  DELIVERABLE_FILES,
  MANUAL_CHAPTERS,
  SAMPLE_FINDINGS,
  SCAN_TOOLS,
  SCAN_WEIGHTS,
  SCORE_AFTER,
  SCORE_BEFORE,
  STATION_STOPS,
  VIDEO_SIDE,
  formatTime,
  hasPlayer,
  nearestStop,
  nextStop,
  scoreOf,
  stationAt,
} from "./facts";
import { TEMPER, TEMPER_C } from "./palette";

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
      for (const ch of b.chapters) expect(ch.lines.length).toBeGreaterThanOrEqual(3);
      expect(b.notes.length).toBeGreaterThan(0);
    });
    expect(BOOKS[0].chapters).toBe(MANUAL_CHAPTERS);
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

  it("snaps a flick to the nearest station", () => {
    expect(nearestStop(0.29)).toBe(0.2);
    expect(nearestStop(0.31)).toBe(0.4);
    expect(nearestStop(1.2)).toBe(1);
    expect(stationAt(0.04)).toBe(-1);
    expect(stationAt(0.62)).toBe(2);
    expect(stationAt(1)).toBe(4);
  });

  it("moves exactly one station per Maju, even on repeat clicks mid-flight", () => {
    // Counting from the pending target, two quick clicks from 0.2 land on 0.6, not 0.4 twice.
    const first = nextStop(0.2, 1);
    expect(first).toBe(0.4);
    expect(nextStop(first, 1)).toBe(0.6);
    expect(nextStop(1, 1)).toBe(1);
    expect(nextStop(0, -1)).toBe(0);
  });
});

describe("Lorong Bukti: keyboard", () => {
  const closed = { bookOpen: false, look: 0 as const };

  it("steps with up/down and page keys", () => {
    expect(keyAction("ArrowDown", closed)).toEqual({ type: "step", dir: 1 });
    expect(keyAction("PageUp", closed)).toEqual({ type: "step", dir: -1 });
  });

  it("turns the head one notch at a time", () => {
    expect(keyAction("ArrowLeft", closed)).toEqual({ type: "look", look: -1 });
    expect(keyAction("ArrowLeft", { bookOpen: false, look: 1 })).toEqual({ type: "look", look: 0 });
    expect(keyAction("ArrowLeft", { bookOpen: false, look: -1 })).toEqual({ type: "look", look: -1 });
    expect(keyAction("Escape", { bookOpen: false, look: 1 })).toEqual({ type: "look", look: 0 });
    expect(keyAction("Escape", closed)).toBeNull();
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

  it("shows the player only on hi-fi, architecture, develop and scanning", () => {
    const kept = [0, 1, 2, 3, 4].flatMap((s) => ([-1, 1] as const).filter((side) => hasPlayer(s, side)).map((side) => `${s}:${side}`));
    expect(kept).toEqual(["1:-1", "1:1", "2:-1", "3:-1"]);
    expect(hasPlayer(1, 0)).toBe(false);
    expect(hasPlayer(-1, -1)).toBe(false);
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

  it("draws stages 2, 3 and 4 from their own board modules", () => {
    const film = source("src/components/landing/lorong/reel/film.ts");
    for (const board of ["board-design", "board-build", "board-scan"]) {
      expect(film, board).toContain(`from "./${board}"`);
    }
    // Stage 4 draws its own scan rail, so the shared sweep must stay off it.
    expect(film).toContain("if (f.stage !== 4) scanOverlay(f);");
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
