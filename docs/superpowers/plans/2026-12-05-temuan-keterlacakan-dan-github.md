# Temuan, keterlacakan, dan GitHub — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: gunakan `subagent-driven-development` atau `executing-plans`. Langkah memakai checkbox (`- [ ]`).

**Goal:** Temuan pemindai dan matriks keterlacakan punya aksi perbaiki yang benar-benar menghasilkan patch dan bisa diverifikasi; tahap 5 tidak lagi menampilkan keduanya; koneksi GitHub pindah ke awal.

**Architecture:** Satu route `POST /api/projects/[id]/fix` menghasilkan patch tervalidasi tanpa menulis file. Dialog patch memakai Monaco yang sudah ada, lalu "Terapkan" memanggil `/api/artifacts/apply` (sudah membuat snapshot dan menandai link `implemented`). Sesudah apply, temuan memicu pindai ulang; matriks dimuat ulang dan baris yang belum terbukti tetap belum terverifikasi.

**Tech Stack:** Next.js 16, React 19, Prisma, Zod, Vitest, Octokit, Monaco.

**Spec:** `docs/superpowers/specs/2026-12-05-alur-studio-temuan-dan-dokumen-design.md`

## Global Constraints

- TDD untuk fungsi murni; route diverifikasi manual + `npm run verify`.
- Jangan `npm run build` di root saat `next dev` aktif.
- Kunci kamus identik di `en.json` dan `id.json`.
- Frasa kepatuhan tetap "dipetakan ke ISO/IEC 27001:2022".
- Jangan ubah logika/konkurensi pemindai Docker (cukup panggil route scan yang ada).
- Stage hanya file yang tercantum; jangan sentuh WIP pemilik.
- Route baru: CSRF → auth → rate limit → kepemilikan → audit.

---

### Task 2.1 — Tab panel per tahap

**Files:**
- Create: `src/lib/panel-tabs.ts`
- Test: `src/lib/panel-tabs.test.ts`
- Modify: `src/components/studio/studio-right-panel.tsx`

- [ ] **Step 1: tulis tes yang gagal**

```ts
import { test } from "vitest";
import assert from "node:assert/strict";
import { panelTabsFor } from "./panel-tabs";

test("only testing has scan findings and traceability", () => {
  assert.deepEqual(panelTabsFor("testing"), ["score", "findings", "recommendations", "compliance", "traceability"]);
  assert.deepEqual(panelTabsFor("handover"), ["score", "recommendations", "compliance"]);
  assert.deepEqual(panelTabsFor("analysis"), ["score", "recommendations", "compliance"]);
});
```

- [ ] **Step 2: jalankan, pastikan gagal**

Run: `npx vitest run src/lib/panel-tabs.test.ts`
Expected: FAIL.

- [ ] **Step 3: implementasi**

```ts
export type PanelTab = "score" | "findings" | "recommendations" | "compliance" | "traceability";

export function panelTabsFor(stageCode: string): PanelTab[] {
  const base: PanelTab[] = ["score", "recommendations", "compliance"];
  if (stageCode === "testing") return ["score", "findings", "recommendations", "compliance", "traceability"];
  return base;
}
```

Di `studio-right-panel.tsx`: impor tipe/fungsi, hapus `PANEL_TABS` konstan, pakai `const tabs = panelTabsFor(props.stage.code)`. Tambah `tab === "recommendations"` yang merender `RecommendationList` (pindahkan blok rekomendasi dari `FindingsSection`). `FindingsSection` hanya berisi `SecurityScanPanel` + error. `panelTabLabel` tambah label `recommendations` (pakai `dict.studio.recommendations`).

- [ ] **Step 4: jaga tab aktif tetap valid**

Di `studio-workspace.tsx`, setiap `stage.code` berubah: `if (!panelTabsFor(stage.code).includes(panelTab)) setPanelTab("score")`. Tambah efek kecil atau lakukan saat stage berubah.

