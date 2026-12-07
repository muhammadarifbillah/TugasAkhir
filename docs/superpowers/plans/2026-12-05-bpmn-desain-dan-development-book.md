# BPMN, checklist desain, dan Development Book — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: gunakan `subagent-driven-development` atau `executing-plans`. Langkah memakai checkbox (`- [ ]`).

**Goal:** Tahap 2 menghasilkan BPMN per proses dari requirement tahap 1, rencana desain menampilkan status hi-fi per halaman, dan tahap 5 menghasilkan satu buku pengembangan menyeluruh.

**Architecture:** Model mengembalikan proses terstruktur (`processes`), lalu `src/lib/bpmn.ts` membangun BPMN 2.0 XML + DI secara deterministik tanpa model menulis XML. Viewer memakai `bpmn-js` yang di-lazy-load. Development Book dibangun dari data proyek di `docs.ts` (bukan satu balasan AI), lalu diekspor sebagai Markdown/PDF lewat route dokumen yang sudah ada.

**Tech Stack:** Next.js 16, React 19, Prisma, Zod, Vitest, `bpmn-js`, `@react-pdf/renderer`.

**Spec:** `docs/superpowers/specs/2026-12-05-alur-studio-temuan-dan-dokumen-design.md`

## Global Constraints

- TDD untuk builder murni (`bpmn.ts`, status desain, buku).
- Jangan `npm run build` di root saat `next dev` aktif.
- Kunci kamus identik di `en.json` dan `id.json`.
- Frasa kepatuhan tetap "dipetakan ke ISO/IEC 27001:2022". Jangan tulis certified/patuh/dijamin/aman 100%.
- Jangan ubah logika/konkurensi pemindai Docker.
- `bpmn-js` hanya diimpor dinamis di komponen viewer.
- Stage hanya file yang tercantum; jangan sentuh WIP pemilik.

---

### Task 3.1 — Builder BPMN deterministik

**Files:**
- Create: `src/lib/bpmn.ts`
- Test: `src/lib/bpmn.test.ts`
- Modify: `package.json` (dependency `bpmn-js`)

- [ ] **Step 1: tulis tes yang gagal**

```ts
import { test } from "vitest";
import assert from "node:assert/strict";
import { buildBpmnXml } from "./bpmn";

const processes = [
  { name: "Checkout", description: "Buyer pays", steps: [
    { name: "Pilih produk", actor: "Pembeli" },
    { name: "Bayar", actor: "Pembeli" },
    { name: "Kirim", actor: "Admin" },
  ] },
];

test("builds one BPMN process with start, tasks and end", () => {
  const xml = buildBpmnXml(processes);
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<bpmn:process id="Process_1" name="Checkout"/);
  assert.match(xml, /<bpmn:startEvent id="StartEvent_1"/);
  assert.equal((xml.match(/<bpmn:task /g) ?? []).length, 3);
  assert.match(xml, /<bpmn:endEvent id="EndEvent_1"/);
  assert.match(xml, /<bpmndi:BPMNPlane bpmnElement="Process_1"/);
});

test("escapes XML and stays deterministic", () => {
  const a = buildBpmnXml([{ name: "A & B", steps: [{ name: "<x>" }] }]);
  assert.match(a, /A &amp; B/);
  assert.match(a, /&lt;x&gt;/);
  assert.equal(a, buildBpmnXml([{ name: "A & B", steps: [{ name: "<x>" }] }]));
});

test("empty input produces an empty diagram, not invalid XML", () => {
  const xml = buildBpmnXml([]);
  assert.match(xml, /<bpmn:definitions/);
  assert.doesNotMatch(xml, /<bpmn:process/);
});
```

- [ ] **Step 2: jalankan, pastikan gagal**

Run: `npx vitest run src/lib/bpmn.test.ts`
Expected: FAIL.

- [ ] **Step 3: install dependensi**

Run: `npm install bpmn-js`
Catat versi di `package.json` (jangan commit `node_modules`).

- [ ] **Step 4: implementasi**

`src/lib/bpmn.ts`:

```ts
import { z } from "zod";

export const processSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  steps: z.array(z.object({
    name: z.string().min(1).max(160),
    actor: z.string().max(80).optional(),
  })).min(1).max(40),
});
export type ProcessPlan = z.infer<typeof processSchema>;

const esc = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
   .replaceAll('"', "&quot;");

export function buildBpmnXml(processes: ProcessPlan[]): string {
  const defs = processes.map((p, pi) => {
    const id = `Process_${pi + 1}`;
    const nodes: string[] = [];
    const shapes: string[] = [];
    const edges: string[] = [];
    const x0 = 160, y0 = 200, gap = 140;
    let x = x0;
    const startId = `StartEvent_${pi + 1}`;
    nodes.push(`<bpmn:startEvent id="${startId}" name="${esc(p.name)}" />`);
    shapes.push(`<bpmndi:BPMNShape id="${startId}_di" bpmnElement="${startId}"><dc:Bounds x="${x}" y="${y0 + 20}" width="36" height="36" /></bpmndi:BPMNShape>`);
    const ids = [startId];
    x += gap;
    p.steps.forEach((s, si) => {
      const tid = `Task_${pi + 1}_${si + 1}`;
      const label = s.actor ? `${s.actor}: ${s.name}` : s.name;
      nodes.push(`<bpmn:task id="${tid}" name="${esc(label)}" />`);
      shapes.push(`<bpmndi:BPMNShape id="${tid}_di" bpmnElement="${tid}"><dc:Bounds x="${x}" y="${y0}" width="100" height="80" /></bpmndi:BPMNShape>`);
      ids.push(tid);
      x += gap;
    });
    const endId = `EndEvent_${pi + 1}`;
    nodes.push(`<bpmn:endEvent id="${endId}" />`);
    shapes.push(`<bpmndi:BPMNShape id="${endId}_di" bpmnElement="${endId}"><dc:Bounds x="${x}" y="${y0 + 20}" width="36" height="36" /></bpmndi:BPMNShape>`);
    ids.push(endId);
    for (let i = 0; i < ids.length - 1; i++) {
      const fid = `Flow_${pi + 1}_${i + 1}`;
      const sx = x0 + i * gap + (i === 0 ? 36 : 100);
      const tx = x0 + (i + 1) * gap;
      nodes.push(`<bpmn:sequenceFlow id="${fid}" sourceRef="${ids[i]}" targetRef="${ids[i + 1]}" />`);
      edges.push(`<bpmndi:BPMNEdge id="${fid}_di" bpmnElement="${fid}"><di:waypoint x="${sx}" y="${y0 + 40}" /><di:waypoint x="${tx}" y="${y0 + 40}" /></bpmndi:BPMNEdge>`);
    }
    return { id, name: p.name, nodes: nodes.join(""), shapes: shapes.join(""), edges: edges.join("") };
  });

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="Definitions_1" targetNamespace="http://fuse.local/bpmn">`,
    ...defs.map((d) => `<bpmn:process id="${d.id}" name="${esc(d.name)}" isExecutable="false">${d.nodes}</bpmn:process>`),
    defs.length === 0 ? "" : `<bpmndi:BPMNDiagram id="BPMNDiagram_1"><bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="${defs[0].id}">${defs.map((d) => d.shapes + d.edges).join("")}</bpmndi:BPMNPlane></bpmndi:BPMNDiagram>`,
    `</bpmn:definitions>`,
  ].join("");
}
```

Sederhanakan bagian `defs` bila perlu; yang penting bentuk XML dan DI benar. Batas v1: alur linear, tanpa gateway/lane — catat satu komentar `shortcut:`.

- [ ] **Step 5: jalankan tes**

Run: `npx vitest run src/lib/bpmn.test.ts`
Expected: PASS.

- [ ] **Step 6: commit**

```bash
git add package.json package-lock.json src/lib/bpmn.ts src/lib/bpmn.test.ts
git commit -m "feat(design): build deterministic BPMN 2.0 from process data"
```

---

### Task 3.2 — AI tahap 2 mengeluarkan proses, dan disimpan

**Files:**
- Modify: `src/lib/stages.ts` (template `design`)
- Modify: `src/lib/ai/result.ts` (`stageResultSchema`, persist, steps)
- Modify: `src/lib/stages.test.ts`

- [ ] **Step 1: tes**

```ts
test("design asks for one BPMN process per business process", () => {
  const prompt = getStageDefinition("design").systemPromptTemplate;
  assert.match(prompt, /"processes"/);
  assert.match(prompt, /Analysis|requirements/i);
});
```

- [ ] **Step 2: implementasi prompt**

Di template `design`, tambah instruksi:

```
Business processes: derive one entry of "processes" for every end-to-end business
process implied by the Analysis requirements (checkout, registration, reporting, …).
Shape: { "name": string, "description": string, "steps": [{ "name": string, "actor": string }] }.
Steps must be concrete and ordered; actor is the role that performs the step.
Never output BPMN XML yourself.
```

Tambahkan `"processes"` ke daftar key `stage_result`.

- [ ] **Step 3: skema dan persist**

Di `stageResultSchema`: `processes: z.array(processSchema).optional()` (impor dari `@/lib/bpmn`).
Di `persistStageResult`: `if (stageCode === "design" && result.processes) stageKnowledge.processes = result.processes;`
Di `stepsTouchedByResult` case `design`: `if (arr(r.processes)) add("diagram");`

- [ ] **Step 4: jalankan tes**

Run: `npx vitest run src/lib/stages.test.ts src/lib/bpmn.test.ts`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/stages.ts src/lib/ai/result.ts src/lib/stages.test.ts
git commit -m "feat(design): generate one BPMN process per business process"
```

