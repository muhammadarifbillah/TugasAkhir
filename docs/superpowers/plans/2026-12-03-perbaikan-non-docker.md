# Perbaikan temuan non-Docker (A1–A16)

Rujukan: daftar temuan non-Docker yang sudah disetujui pemilik.
Dikerjakan di worktree `non-docker`, base `HEAD`. Tanpa dependensi baru, tanpa migrasi.

## Aturan

- Kamus `en.json` + `id.json`, key set identik.
- Klaim "dipetakan ke ISO/IEC 27001:2022", tanpa sertifikasi/patuh/aman 100%.
- TDD untuk logika murni; `npm run verify` hijau; tanpa `npm run build`, tanpa push.
- Ikuti gaya sekitar. Jangan sentuh `lib/runner/**`, `lib/scanner/**`, atau rute Docker.

## Batch A — gerbang & bukti

### A1. Status requirement tidak lagi dari klik "diterapkan"
- `src/lib/docs.ts`: `requirementStatus` berhenti memakai `recommendation.isApplied`; hanya
  `link.status` (`implemented` / `verified`) yang menandai `Implemented`.
- `src/app/api/artifacts/apply/route.ts`: setelah menulis file, tandai link yang
  `filePath`-nya sama dengan file yang diterapkan menjadi `implemented`
  (bukti nyata: file berubah).
- `src/lib/docs.test.ts`: ubah tes lama yang mengandalkan `isApplied`; tambah tes
  "isApplied saja tidak membuat Implemented" dan "link implemented tetap Implemented".

### A2. Audit kosong dihitung sebagai audit selesai
- `src/lib/stages.ts` `case "owasp"`:
  `Array.isArray(stage.findings) || typeof stage.scanScore === "number"`.
- Tes: `{ findings: [] }` memenuhi owasp; `{}` tidak.

### A3. Temuan berat terbuka memblokir tahap Testing
- `src/lib/stages.ts`: helper `openSevereFindings(stage)` menghitung temuan
  `high`/`critical` dari `stage.findings` **dan** `stage.scan.counts`.
- `case "remediation"`: terpenuhi hanya bila `fixedArtifacts` ada **dan**
  `openSevereFindings === 0`.
- Tes: temuan high di `findings` → gap; `scan.counts.critical > 0` → gap;
  keduanya nol + fixedArtifacts → terpenuhi.

### A4. Gerbang Development hanya membaca kode, bukan dokumentasi
- `src/lib/stages.ts`: helper `isCodeFile(path)` (ekstensi kode: ts/tsx/js/jsx/mjs/cjs/py/rb/php/go/java/kt/cs/rs/vue/svelte/html).
- `case "auth"`, `case "antiInjection"`, `case "secrets"`: pola hanya dicocokkan pada
  berkas kode. `case "scaffold"`: manifest saja, kecualikan `*.md`.
- Tes: `README.md` berisi "bcrypt prisma csrf session .env" + satu `App.tsx` tanpa kata kunci
  → ketiga langkah tetap belum terpenuhi; salin kata kunci ke `auth.ts` → terpenuhi.

### A5. Kunci tahap ditegakkan di API
- Berkas baru `src/lib/stage-guard.ts` (server):
  `loadStageGuard(projectStageId, userId)` → `null` bila bukan miliknya, selain itu
  `{ projectStage, blockingStage: string | null, completed: boolean }`.
  Aturan sama dengan halaman `[stage]/page.tsx`: pendahulu dianggap selesai bila
  `stageIsComplete(status, completionGaps(...))`.
- Pakai di `api/chat`, `api/chat/build`, `api/chat/plan`, `api/artifacts/apply`:
  - `blockingStage` → 409 `{ error: "Complete the previous stage first.", stage }`
  - (untuk rute tulis) `completed` → 409 `{ error: "This stage is completed. Start a revision to change it." }`
- Halaman `[stage]/page.tsx` boleh tetap memakai logikanya sendiri; jangan diubah
  kecuali untuk memakai helper yang sama tanpa mengubah perilaku.

### A6. Tahap selesai tidak bisa ditimpa
- `src/lib/ai/engine.ts` `runStageTurn` / `runBuildTurn` / `runPlanTurn`: tolak bila
  status `completed` (lempar `Error("STAGE_COMPLETED")`), rute memetakannya ke 409.