- [ ] **Step 5: jalankan tes**

Run: `npx vitest run src/lib/panel-tabs.test.ts`
Expected: PASS.

- [ ] **Step 6: commit**

```bash
git add src/lib/panel-tabs.ts src/lib/panel-tabs.test.ts src/components/studio/studio-right-panel.tsx src/components/studio/studio-workspace.tsx
git commit -m "feat(studio): separate scan findings from AI recommendations"
```

---

### Task 2.2 — Patch builder yang tervalidasi

**Files:**
- Create: `src/lib/fix-prompt.ts`
- Test: `src/lib/fix-prompt.test.ts`

- [ ] **Step 1: tulis tes**

```ts
import { test } from "vitest";
import assert from "node:assert/strict";
import { buildFixPrompt, parseFixPatch } from "./fix-prompt";

test("finding prompt names the location and asks for one file", () => {
  const p = buildFixPrompt({
    kind: "finding",
    title: "SQL injection",
    detail: "Unsanitised query",
    filePath: "src/app/api/x/route.ts",
    line: 42,
    artifacts: { "src/app/api/x/route.ts": "export const a = 1;" },
  });
  assert.match(p, /src\/app\/api\/x\/route\.ts/);
  assert.match(p, /42/);
  assert.match(p, /ONE file/);
});

test("parseFixPatch rejects unknown files and traversal", () => {
  const artifacts = { "src/a.ts": "x" };
  assert.equal(parseFixPatch('{"file":"../etc/passwd","content":"x"}', artifacts), null);
  assert.equal(parseFixPatch('{"file":"src/missing.ts","content":"x"}', artifacts), null);
  assert.deepEqual(parseFixPatch('{"file":"src/a.ts","content":"y"}', artifacts), { file: "src/a.ts", content: "y", explanation: "" });
});
```

- [ ] **Step 2: jalankan, pastikan gagal**

Run: `npx vitest run src/lib/fix-prompt.test.ts`
Expected: FAIL.

- [ ] **Step 3: implementasi**

`src/lib/fix-prompt.ts`:

```ts
import { validateArtifactPath } from "@/lib/artifact-paths";

export function buildFixPrompt(input: {
  kind: "finding" | "requirement";
  title: string;
  detail: string;
  filePath?: string | null;
  line?: number | null;
  artifacts: Record<string, string>;
}): string {
  const files = Object.keys(input.artifacts).map((f) => `- ${f}`).join("\n");
  return [
    `Fix this ${input.kind} in the generated project.`,
    `Title: ${input.title}`,
    `Details: ${input.detail}`,
    input.filePath ? `Location: ${input.filePath}${input.line ? `:${input.line}` : ""}` : "",
    "Return ONLY JSON: {\"file\": string, \"content\": string, \"explanation\": string}.",
    "Change exactly ONE file. \"content\" must be the complete new file, not a diff.",
    "The file must be one of the existing project files:",
    files,
  ].filter(Boolean).join("\n");
}

export function parseFixPatch(
  text: string,
  artifacts: Record<string, string>,
): { file: string; content: string; explanation: string } | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let raw: unknown;
  try { raw = JSON.parse(text.slice(start, end + 1)); } catch { return null; }
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  const file = typeof v.file === "string" ? v.file.trim() : "";
  const content = typeof v.content === "string" ? v.content : "";
  if (!file || !content) return null;
  if (validateArtifactPath(file) !== null) return null;
  if (!Object.prototype.hasOwnProperty.call(artifacts, file)) return null;
  return { file, content, explanation: typeof v.explanation === "string" ? v.explanation : "" };
}
```

- [ ] **Step 4: jalankan tes**