---

### Task 3.3 — Viewer BPMN di hasil tahap 2

**Files:**
- Create: `src/components/studio/bpmn-viewer.tsx`
- Create: `src/types/bpmn-js.d.ts`
- Modify: `src/app/[lang]/studio/[projectId]/[stage]/page.tsx` (prop `designProcesses`)
- Modify: `src/components/studio/studio-workspace.tsx` (state + prop)
- Modify: `src/components/studio/step-results.tsx` (case `diagram`)
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

- [ ] **Step 1: deklarasi tipe**

`src/types/bpmn-js.d.ts`:

```ts
declare module "bpmn-js/lib/NavigatedViewer" {
  export default class NavigatedViewer {
    constructor(options: { container: HTMLElement });
    importXML(xml: string): Promise<unknown>;
    destroy(): void;
  }
}
```

- [ ] **Step 2: komponen viewer**

```tsx
"use client";
import { useEffect, useRef } from "react";
import "bpmn-js/dist/assets/diagram-js.css";
import "bpmn-js/dist/assets/bpmn-js.css";

export function BpmnViewer({ xml, height = 260 }: { xml: string; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let viewer: { destroy(): void } | null = null;
    let cancelled = false;
    void (async () => {
      const { default: NavigatedViewer } = await import("bpmn-js/lib/NavigatedViewer");
      if (cancelled || !ref.current) return;
      viewer = new NavigatedViewer({ container: ref.current });
      await viewer.importXML(xml);
    })();
    return () => { cancelled = true; viewer?.destroy(); };
  }, [xml]);
  return <div ref={ref} style={{ height }} className="w-full overflow-hidden rounded-lg border bg-background" />;
}
```

- [ ] **Step 3: data dari server**

Di `page.tsx`, baca `globalSpec.design.processes` (array) dan kirim `designProcesses`. Di `studio-workspace.tsx`, tambah prop/state `processes` dengan pola `useSyncedState` seperti `diagrams`, lalu masukkan ke `StepResultContext`.

- [ ] **Step 4: render + unduh**

Di `step-results.tsx` case `diagram`: bila `ctx.processes.length > 0`, tampilkan satu kartu visual per proses berisi `<BpmnViewer xml={buildBpmnXml([p])} />` dan tombol unduh:

```ts
const blob = new Blob([buildBpmnXml([p])], { type: "application/bpmn+xml" });
```

Nama file `${slug(p.name)}.bpmn`. Bila kosong, pertahankan tampilan Mermaid lama.

- [ ] **Step 5: kamus**

`bpmnTitle`, `bpmnDownload`, `bpmnEmpty`, `bpmnHelp`.

- [ ] **Step 6: verifikasi**

Run: `npx tsc --noEmit` dan `npx vitest run src/lib/bpmn.test.ts`.
Manual: buka tahap 2 hasil, pastikan diagram tampil dan `.bpmn` bisa diunduh.

- [ ] **Step 7: commit**

```bash
git add src/components/studio/bpmn-viewer.tsx src/types/bpmn-js.d.ts "src/app/[lang]/studio/[projectId]/[stage]/page.tsx" src/components/studio/studio-workspace.tsx src/components/studio/step-results.tsx src/dictionaries/en.json src/dictionaries/id.json
git commit -m "feat(design): render and download BPMN per process"
```

---

### Task 3.4 — Status hi-fi per role dan halaman

**Files:**
- Modify: `src/lib/design.ts` (helper status)
- Test: `src/lib/design.test.ts`
- Modify: `src/components/studio/design-studio-dialog.tsx`
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

- [ ] **Step 1: tes**

