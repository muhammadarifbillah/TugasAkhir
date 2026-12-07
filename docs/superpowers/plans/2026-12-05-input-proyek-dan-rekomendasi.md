# Input proyek dan rekomendasi tahap 1 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: gunakan `subagent-driven-development` atau `executing-plans`. Langkah memakai checkbox (`- [ ]`).

**Goal:** Brief yang diisi saat membuat proyek benar-benar menjadi acuan analisis tahap 1, dan rekomendasi AI bisa diedit user sebelum diterapkan.

**Architecture:** Brief sudah tersimpan di `Project` dan sudah disuntikkan `composeSystemPrompt`, tetapi template tahap 1 belum memuat `{{SCOPE_REQUIREMENTS}}`. Analisis awal dijalankan sekali lewat `after()` seperti `recommendStackForProject`. Edit rekomendasi memakai PATCH yang sudah ada dengan field opsional tambahan; patch kode tetap diedit di Monaco sebelum `/api/artifacts/apply`.

**Tech Stack:** Next.js 16, React 19, Prisma, Zod, Vitest, Monaco.

**Spec:** `docs/superpowers/specs/2026-12-05-alur-studio-temuan-dan-dokumen-design.md`

## Global Constraints

- TDD: tes gagal dulu, implementasi minimal, tes lulus.
- Jangan `npm run build` di root saat `next dev` aktif. Verifikasi: `npm run verify`.
- String UI baru wajib ada di `src/dictionaries/en.json` dan `src/dictionaries/id.json`, kunci identik.
- Frasa kepatuhan tetap "dipetakan ke ISO/IEC 27001:2022". Jangan tulis certified/patuh/dijamin/aman 100%.
- Jangan ubah logika/konkurensi pemindai Docker.
- Stage hanya file yang tercantum. Jangan commit WIP pemilik.
- Route baru: `validateCsrfRequest` → `auth()` → `rateLimited` → cek kepemilikan → `writeAudit`.

---

### Task 1.1 — Brief masuk ke prompt tahap 1

**Files:**
- Modify: `src/lib/stages.ts` (template `analysis`, sekitar baris 39–70)
- Test: `src/lib/stages.test.ts`

- [ ] **Step 1: tulis tes yang gagal**

Tambahkan di `src/lib/stages.test.ts`:

```ts
test("analysis prompt carries the project brief and UI preferences", () => {
  const prompt = getStageDefinition("analysis").systemPromptTemplate;
  assert.match(prompt, /\{\{SCOPE_REQUIREMENTS\}\}/);
  assert.match(prompt, /\{\{UI_PREFERENCES\}\}/);
});
```

- [ ] **Step 2: jalankan, pastikan gagal**

Run: `npx vitest run src/lib/stages.test.ts`
Expected: FAIL karena `{{SCOPE_REQUIREMENTS}}` belum ada.

- [ ] **Step 3: implementasi**

Di template `analysis`, setelah baris `Project template ... {{TEMPLATE}}`, tambah:

```
Scope & requirements from the project brief (authoritative): {{SCOPE_REQUIREMENTS}}
Desired website appearance (colors, layout, pages, references): {{UI_PREFERENCES}}
```

Hapus baris `Desired website appearance ...` yang lama supaya tidak duplikat.

- [ ] **Step 4: jalankan tes**

Run: `npx vitest run src/lib/stages.test.ts`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/stages.ts src/lib/stages.test.ts
git commit -m "feat(stage1): feed the project brief into the analysis prompt"
```

---

### Task 1.2 — Analisis awal sekali setelah proyek dibuat

**Files:**
- Create: `src/lib/ai/auto-analysis.ts`
- Modify: `src/app/api/projects/route.ts` (blok `after(...)`, baris 82–87)
- Test: `src/lib/ai/auto-analysis.test.ts`

- [ ] **Step 1: tulis tes yang gagal**

`src/lib/ai/auto-analysis.test.ts`:

```ts
import { test } from "vitest";
import assert from "node:assert/strict";
import { initialAnalysisPrompt, needsInitialAnalysis } from "./auto-analysis";

test("skips when analysis already has content", () => {
  assert.equal(needsInitialAnalysis({ analysis: { summary: "x" } }, 0), false);
});

test("skips when the stage already has messages", () => {
  assert.equal(needsInitialAnalysis({}, 2), false);
});

test("runs on a fresh project", () => {
  assert.equal(needsInitialAnalysis({}, 0), true);
});

test("prompt carries brief, scope and UI preferences", () => {
  const p = initialAnalysisPrompt({
    name: "Toko",
    description: "Toko online",
    scopeRequirements: "Checkout, admin, laporan",
    uiPreferences: "Hijau gelap",
  });
  assert.match(p, /Toko online/);
  assert.match(p, /Checkout, admin, laporan/);
  assert.match(p, /Hijau gelap/);
  assert.match(p, /stage_result/);
});
```

- [ ] **Step 2: jalankan, pastikan gagal**

Run: `npx vitest run src/lib/ai/auto-analysis.test.ts`
Expected: FAIL (modul belum ada).

- [ ] **Step 3: implementasi**

Buat `src/lib/ai/auto-analysis.ts`:

```ts
import { prisma } from "@/lib/prisma";
import { runStageTurn } from "@/lib/ai/engine";
import { NoModelConfiguredError } from "@/lib/ai/resolve-model";