Run: `npx vitest run src/lib/fix-prompt.test.ts`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/fix-prompt.ts src/lib/fix-prompt.test.ts
git commit -m "feat(fixes): build and validate one-file repair patches"
```

---

### Task 2.3 — Route perbaikan AI

**Files:**
- Create: `src/app/api/projects/[id]/fix/route.ts`

- [ ] **Step 1: implementasi route**

Body:

```ts
const bodySchema = z.object({
  projectStageId: z.string().min(1),
  kind: z.enum(["finding", "requirement"]),
  targetId: z.string().min(1),
});
```

Alur: CSRF; auth; `rateLimited("fix:"+userId, 20, 60_000)`; muat project (kepemilikan); `loadStageGuard`; ambil `codeArtifacts` dari `globalSpec`; untuk `finding` ambil `SecurityFinding` (harus `projectId` sama), untuk `requirement` ambil `SecurityRequirement`.

Bangun prompt dengan `buildFixPrompt`, panggil `resolveUserModel` + `generateText` (temperature ≤ 0.2, `maxOutputTokens` 8192, timeout 120s), `recordAiUsage({ source: "fix" })` — tambahkan `"fix"` ke union `source` di `src/lib/ai/usage.ts`. `parseFixPatch`; bila null → `400 { error: "The model did not return a usable patch." }`. Audit `UPDATE_PROJECT` `{ part: "fix", kind, targetId }`. Respons:

```json
{ "ok": true, "file": "src/a.ts", "content": "...", "explanation": "..." }
```

Jangan menulis ke DB.

- [ ] **Step 2: cek jalur error**

- Tanpa model: `classifyProviderError` mengembalikan kode yang sama seperti route lain.
- File target hilang dari artifacts: 400 dengan pesan, bukan menimpa.

- [ ] **Step 3: verifikasi manual**

Jalankan `npx tsc --noEmit`.

- [ ] **Step 4: commit**

```bash
git add "src/app/api/projects/[id]/fix/route.ts"
git commit -m "feat(api): generate a validated repair patch"
```

---

### Task 2.4 — Dialog patch untuk temuan

**Files:**
- Create: `src/components/studio/fix-patch-dialog.tsx`
- Modify: `src/components/studio/security-scan-panel.tsx` (ganti `onFixWithAi` dengan `onFixFinding`)
- Modify: `src/components/studio/studio-right-panel.tsx`, `src/components/studio/studio-workspace.tsx`
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

- [ ] **Step 1: komponen dialog**

`FixPatchDialog` menerima `{ open, onClose, projectId, projectStageId, target: {kind, id, title}, onApplied }`. Saat open: `POST /api/projects/${projectId}/fix`, tampilkan `Loader2`. Sesudah dapat patch: tampilkan `explanation`, editor Monaco (`FileEditor` dengan `language={inferLanguage(file)}`, `value`, `onChange`), dan tombol Terapkan/Batal.

Terapkan: `POST /api/artifacts/apply` dengan `{ projectStageId, file, content }`, lalu `onApplied(file)` dan tutup. Error ditampilkan di dalam dialog.

- [ ] **Step 2: ganti tombol temuan**

Di `security-scan-panel.tsx`, `onFixWithAi` → `onFixFinding(finding)`; tombol "Perbaiki" membuka dialog (bukan mengisi composer). "Perbaiki semua" tetap memakai prompt composer (batched, satu pesan) dan diberi label berbeda.

- [ ] **Step 3: sambungkan di workspace**

State: `fixTarget`, `fixAll`. `onApplied`: untuk temuan, panggil `rescan` yang sudah ada (`runScan`) lalu `router.refresh()`; tampilkan toast "Patch diterapkan. Pindai ulang untuk memverifikasi."

- [ ] **Step 4: kamus**

`fixDialogTitle`, `fixGenerating`, `fixApply`, `fixCancel`, `fixApplied`, `fixApplyHint`, `fixNoPatch`.

- [ ] **Step 5: verifikasi**

`npx tsc --noEmit`; jalankan dev di port 3001 milik pemilik? Jangan ganggu. Cukup typecheck + tes.

- [ ] **Step 6: commit**

```bash
git add src/components/studio/fix-patch-dialog.tsx src/components/studio/security-scan-panel.tsx src/components/studio/studio-right-panel.tsx src/components/studio/studio-workspace.tsx src/dictionaries/en.json src/dictionaries/id.json
git commit -m "feat(studio): apply scanner fixes through an editable patch dialog"
```

---

### Task 2.5 — Matriks punya aksi perbaiki dan status jujur

**Files:**
- Modify: `src/app/api/projects/[id]/traceability/route.ts` (tambah `requirementId`, `verified`)
- Modify: `src/components/studio/traceability-panel.tsx`
- Modify: `src/lib/docs.ts` + `src/lib/docs.test.ts` (tes status)
- Reuse: `FixPatchDialog`

- [ ] **Step 1: tes status**

Tambahkan di `src/lib/docs.test.ts`:

```ts
test("verified is never inferred from a user-applied flag alone", () => {
  const rows = buildTraceabilityRows([
    { reqId: "REQ-1", text: "x", nistControl: null, links: [
      { filePath: "a.ts", stageCode: "development", status: "implemented", recommendation: { isApplied: true, nistControl: null } },
    ] },
  ]);
  assert.equal(rows[0].status, "Implemented");
});
```

- [ ] **Step 2: route mengirim id dan bukti**

Di map rows: `requirementId: project.requirements[i]?.id`, `verified: project.requirements[i]?.links.some((l) => l.status === "verified") && Boolean(scanInfo && !scanInfo.stale)`.

Perluas `TraceRowData` di panel.

- [ ] **Step 3: tombol perbaiki per baris**

Baris dengan `status !== "Implemented"` atau `verified === false` menampilkan tombol "Perbaiki" (label kamus `fixRequirement`). Klik membuka `FixPatchDialog` dengan `kind: "requirement"`, `targetId: requirementId`. `onApplied` → muat ulang baris (`reloadKey`) + tampilkan hint "Pindai ulang untuk memverifikasi".

- [ ] **Step 4: badge Verified terpisah**

Tampilkan badge `traceVerified` hanya saat `row.verified`. Status tetap Implemented/Partial/Gap/Issue. Jangan menulis "terverifikasi" untuk baris tanpa scan baru.

- [ ] **Step 5: jalankan tes**

Run: `npx vitest run src/lib/docs.test.ts`
Expected: PASS.

- [ ] **Step 6: commit**

```bash
git add "src/app/api/projects/[id]/traceability/route.ts" src/components/studio/traceability-panel.tsx src/lib/docs.ts src/lib/docs.test.ts src/dictionaries/en.json src/dictionaries/id.json
git commit -m "feat(traceability): fix requirements from the matrix with honest status"
```

---

### Task 2.6 — Scan tidak menandai link yang belum diterapkan

**Files:**
- Create: `src/lib/trace-status.ts`
- Test: `src/lib/trace-status.test.ts`
- Modify: `src/app/api/projects/[id]/scan/route.ts` (blok 130–155)

- [ ] **Step 1: tes**

```ts
import { test } from "vitest";
import assert from "node:assert/strict";
import { scanStatusForLinks } from "./trace-status";