```ts
test("planPageStatus marks only pages with a saved screen as done", () => {
  const plan = { version: 2, roles: [
    { id: "r1", name: "Buyer", pages: [
      { id: "p1", name: "Home", route: "/" },
      { id: "p2", name: "Cart", route: "/cart" },
    ] },
  ] };
  const screens = [{ id: "s1", name: "Home", device: "desktop" as const, html: "<p>x</p>", planKey: "r1.p1", planVersion: 2 }];
  const out = planPageStatus(plan, screens);
  assert.equal(out[0].pages[0].done, true);
  assert.equal(out[0].pages[1].done, false);
});
```

- [ ] **Step 2: implementasi helper**

```ts
export interface PlanPageStatus extends DesignPlanPage {
  done: boolean;
  stale: boolean;
  screenId: string | null;
}

export function planPageStatus(
  plan: DesignPlan,
  screens: DesignScreen[],
): (Omit<DesignPlanRole, "pages"> & { pages: PlanPageStatus[] })[] {
  return plan.roles.map((role) => ({
    ...role,
    pages: role.pages.map((page) => {
      const screen = screens.find((s) => s.planKey === planPageKey(role.id, page.id));
      return {
        ...page,
        done: Boolean(screen),
        stale: Boolean(screen && (screen.planVersion ?? 0) < plan.version),
        screenId: screen?.id ?? null,
      };
    }),
  }));
}
```

Ekspor tipe `DesignScreen` sudah ada di file yang sama.

- [ ] **Step 3: tampilkan di sidebar**

Di `design-studio-dialog.tsx`, saat `activeRoleId !== GENERAL` dan bukan mode edit, render daftar halaman di bawah tombol role: checkbox `checked={page.done}` `disabled` (status baca-saja), nama halaman, `HelpTip` berisi `page.description` (atau `labels.pageNoDescription`), badge `labels.stale` bila stale, dan tombol kecil `labels.generatePage` bila `!done` yang memanggil `generate({ role, planKey, planPages: [halaman itu] })`.

Klik role tetap mengganti `activeRoleId`; daftar hanya muncul untuk role aktif.

- [ ] **Step 4: checkbox di kartu desain**

Di kartu `visible.map`, tambah di header:

```tsx
<Checkbox checked disabled aria-label={labels.hifiDone} className="size-3.5" />
```

Hanya untuk kartu yang punya `planKey` (bagian dari rencana) dan sudah tersimpan. Tooltip `labels.hifiDone`.

- [ ] **Step 5: kamus**

`hifiDone`, `hifiMissing`, `generatePage`, `pageNoDescription`, `planPageHelp`.

- [ ] **Step 6: jalankan tes**

Run: `npx vitest run src/lib/design.test.ts`
Expected: PASS.

- [ ] **Step 7: commit**

```bash
git add src/lib/design.ts src/lib/design.test.ts src/components/studio/design-studio-dialog.tsx src/dictionaries/en.json src/dictionaries/id.json
git commit -m "feat(design): show hi-fi status per role and page"
```

---

### Task 3.5 — Development Book (Markdown)

**Files:**
- Modify: `src/lib/docs.ts` (`buildDevelopmentBook`)
- Test: `src/lib/docs.test.ts`

- [ ] **Step 1: tes**