export function needsInitialAnalysis(globalSpec: unknown, messageCount: number): boolean {
  const spec = (globalSpec as Record<string, unknown> | null) ?? {};
  const analysis = (spec.analysis as Record<string, unknown> | null) ?? {};
  const summary = typeof analysis.summary === "string" ? analysis.summary.trim() : "";
  return summary.length === 0 && messageCount === 0;
}

export function initialAnalysisPrompt(project: {
  name: string;
  description: string | null;
  scopeRequirements: string | null;
  uiPreferences: string | null;
}): string {
  return [
    `Create the Stage 1 (Analysis & Requirements) result for "${project.name}".`,
    project.description ? `Description: ${project.description}` : "",
    project.scopeRequirements ? `Scope & requirements from the brief:\n${project.scopeRequirements}` : "",
    project.uiPreferences ? `UI preferences:\n${project.uiPreferences}` : "",
    "Fill scope, stack, security, data and at least 3 recommendations, and end with the stage_result JSON block.",
  ].filter(Boolean).join("\n\n");
}

/** One-shot analysis right after creation. Never throws into project creation. */
export async function runInitialAnalysis(projectId: string): Promise<void> {
  try {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { projectStages: { where: { stage: { code: "analysis" } }, include: { stage: true } } },
    });
    if (!project) return;
    const stage = project.projectStages[0];
    if (!stage) return;
    const messageCount = await prisma.message.count({
      where: { chat: { projectStageId: stage.id } },
    });
    if (!needsInitialAnalysis(project.globalSpec, messageCount)) return;

    await runStageTurn({
      userId: project.userId,
      projectId: project.id,
      projectStageId: stage.id,
      userPrompt: initialAnalysisPrompt(project),
    });
  } catch (err) {
    if (err instanceof NoModelConfiguredError) return;
    console.warn("[ai/auto-analysis]", err instanceof Error ? err.message : err);
  }
}
```

Catatan: verifikasi bentuk relasi `chat`/`messages` pada `ProjectStage` sebelum menulis query; kalau tidak ada, ganti hitungan pesan dengan `prisma.message.count({ where: { chat: { projectStageId: stage.id } } })`.

- [ ] **Step 4: panggil dari route pembuatan proyek**

Ganti isi `after(...)` di `src/app/api/projects/route.ts`:

```ts
after(async () => {
  await recommendStackForProject(project.id);
  await runInitialAnalysis(project.id);
});
```

Tambahkan import `runInitialAnalysis`.

- [ ] **Step 5: jalankan tes**

Run: `npx vitest run src/lib/ai/auto-analysis.test.ts src/lib/api-schemas.test.ts`
Expected: PASS.

- [ ] **Step 6: commit**

```bash
git add src/lib/ai/auto-analysis.ts src/lib/ai/auto-analysis.test.ts src/app/api/projects/route.ts
git commit -m "feat(stage1): run one analysis pass from the project brief"
```

---

### Task 1.3 — PATCH rekomendasi menerima editan konten

**Files:**
- Modify: `src/lib/api-schemas.ts` (tambah `updateRecommendationSchema`)
- Modify: `src/app/api/recommendations/[id]/route.ts`
- Test: `src/lib/api-schemas.test.ts`

- [ ] **Step 1: tulis tes yang gagal**

```ts
test("updateRecommendationSchema accepts content edits and rejects empty payloads", () => {
  assert.equal(updateRecommendationSchema.safeParse({}).success, false);
  const ok = updateRecommendationSchema.safeParse({
    title: "Judul baru",
    content: "Isi baru",
    suggestedCode: "const a = 1;",
  });
  assert.equal(ok.success, true);
  assert.equal(updateRecommendationSchema.safeParse({ content: "x".repeat(20_001) }).success, false);
});
```

- [ ] **Step 2: jalankan, pastikan gagal**

Run: `npx vitest run src/lib/api-schemas.test.ts`
Expected: FAIL (belum diekspor).

- [ ] **Step 3: implementasi skema**

Di `src/lib/api-schemas.ts`:

```ts
export const updateRecommendationSchema = z
  .object({
    isApplied: z.boolean().optional(),
    title: z.string().trim().min(1).max(200).optional(),
    content: z.string().trim().min(1).max(20_000).optional(),
    suggestedCode: z.string().max(200_000).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "No fields to update" });