test("only applied links can become verified or issue", () => {
  assert.equal(scanStatusForLinks([{ status: "recommended", applied: false }], true), "recommended");
  assert.equal(scanStatusForLinks([{ status: "implemented", applied: true }], true), "issue");
  assert.equal(scanStatusForLinks([{ status: "implemented", applied: true }], false), "verified");
});
```

- [ ] **Step 2: implementasi**

```ts
export function scanStatusForLinks(
  links: { status: string; applied: boolean }[],
  hasIssue: boolean,
): string {
  if (links.length === 0) return "recommended";
  const applied = links.filter((l) => l.applied || l.status === "implemented");
  if (applied.length === 0) return "recommended";
  return hasIssue ? "issue" : "verified";
}
```

- [ ] **Step 3: pakai di scan route**

Ganti `updateMany` buta dengan loop per requirement: muat links + recommendation `isApplied`, hitung `hasIssue` dari `issueTasks.has(task)`, lalu update **hanya links dengan `recommendation.isApplied === true`** (link tanpa rekomendasi tidak diubah). Ini memperbaiki status optimistis.

- [ ] **Step 4: jalankan tes**

Run: `npx vitest run src/lib/trace-status.test.ts src/lib/docs.test.ts`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/trace-status.ts src/lib/trace-status.test.ts "src/app/api/projects/[id]/scan/route.ts"
git commit -m "fix(scan): only verify requirement links that were actually applied"
```