```ts
const projectFixture = {
  name: "Demo",
  description: "Toko online",
  template: "e-commerce",
  scopeRequirements: "Checkout",
  uiPreferences: "",
  outputLanguage: "id",
  currentVersion: "v1.0",
  status: "in_progress",
  globalSpec: { analysis: { summary: "Demo", recommendedStack: { framework: "Next.js" }, securityRequirements: ["Hash"], dataClassification: ["PII"], roles: ["Buyer"] } },
  projectStages: [],
  requirements: [],
} as unknown as Parameters<typeof buildDevelopmentBook>[0];

test("development book covers every stage and avoids compliance claims", () => {
  const book = buildDevelopmentBook(projectFixture);
  for (const heading of ["Project Brief", "Analysis", "Design", "Development", "Testing", "Traceability", "Deployment", "Limitations"]) {
    assert.match(book, new RegExp(`## ${heading}`));
  }
  assert.doesNotMatch(book, /certified|100% secure|fully compliant/i);
});
```

Impor `buildDevelopmentBook` di baris import `./docs`. Bila tipe `ProjectWithData` menuntut field lain, lengkapi fixture sampai `tsc` lulus; jangan mengubah tipe hanya untuk tes.

- [ ] **Step 2: implementasi**

`buildDevelopmentBook(project)` mengikuti pola `buildManualBook`: `documentControl`, `revisionHistory`, `contents`, lalu bagian:

- **Project Brief** — `description`, `template`, `scopeRequirements`, `uiPreferences`, `outputLanguage`.
- **Analysis** — `analysis.summary`, `recommendedStack`, `securityRequirements`, `dataClassification`, `roles`.
- **Design** — `design.uiPlan` per role/halaman, `design.processes` (nama + langkah), jumlah `threatModel`.
- **Development** — daftar file `codeArtifacts` (path + baris).
- **Testing** — `testing.scanScore`, jumlah temuan, tools run/skipped dari `globalSpec.testing.scan`.
- **Traceability** — `buildTraceabilityRows(project.requirements)` sebagai tabel (req, NIST, status).
- **Deployment** — pakai `deploymentSection(project)` yang sudah ada.
- **Limitations** — teks tetap: dokumen dihasilkan dari data proyek, bukan sertifikasi; pemetaan konsep ke ISO/IEC 27001:2022.

Semua nilai dibaca defensif (bisa kosong). Tidak memanggil AI.

- [ ] **Step 3: jalankan tes**

Run: `npx vitest run src/lib/docs.test.ts`
Expected: PASS.

- [ ] **Step 4: commit**

```bash
git add src/lib/docs.ts src/lib/docs.test.ts
git commit -m "feat(docs): build a full development book from project data"
```

---

### Task 3.6 — Ekspor dan unduhan Development Book

**Files:**
- Modify: `src/app/api/export/doc/route.ts`
- Modify: `src/lib/pdf.tsx` (`buildDevelopmentBookPdf`, `developmentBookPdfBuffer`)
- Modify: `src/lib/export-files.ts` (`docs/DEVELOPMENT-BOOK.md`, docs index)
- Modify: `src/components/studio/deliverables-panel.tsx`
- Modify: `src/lib/docs.ts` (`buildDocsIndex`)
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

- [ ] **Step 1: route menerima `type=development`**

- Validasi: `type` boleh `manual|iso|traceability|development`.
- `format=pdf` untuk development memakai `developmentBookPdfBuffer`.
- Nama file: `DEVELOPMENT-BOOK.md` / `DEVELOPMENT-BOOK.pdf`.
- `ensureDeliverable` tipe: tambah `development_book_md | development_book_pdf` ke union.
- Audit `GENERATE_DELIVERABLE` dengan `type: development_book_*`.

- [ ] **Step 2: PDF**

Di `pdf.tsx`, buat `buildDevelopmentBookPdf` dengan pola `buildManualBookPdf`: `Cover kind="Development Book"`, Document Control, Revision History, Contents, lalu satu `Page` per bagian dengan `Text style={styles.h2}` + paragraf dari fungsi pembantu yang membaca data proyek. Tidak perlu tabel rumit; daftar file boleh teks monospace.

- [ ] **Step 3: ZIP dan indeks**

Di `export-files.ts`: `files["docs/DEVELOPMENT-BOOK.md"] = buildDevelopmentBook(project);`
Di `buildDocsIndex`: tambah baris tautan `DEVELOPMENT-BOOK.md`.

- [ ] **Step 4: panel tahap 5**

Di `deliverables-panel.tsx`, tambah kartu "Development Book" dengan dua tautan unduh:

```
/api/export/doc?projectId=...&type=development&format=md
/api/export/doc?projectId=...&type=development&format=pdf
```

Kamus: `developmentBook`, `developmentBookDesc`, `downloadMd`, `downloadPdf` (pakai yang sudah ada bila tersedia).

- [ ] **Step 5: verifikasi**

Run: `npx vitest run src/lib/docs.test.ts`.
Manual: proyek lengkap → unduh MD dan PDF, cek 8 bagian ada, tidak ada klaim kepatuhan.

- [ ] **Step 6: commit**

```bash
git add src/app/api/export/doc/route.ts src/lib/pdf.tsx src/lib/export-files.ts src/components/studio/deliverables-panel.tsx src/lib/docs.ts src/dictionaries/en.json src/dictionaries/id.json
git commit -m "feat(handover): export the development book as md, pdf and zip"
```

---

## Verifikasi penutup

- [ ] `npm run verify` lulus.
- [ ] Tahap 2: setiap proses bisnis requirement punya BPMN sendiri; file `.bpmn` valid dibuka di bpmn-js.
- [ ] Rencana desain: role → halaman dengan checkbox status dan penjelasan; kartu hi-fi menampilkan status.
- [ ] Tahap 5: Development Book lengkap 8 bagian dan bisa diunduh MD/PDF.
- [ ] Tidak ada klaim sertifikasi/patuh di dokumen mana pun.