```

- [ ] **Step 4: pakai di route**

Ganti `bodySchema` lokal dengan `updateRecommendationSchema`, dan kirim hanya field yang ada:

```ts
const data: Record<string, unknown> = {};
if (parsed.data.isApplied !== undefined) data.isApplied = parsed.data.isApplied;
if (parsed.data.title !== undefined) data.title = parsed.data.title;
if (parsed.data.content !== undefined) data.content = parsed.data.content;
if (parsed.data.suggestedCode !== undefined) data.suggestedCode = parsed.data.suggestedCode;
await prisma.aiRecommendation.update({ where: { id }, data });
```

Respons mengembalikan field yang diperbarui.

- [ ] **Step 5: jalankan tes**

Run: `npx vitest run src/lib/api-schemas.test.ts`
Expected: PASS.

- [ ] **Step 6: commit**

```bash
git add src/lib/api-schemas.ts src/lib/api-schemas.test.ts "src/app/api/recommendations/[id]/route.ts"
git commit -m "feat(recommendations): allow editing title, content and patch"
```

---

### Task 1.4 — Kartu rekomendasi bisa diedit di studio

**Files:**
- Modify: `src/components/studio/studio-views.tsx` (`RecommendationCard`, sekitar baris 700+)
- Modify: `src/components/studio/studio-right-panel.tsx` (teruskan `onEdit`)
- Modify: `src/components/studio/studio-workspace.tsx` (fungsi `saveRecommendationEdit`)
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

- [ ] **Step 1: tambah kunci kamus**

`en`: `editRecommendation`, `editTitle`, `editContent`, `editCode`, `saveEdit`, `cancelEdit`, `editSaved`
`id`: padanan Indonesia dengan kunci sama.

- [ ] **Step 2: state edit di kartu**

Di `RecommendationCard`, tambah `const [editing, setEditing] = useState(false)` dan tombol pensil (`aria-label={dict.studio.editRecommendation}`) di samping badge. Saat `editing`, render:

- `Input` untuk `title`
- `Textarea` untuk `content`
- `Textarea` monospace untuk `suggestedCode` bila `rec.suggestedCode` ada
- tombol Simpan / Batal

Simpan memanggil prop `onEdit(rec, { title, content, suggestedCode })`.

- [ ] **Step 3: sambungkan ke API**

Di `studio-workspace.tsx`:

```ts
async function saveRecommendationEdit(
  rec: RecommendationRow,
  patch: { title?: string; content?: string; suggestedCode?: string },
) {
  const res = await csrfFetch(`/api/recommendations/${rec.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) { setAreaError("findings", dict.studio.requestFailed); return; }
  setRecommendations((rs) => rs.map((r) => (r.id === rec.id ? { ...r, ...patch } : r)));
}
```

Teruskan lewat `StudioRightPanel` (`onEditRecommendation`) ke `RecommendationList` → `RecommendationCard`.

- [ ] **Step 4: cek tipe dan tes**

Run: `npx tsc --noEmit` lalu `npx vitest run src/lib/api-schemas.test.ts`
Expected: tidak ada error tipe baru; tes PASS.

- [ ] **Step 5: commit**

```bash
git add src/components/studio/studio-views.tsx src/components/studio/studio-right-panel.tsx src/components/studio/studio-workspace.tsx src/dictionaries/en.json src/dictionaries/id.json
git commit -m "feat(studio): edit AI recommendations before applying"
```

---

### Task 1.5 — Patch perbaikan bisa diedit sebelum diterapkan

**Files:**
- Modify: `src/components/studio/studio-workspace.tsx` (`applyFix`, blok `editorOverride`, sekitar baris 836 dan 1982)
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

- [ ] **Step 1: state draf patch**

Tambah `const [fixDraft, setFixDraft] = useState<string>("")`. Di `startAutoFix(rec)`, isi `setFixDraft(rec.suggestedCode ?? "")`. Setiap `setActiveFix(...)` baru harus mengisi `fixDraft`.

- [ ] **Step 2: editor diff memakai draf**

Di blok `editorOverride` ganti `modified={activeFix.suggestedCode}` menjadi `modified={fixDraft}` dan beri `onChange` pada editor (MonacoDiff sudah menerima? jika belum, tambah prop `onChangeModified?: (v: string) => void` di `code-editor.tsx` dan teruskan ke `DiffEditor` `onMount` → `modified.onDidChangeModelContent`).

- [ ] **Step 3: apply memakai draf**

`applyFix` mengirim `content: fixDraft` (bukan `rec.suggestedCode`) ke `/api/artifacts/apply`, lalu menyimpan `suggestedCode: fixDraft` ke rekomendasi lewat PATCH supaya riwayat sesuai yang diterapkan.

- [ ] **Step 4: cek manual + tes regresi**

Run: `npx vitest run src/lib/stages.test.ts src/lib/api-schemas.test.ts`
Manual: buka tahap Development, klik perbaiki pada rekomendasi, ubah satu baris, Terapkan, pastikan file berubah dan diff hilang.

- [ ] **Step 5: commit**

```bash
git add src/components/studio/studio-workspace.tsx src/components/studio/code-editor.tsx src/dictionaries/en.json src/dictionaries/id.json
git commit -m "feat(studio): edit a fix patch before applying it"
```

---

## Verifikasi penutup

- [ ] `npm run verify` lulus.
- [ ] Proyek baru tanpa model: brief tetap tersimpan, studio tidak error, tidak ada pesan analisis.
- [ ] Proyek baru dengan model: tahap 1 terisi sekali, brief terlihat di prompt (cek audit/log usage source `stage`).
- [ ] Edit rekomendasi tersimpan setelah reload.
