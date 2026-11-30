import * as THREE from "three";
import { ARTIFACT_IDS } from "../content";
import { CODE_FILES, DELIVERABLE_FILES, MANUAL_CHAPTERS, SCORE_AFTER } from "../facts";
import { C, TEMPER } from "../palette";
import { MONO, SANS } from "../panels/kit";
import {
  type BuildExhibit,
  type Hotspot,
  box,
  bookStand,
  easeBack,
  easeInOut,
  face,
  fade,
  fileSheet,
  glow,
  label,
  lerp,
  lit,
  loop,
  mat,
  plaque,
  plinth,
  ramp,
} from "./kit";

const TINT = TEMPER[4];

/** Extension → chip colour, so the floating files read at a glance. */
const EXT_COLORS: Record<string, string> = {
  JSON: "#8b6c1f",
  YAML: "#2f6f5e",
  MD: "#1a222c",
  ENV: "#7a3f52",
  IGNORE: "#5b6472",
};

const REQUIRED_FILES = CODE_FILES.map((file) => {
  const ext = file.startsWith(".env") ? "env" : (file.split(".").pop() ?? "txt");
  const chip = file.startsWith(".env") ? "ENV" : file === ".gitignore" ? "IGNORE" : ext.toUpperCase();
  return { file, chip, color: EXT_COLORS[chip] ?? "#a50018" };
});

function coverArt(title: string, kind: string, sub: string, tint: string) {
  return face(0.66, 0.95, (ctx, w, h) => {
    ctx.fillStyle = "#f4efe4";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, w, h * 0.26);
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${h * 0.075}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText(kind, w * 0.1, h * 0.12);
    ctx.font = `500 ${h * 0.045}px ${MONO}`;
    ctx.fillText("FUSE", w * 0.1, h * 0.2);
    // Title, broken at word boundaries so it never runs off the cover.
    ctx.fillStyle = "#1b2533";
    ctx.font = `800 ${h * 0.082}px ${SANS}`;
    let line = "";
    let row = 0;
    for (const word of title.split(" ")) {
      if ((line + word).length > 11 && line) {
        ctx.fillText(line.trim(), w * 0.1, h * (0.4 + row * 0.1));
        row += 1;
        line = "";
      }
      line += `${word} `;
    }
    ctx.fillText(line.trim(), w * 0.1, h * (0.4 + row * 0.1));
    ctx.fillStyle = "rgba(27,37,51,0.55)";
    ctx.font = `600 ${h * 0.045}px ${MONO}`;
    ctx.fillText(sub, w * 0.1, h * 0.86, w * 0.84);
    ctx.fillStyle = "rgba(27,37,51,0.13)";
    ctx.fillRect(w * 0.1, h * 0.9, w * 0.8, h * 0.012);
  });
}

/** Hand-over: three documents as standing books, the source as a floating ZIP with its files
 *  around it, the repo and the badge. The manual is shown being bound before it joins the shelf. */
