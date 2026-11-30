import * as THREE from "three";
import { DATA_CLASS_KEYS, REQUIREMENT_IDS, STACK } from "../facts";
import { C, PRINT_INK, TEMPER } from "../palette";
import { MONO, SANS } from "../panels/kit";
import {
  type BuildExhibit,
  bounce,
  box,
  displayBoard,
  easeBack,
  easeInOut,
  edges,
  fade,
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

const TINT = TEMPER[0];
const GOLD = "#d9b45e";

/** The request splits into requirement cards that fly into a rack, then a trace beam runs down them. */
export const analisisLeft: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));

  // The printed register that comes out of this stage, on a board beside the plinth.
  const register = displayBoard(1.15, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#101820";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.055}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("REQ-SEC", w * 0.08, h * 0.105);
    REQUIREMENT_IDS.forEach((req, i) => {
      const y = h * (0.26 + i * 0.17);
      ctx.fillStyle = "#1b2533";
      ctx.font = `700 ${h * 0.05}px ${MONO}`;
      ctx.fillText(req.id, w * 0.08, y);
      ctx.fillStyle = "rgba(27,37,51,0.5)";
      ctx.font = `600 ${h * 0.04}px ${MONO}`;
      ctx.fillText(`NIST ${req.nist}`, w * 0.08, y + h * 0.06);
      ctx.fillStyle = "#5fbf8f";
      ctx.font = `800 ${h * 0.06}px ${SANS}`;
      ctx.fillText("✓", w * 0.86, y + h * 0.015);
      ctx.fillStyle = "rgba(27,37,51,0.12)";
      ctx.fillRect(w * 0.08, y + h * 0.085, w * 0.84, h * 0.008);
    });
  });
  group.add(register);
  group.add(plaque(title, null, TINT));

  const bubble = new THREE.Group();
  bubble.position.set(-1.45, 3.3, 0.2);
  bubble.add(box(2.1, 0.62, 0.08, mat(0x1a3d63, { roughness: 0.3 })));
  const prompt = label(`“${T.prompt}”`, 2.0, 0.5, { size: 0.32 });
  prompt.position.z = 0.05;
  bubble.add(prompt);
  group.add(bubble);

  const rack = box(0.08, 2.9, 0.5, mat(0x2b3f55, { metalness: 0.6, roughness: 0.3 }));
  rack.position.set(-0.55, 1.7, -0.2);
  group.add(rack);

  const cards = REQUIREMENT_IDS.map((req, i) => {
    const card = new THREE.Group();
    card.add(box(2.7, 0.5, 0.06, mat(0x14304f, { roughness: 0.35 })));
    const strip = box(0.06, 0.5, 0.07, lit(TINT, 0.2));
    strip.position.x = -1.35;
    card.add(strip);
    const id = label(req.id, 0.9, 0.2, { size: 0.7, color: GOLD, mono: true, align: "left" });
    id.position.set(-0.82, 0.12, 0.035);
    const text = label(T.requirements[i], 1.95, 0.24, { size: 0.62, align: "left" });
    text.position.set(-0.32, -0.11, 0.035);
    const nist = label(`NIST ${req.nist}`, 0.62, 0.17, { size: 0.55, mono: true, color: C.mist, border: "#9aa9b8" });
    nist.position.set(1.0, 0.11, 0.035);
    card.add(id, text, nist);
    group.add(card);
    return { card, strip: strip.material as THREE.MeshStandardMaterial };
  });

  const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.12), glow(TINT, 0.8));
  group.add(beam);
  const done = label("✓ 4 × REQ-SEC → NIST", 2.4, 0.26, { size: 0.6, color: "#5fbf8f", mono: true });
  done.position.set(0.8, 0.55, 0.5);
  group.add(done);

  return {
    group,
    rest: 9,
    duration: 12,
    update(time) {
      const t = loop(time, 12);
      const b = easeBack(ramp(t, 0.1, 0.9));
      bubble.scale.setScalar(Math.max(0.001, b));
      bubble.position.y = 3.3 + Math.sin(time * 1.4) * 0.04;

      cards.forEach(({ card, strip }, i) => {
        const k = ramp(t, 1.1 + i * 0.85, 2.1 + i * 0.85);
        const e = easeInOut(k);
        // Fly from the bubble along an arc into the rack.
        const tx = 0.9;
        const ty = 2.85 - i * 0.62;
        card.position.set(lerp(-1.45, tx, e), lerp(3.3, ty, e) + Math.sin(e * Math.PI) * 0.5, lerp(0.2, 0.05, e) + Math.sin(e * Math.PI) * 0.8);
        card.rotation.set(0, (1 - e) * -0.9, (1 - e) * 0.5);
        card.scale.setScalar(Math.max(0.001, lerp(0.15, 1, e)));
        card.visible = k > 0;
        strip.emissiveIntensity = 0.2 + 1.8 * ramp(t, 2.1 + i * 0.85, 2.4 + i * 0.85);
      });

      const sweep = ramp(t, 5.4, 7.2);
      beam.visible = sweep > 0 && sweep < 1;
      beam.position.set(0.9, lerp(3.2, 0.95, sweep), 0.12);
      fade(done, ramp(t, 7.2, 7.8));
    },
  };
};