---

### Task 2.7 — GitHub di awal, bukan tahap 5

**Files:**
- Modify: `src/app/api/user/github/route.ts` (tambah GET + POST PAT)
- Modify: `src/components/new-project-dialog.tsx`
- Modify: `src/components/studio/deliverables-panel.tsx`
- Modify: `src/lib/api-schemas.ts` + test
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

- [ ] **Step 1: skema PAT + tes**

```ts
export const githubPatSchema = z.object({
  pat: z.string().trim().min(20).max(200),
});
```

Tes di `api-schemas.test.ts`: menolak string pendek, menerima token panjang.

- [ ] **Step 2: route user/github**

`GET`: kembalikan `{ connected, username, avatarUrl }` (tanpa token). `POST`: CSRF, auth, rate limit, validasi, `new Octokit({ auth: pat }).request("GET /user")`, simpan `githubAccessTokenEncrypted: encryptSecret(pat)`, `githubUsername`, `githubAvatarUrl`, audit. Error 401 dari GitHub → 400 "Token tidak valid".

- [ ] **Step 3: form proyek**

Di `new-project-dialog.tsx`, bagian opsional "Hubungkan GitHub (opsional)" berisi Input PAT (`type="password"`, `autoComplete="off"`). Setelah `POST /api/projects` sukses dan PAT terisi, panggil `POST /api/user/github`. Bila gagal, tetap buka proyek dan tampilkan peringatan (proyek tidak dibatalkan).

- [ ] **Step 4: panel tahap 5 tanpa PAT**

Hapus state/input `pat` dari `deliverables-panel.tsx`. Tampilkan status koneksi (props `githubUsername` dari page server) + tautan "Atur di Pengaturan" bila belum terhubung. Tombol push memakai token tersimpan; route push yang ada sudah mendukung.

- [ ] **Step 5: kamus**

`githubConnectTitle`, `githubPat`, `githubPatHint`, `githubConnectedAs`, `githubNotConnected`, `githubManage`, `githubPatInvalid`.

- [ ] **Step 6: verifikasi + commit**

Run: `npx vitest run src/lib/api-schemas.test.ts` dan `npx tsc --noEmit`.

```bash
git add "src/app/api/user/github/route.ts" src/components/new-project-dialog.tsx src/components/studio/deliverables-panel.tsx src/lib/api-schemas.ts src/lib/api-schemas.test.ts src/dictionaries/en.json src/dictionaries/id.json
git commit -m "feat(github): connect an optional repo token when creating a project"
```

---

## Verifikasi penutup

- [ ] `npm run verify` lulus.
- [ ] Tahap 4: tab Temuan hanya hasil pemindai; Rekomendasi terpisah; Keterlacakan punya tombol perbaiki.
- [ ] Tahap 5: tidak ada tab Temuan/Keterlacakan; push tidak meminta PAT.
- [ ] Tahap 5 tetap bisa mengunduh matriks keterlacakan sebagai dokumen (tanpa aksi perbaikan).
- [ ] Apply patch membuat snapshot dan link `implemented`; rescan hanya memverifikasi link yang applied.