export const serahTerimaRight: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));
  group.add(plaque(title, null, TINT));
  const steel = mat(0x23384d, { metalness: 0.6, roughness: 0.3 });

  for (const y of [0.95, 2.35]) {
    const shelf = box(4.6, 0.06, 0.9, steel);
    shelf.position.set(0, y, -0.1);
    group.add(shelf);
    const lip = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.02), glow(TINT, 0.8));
    lip.position.set(0, y - 0.03, 0.351);
    group.add(lip);
  }

  const hotspots: Hotspot[] = [];
  const lids: THREE.Object3D[] = [];

  // Locked padlocks: one per deliverable, opened at hand-over.
  const locks = DELIVERABLE_FILES.map((_, i) => {
    const lock = new THREE.Group();
    lock.add(box(0.16, 0.13, 0.05, lit("#7d8c9b", 0.3)));
    const shackle = new THREE.Mesh(
      new THREE.TorusGeometry(0.05, 0.013, 6, 18, Math.PI),
      mat(0xcfd8e3, { metalness: 0.9, roughness: 0.2 }),
    );
    shackle.position.y = 0.065;
    lock.add(shackle);
    const x = -1.6 + (i % 3) * 1.55;
    const y = i < 3 ? 3.42 : 1.15;
    lock.position.set(x, y, 0.42);
    group.add(lock);
    lids.push(lock);
    return { lock, shackle };
  });

  // ── Top shelf: the three documents, standing like real books ──────────────
  const KIND_TINT = ["#1a222c", "#2f6f5e", "#8b6c1f"];
  const BOOK_Y = 2.9;
  const books = [0, 1, 2].map((i) => {
    const d = DELIVERABLE_FILES[i];
    const item = new THREE.Group();
    const cover = coverArt(T.deliverables[i], d.kind, d.file, KIND_TINT[i]);
    const book = bookStand(0.66, 0.95, 0.17, cover, 0x14304c);
    item.add(book);
    item.position.set(-1.55 + i * 1.55, BOOK_Y, 0.06);
    group.add(item);
    hotspots.push({ object: book, id: ARTIFACT_IDS[i] });
    return item;
  });

  // ── Bottom shelf: the ZIP, floating with its files around it ──────────────
  const zipGroup = new THREE.Group();
  const zipFace = face(0.78, 0.78, (ctx, w, h) => {
    ctx.fillStyle = "#f4efe4";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#6b4226";
    ctx.fillRect(0, 0, w, h * 0.2);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = `800 ${h * 0.1}px ${MONO}`;
    ctx.fillText("ZIP", w / 2, h * 0.14);
    // Zipper down the middle: teeth either side of a central pull.
    ctx.fillStyle = "#2b2b2b";
    ctx.fillRect(w * 0.47, h * 0.24, w * 0.06, h * 0.62);
    ctx.fillStyle = "#d8cdb8";
    for (let i = 0; i < 8; i += 1) {
      ctx.fillRect(w * 0.38, h * (0.26 + i * 0.076), w * 0.08, h * 0.032);
      ctx.fillRect(w * 0.54, h * (0.29 + i * 0.076), w * 0.08, h * 0.032);
    }
    ctx.fillStyle = "#6b4226";
    ctx.font = `700 ${h * 0.042}px ${MONO}`;
    ctx.fillText(DELIVERABLE_FILES[3].file, w / 2, h * 0.93, w * 0.9);
  });
  const zipCube = box(
    0.66,
    0.66,
    0.66,
    [
      mat(0xe6ddcc, { roughness: 0.7 }),
      mat(0xe6ddcc, { roughness: 0.7 }),
      mat(0xe6ddcc),
      mat(0xe6ddcc),
      new THREE.MeshStandardMaterial({ map: zipFace, roughness: 0.55 }),
      mat(0xe6ddcc),
    ],
  );
  zipGroup.add(zipCube);
  zipGroup.position.set(-1.62, 1.46, 0.5);
  group.add(zipGroup);
  hotspots.push({ object: zipCube, id: "source" });

  // The required files, floating in a row above the ZIP: each shows its own extension.
  const files = REQUIRED_FILES.map((f, i) => {
    const sheet = fileSheet(f.chip, f.color, f.file, 0.28, 0.36);
    const holder = new THREE.Group();
    holder.add(sheet);
    holder.position.set(-2.18 + i * 0.44, 2.04 + (i % 2) * 0.17, 0.16 - i * 0.06);
    holder.rotation.y = (i - 2) * 0.16;
    holder.rotation.z = (i % 2 === 0 ? -1 : 1) * 0.05;
    group.add(holder);
    hotspots.push({ object: sheet, id: "source" });
    return { holder, y: holder.position.y };
  });

  // ── Bottom shelf: the repo and the badge ─────────────────────────────────
  const repo = fileSheet("GIT", "#1b2533", DELIVERABLE_FILES[4].file, 0.66, 0.84);
  const repoHolder = new THREE.Group();
  repoHolder.add(repo);
  repoHolder.position.set(0.42, 1.52, 0.36);
  group.add(repoHolder);
  hotspots.push({ object: repo, id: "repo" });

  const badgeTex = face(0.9, 0.9, (ctx, w, h) => {
    ctx.fillStyle = "#101820";
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#5fbf8f";
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.fillStyle = "#f3f5f8";
    ctx.textAlign = "center";
    ctx.font = `800 ${h * 0.34}px ${SANS}`;
    ctx.fillText(String(SCORE_AFTER), w / 2, h * 0.6);
    ctx.font = `600 ${h * 0.075}px ${MONO}`;
    ctx.fillStyle = C.mist;
    ctx.fillText("FUSE · SSDF", w / 2, h * 0.78);
    ctx.font = `500 ${h * 0.05}px ${MONO}`;
    ctx.fillText("/api/badge", w / 2, h * 0.88);
  });
  const badge = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 48),
    new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.4, metalness: 0.1 }),
  );
  const badgeRim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 10, 48), steel);
  const badgeHolder = new THREE.Group();
  badgeHolder.add(badge, badgeRim);
  badgeHolder.position.set(1.62, 1.5, 0.42);
  group.add(badgeHolder);
  hotspots.push({ object: badge, id: "badge" });

  const ready = label(T.ready, 1.4, 0.22, { size: 0.62, mono: true, weight: 700, color: "#5fbf8f" });
  ready.position.set(0, 3.75, 0.3);
  group.add(ready);

  // ── Binding the manual: five chapter leaves land, the cover closes, the book appears ──
  const bind = new THREE.Group();
  bind.position.set(-1.55, BOOK_Y, 0.06);
  const leaves = MANUAL_CHAPTERS.map((_, i) => {
    const leaf = box(0.6, 0.9, 0.016, mat(0xece6da, { roughness: 0.9 }));
    bind.add(leaf);
    return { leaf, i };
  });
  // Same cover art as the finished book, so the swap at the end is invisible.
  const bindFace = coverArt(T.deliverables[0], DELIVERABLE_FILES[0].kind, DELIVERABLE_FILES[0].file, KIND_TINT[0]);
  const covers = [0, 1].map((i) => {
    const paper = mat(0xece6da, { roughness: 0.7 });
    // Art on both faces, so the cover reads as the manual while it swings shut.
    const art = new THREE.MeshStandardMaterial({ map: bindFace, roughness: 0.5 });
    const cover = box(0.66, 0.95, 0.012, i === 0
      ? [paper, paper, paper, paper, art, art]
      : paper);
    cover.position.x = 0.33;
    // Hinged on the spine at the left edge, so the front cover swings shut like a real one.
    const pivot = new THREE.Group();
    pivot.position.set(-0.33, 0, i === 0 ? 0.26 : -0.082);
    pivot.add(cover);
    bind.add(pivot);
    return pivot;
  });
  group.add(bind);

  return {
    group,
    rest: 8,
    duration: 11,
    hotspots,
    update(time) {
      const t = loop(time, 11);
      locks.forEach(({ lock, shackle }, i) => {
        const open = ramp(t, 1 + i * 0.6, 1.4 + i * 0.6);
        shackle.position.y = 0.065 + open * 0.06;
        shackle.rotation.y = open * 1.4;
        fade(lock, 1 - ramp(t, 1.5 + i * 0.6, 1.9 + i * 0.6));
      });

      books.forEach((book, i) => {
        const lift = easeBack(ramp(t, 1.2 + i * 0.4, 1.8 + i * 0.4));
        book.position.y = BOOK_Y + lift * 0.06;
        book.rotation.y = -0.12 * (1 - lift) + Math.sin(time * 0.7 + i) * 0.02;
      });

      // The ZIP hovers and turns; its files float in an arc above it.
      const lift = ramp(t, 2.4, 3.2);
      zipGroup.position.y = 1.46 + Math.sin(time * 1.1) * 0.05;
      zipGroup.rotation.y = Math.sin(time * 0.45) * 0.45;
      files.forEach(({ holder, y }, i) => {
        holder.position.y = y + Math.sin(time * 1.3 + i * 1.1) * 0.035;
        holder.rotation.z = Math.sin(time * 0.9 + i) * 0.06;
        fade(holder, 0.6 + 0.4 * lift);
      });

      repoHolder.position.y = 1.52 + Math.sin(time * 0.9 + 1) * 0.03;
      badgeHolder.rotation.y = Math.sin(time * 0.6) * 0.12;
      badgeHolder.position.y = 1.5 + Math.sin(time * 1.2) * 0.03;
      fade(ready, ramp(t, 5.6, 6));

      // The manual is bound on its shelf: chapter leaves stack, the covers close, the book is there.
      leaves.forEach(({ leaf, i }) => {
        const k = easeInOut(ramp(t, 1.6 + i * 0.28, 2.4 + i * 0.28));
        leaf.visible = k > 0;
        leaf.position.set((1 - k) * 0.16, (1 - k) * 0.3, -0.04 + i * 0.016);
        leaf.rotation.set(0, (1 - k) * 0.45, (1 - k) * -0.1);
      });
      const close = easeInOut(ramp(t, 3.1, 3.9));
      covers[0].rotation.y = (1 - close) * -1.15;
      covers[0].position.z = lerp(0.26, 0.075, close);
      covers[1].position.z = -0.082;
      bind.visible = t > 1.5 && t < 4.1;
      books[0].visible = t > 4.05;
    },
  };
};