/** Data drops into three glass bins; the PII bin gets locked; the stack chips rise. */
export const analisisRight: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));
  group.add(plaque(title, null, TINT));
  const tones = ["#9aa9b8", GOLD, "#e5484d"];

  const bins = DATA_CLASS_KEYS.map((key, i) => {
    const x = -1.6 + i * 1.6;
    const geometry = new THREE.BoxGeometry(1.3, 1.25, 1.1);
    const glass = new THREE.Mesh(
      geometry,
      new THREE.MeshPhysicalMaterial({ color: tones[i], transparent: true, opacity: 0.12, roughness: 0.1, metalness: 0, depthWrite: false }),
    );
    glass.position.set(x, 0.86, 0);
    const frame = edges(geometry, tones[i], 0.9);
    frame.position.copy(glass.position);
    const name = label(key.toUpperCase(), 1.3, 0.3, { size: 0.62, color: tones[i], mono: true, weight: 700 });
    name.position.set(x, 1.72, 0.1);
    group.add(glass, frame, name);

    const items = T.dataItems[i].map((text, j) => {
      const item = new THREE.Group();
      item.add(box(0.95, 0.34, 0.5, mat(0x1a3d63, { roughness: 0.4 })));
      const l = label(text, 0.9, 0.3, { size: 0.55 });
      l.position.z = 0.26;
      item.add(l);
      group.add(item);
      return { item, x, y: 0.43 + j * 0.38 };
    });
    return { items, x };
  });

  // Lock on the PII bin: a ring that closes and a shackle that drops.
  const lock = new THREE.Group();
  // Padlock resting on the plinth beside the PII bin, clear of the items.
  lock.position.set(2.3, 0.42, 0.55);
  const body = box(0.42, 0.34, 0.12, lit("#e5484d", 0.5));
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 24, Math.PI), mat(0xcfd8e3, { metalness: 0.9, roughness: 0.2 }));
  shackle.position.y = 0.17;
  lock.add(body, shackle);
  group.add(lock);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.025, 8, 64), glow("#e5484d", 0.8));
  ring.position.set(1.6, 2.08, 0);
  ring.rotation.x = Math.PI / 2;
  group.add(ring);

  const stackTitle = label(T.stack, 1.6, 0.2, { size: 0.6, color: C.mist, mono: true, align: "left" });
  stackTitle.position.set(-1.6, 2.55, 0.2);
  group.add(stackTitle);
  const chips = STACK.map((name, i) => {
    const chip = new THREE.Group();
    chip.add(box(1.0, 0.3, 0.1, mat(0x0a1931, { roughness: 0.3 })));
    const l = label(name, 0.95, 0.26, { size: 0.55, weight: 700 });
    l.position.z = 0.06;
    chip.add(l);
    chip.position.set(-1.65 + i * 1.1, 2.2, 0.2);
    group.add(chip);
    return chip;
  });

  return {
    group,
    rest: 9,
    duration: 11,
    update(time) {
      const t = loop(time, 11);
      bins.forEach(({ items }, i) => {
        items.forEach(({ item, x, y }, j) => {
          const k = ramp(t, 0.6 + i * 0.9 + j * 0.35, 1.5 + i * 0.9 + j * 0.35);
          item.visible = k > 0;
          item.position.set(x, lerp(4.2, y, bounce(k)), 0);
          item.rotation.z = (1 - k) * 0.6;
        });
      });
      const l = ramp(t, 4.2, 5);
      fade(lock, l);
      shackle.position.y = lerp(0.35, 0.17, easeBack(ramp(t, 4.6, 5.2)));
      fade(ring, l * (0.6 + 0.4 * Math.sin(time * 3)));
      ring.rotation.z = time * 0.6;
      ring.scale.setScalar(lerp(1.4, 1, easeInOut(l)));
      fade(stackTitle, ramp(t, 5.6, 6));
      chips.forEach((chip, i) => {
        const k = ramp(t, 5.8 + i * 0.3, 6.4 + i * 0.3);
        chip.visible = k > 0;
        chip.position.y = lerp(1.6, 2.2, easeBack(k));
        chip.rotation.x = (1 - k) * 1.2;
      });
    },
  };
};