- Revisi tetap bisa: `api/revisions` sudah mengembalikan status tahap target ke `not_started`.

### A7. Bukti pindai bisa kedaluwarsa
- `src/lib/project-stats.ts`: `scanEvidence` mengembalikan `fingerprint: string | null`
  (dari `scan.codeFingerprint`).
- `api/projects/[id]/traceability/route.ts`: balas `scan.stale` = sidik jari pindai ≠
  `artifactsFingerprint(codeArtifacts)` saat ini.
- `traceability-panel.tsx`: bila `stale`, tampilkan `studio.traceStale` dan jangan
  tampilkan baris "terverifikasi".
- Tes: `scanEvidence` mengembalikan fingerprint; tidak ada perubahan bentuk lain.

### A8. `/api/artifacts/apply` memvalidasi path
- Tolak (400) bila `validateArtifactPath(file)` mengembalikan pesan, atau
  `content.length > MAX_ARTIFACT_BYTES`. Pakai `@/lib/artifact-paths`.

### A12. Finalisasi menuntut semua tahap selesai
- `api/projects/[id]/finalize/route.ts`: saat `finalized === true`, hitung gap tiap tahap
  (status + `completionGaps`); bila ada yang belum → 409
  `{ error: "Finish every stage before finalizing.", stages: [...] }`.
- `finalized === false` tetap bebas.

### A13. Langkah "export" Handover menghitung deliverable sejak tahap dimulai
- `src/lib/stages.ts`: helper `countDeliverablesSince(dates, startedAt)` + tes
  (null `startedAt` → 0; hanya yang `>= startedAt`).
- `StepCheckContext.deliverableCount` tetap namanya, tetapi pemanggil mengisinya dengan
  hasil helper untuk tahap yang dicek. Perbarui 3 pemanggil:
  `[stage]/page.tsx`, `studio/[projectId]/page.tsx`, `api/stages/complete/route.ts`,
  dan `stage-guard.ts`.

### A14. Gerbang Design menuntut ERD (atau diagram auth)
- `case "schema"`: `databaseSchema` tidak kosong **dan** (`erdDiagram` atau
  `authFlowDiagram` tidak kosong). Tes: hanya databaseSchema → gap.
- Catatan untuk laporan: tahap desain lama tanpa ERD akan terbuka kembali; ini disengaja.

## Batch B — jalur tulis & UI

### A9. AI bisa menghapus berkas
- `StageResult` (`src/lib/ai/result.ts`): tambah `deletedFiles?: string[]`, divalidasi
  `validateArtifactPath`.
- `persistStageResult`: hapus entri tersebut dari `codeArtifacts` sebelum digabung.
- Template prompt tahap `development` (`src/lib/stages.ts`): satu kalimat — bila sebuah
  berkas harus dihapus, sebutkan di `deletedFiles` (jangan dikosongkan isinya).
- Tes: penghapusan menghilangkan entri, path tidak aman ditolak.

### A10. Requirement berlebih dibersihkan
- `src/lib/ai/result.ts`: helper murni `surplusRequirementIds(existingReqIds, count)`
  (hanya `REQ-SEC-###` dengan indeks >= count) + tes.
- Saat menulis hasil Analisis: hapus baris surplus yang **belum punya link**
  (`links: { none: {} }`).

### A11. Daftar temuan model diberi label
- `step-results.tsx`: judul temuan dari model memakai `studio.modelFindingsNote`
  ("Usulan audit model — bukan hasil pemindai").
- Key baru `studio.modelFindingsNote`.

### A15. Label finalisasi
- Key baru `studio.finalizeProject`, `studio.unfinalizeProject`; ganti pemakaian
  `markFixed`/`unmarkFixed` pada tombol dan toast finalisasi di `studio-workspace.tsx`.

### A16. Guardrail prompt di rute build & plan
- `api/chat/build` dan `api/chat/plan`: tolak 422 bila `scanPromptInjection` menemukan sinyal,
  pesan sama dengan `api/chat`.

## Verifikasi

`npm run verify` (typecheck, lint, kamus, vitest) setelah tiap batch.
