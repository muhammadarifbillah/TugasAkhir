# Alur studio, temuan, dan dokumen — design

Tanggal: 2026-12-05

## Maksud

Merapikan alur studio agar input saat membuat proyek benar-benar dipakai, temuan
dan matriks keterlacakan punya aksi perbaikan yang bisa diverifikasi, dan tahap 5
hanya berisi dokumen serah-terima. Semua pemetaan tetap disebut "dipetakan ke
ISO/IEC 27001:2022"; tidak ada klaim sertifikasi.

## Tujuan

1. Brief yang diisi saat membuat proyek tersimpan, tampil di tahap 1, dan menjadi
   acuan analisis/rekomendasi AI tahap 1.
2. Rekomendasi AI dan patch perbaikan bisa diedit user sebelum diterapkan.
3. "Temuan" hanya berisi hasil pemindai. Klik perbaiki menghasilkan patch, user
   mengedit bila perlu, lalu apply dan pindai ulang untuk membuktikan hasilnya.
4. Matriks keterlacakan punya aksi perbaiki; verifikasinya selesai di tahap 4.
   Tahap 5 tidak menampilkan temuan maupun matriks.
5. Koneksi GitHub opsional dilakukan saat membuat proyek (atau di Pengaturan),
   bukan di tahap 5. Tahap 5 hanya mengirim kode ke repo yang sudah terhubung.
6. Tahap 2 menghasilkan BPMN untuk setiap proses bisnis yang berasal dari
   requirement tahap 1.
7. Rencana desain per role menampilkan checkbox status hi-fi + penjelasan tiap
   halaman; kartu desain yang sudah di-generate juga punya checkbox status.
8. Tahap 5 menghasilkan Development Book yang merangkum seluruh pengembangan.

## Non-tujuan

- Tidak mengubah isi/konkurensi pemindai Docker.
- Tidak menambah editor BPMN (hanya lihat + unduh `.bpmn`).
- Tidak mengubah skema matriks selain penambahan link saat apply perbaikan.
- Tidak mengklaim kepatuhan, sertifikasi, atau jaminan keamanan.
- Tidak menghapus Manual Book; Development Book adalah dokumen terpisah.

## Keputusan

1. **BPMN asli, bukan Mermaid.** AI mengeluarkan model proses terstruktur
   (`processes`), lalu kode membangun BPMN 2.0 XML + DI secara deterministik.
   Viewer memakai `bpmn-js` yang di-lazy-load; tersedia unduh `.bpmn`.
   Alternatif yang ditolak: Mermaid flowchart (bukan BPMN) dan XML karangan model
   (sering tidak valid).
2. **Fix dua langkah.** Klik perbaiki meminta patch dari AI, patch tampil di
   editor yang bisa diedit, lalu "Terapkan". Setelah apply, pindai ulang otomatis
   dan bandingkan temuan; untuk requirement, muat ulang matriks.
3. **Pemisahan tab.** Tab "Temuan" hanya berisi hasil pemindai dan hanya ada di
   tahap 4. Rekomendasi AI punya tab sendiri. Tab "Keterlacakan" hanya di tahap 4.
   Tahap 5 hanya skor/kepatuhan/rekomendasi rilis. Matriks keterlacakan tetap
   tersedia sebagai **dokumen unduhan** di tahap 5 (bukti serah-terima), tanpa
   tombol perbaikan.
4. **GitHub di awal.** Form buat proyek punya bagian opsional "Hubungkan GitHub"
   (PAT). Pengaturan user juga punya kartu yang sama untuk proyek lama. Tahap 5
   tidak lagi meminta PAT; hanya nama repo/visibilitas dan tombol push.
5. **Development Book deterministik.** Dibangun dari data proyek (brief, analisis,
   desain, pengembangan, pengujian, keterlacakan, deployment), bukan dari satu
   balasan AI, supaya lengkap dan bisa diulang.
6. **Checkbox desain adalah status.** Checked berarti halaman sudah punya mockup
   hi-fi tersimpan. Klik halaman memilih mockup; kalau belum ada, tombol generate
   untuk halaman itu. Checkbox tidak menghapus desain.
7. **Analisis tahap 1 otomatis sekali.** Setelah proyek dibuat, satu giliran
   analisis dijalankan di latar belakang memakai brief. Guard: lewati bila sudah
   ada pesan atau `analysis.summary`. Kegagalan model tidak menghapus brief.

## Dampak teknis

- Brief: `scopeRequirements` sudah tersimpan; yang kurang adalah pemakaian di
  prompt tahap 1 dan tampilan di studio.
- BPMN disimpan di `globalSpec.design.processes`; tidak perlu migrasi.
- Link requirement saat apply memakai `RequirementLink` yang sudah ada.
- Tab per tahap dihitung di komponen panel; tidak mengubah routing.
- `bpmn-js` adalah dependensi baru; hanya dimuat saat tab proses dibuka.

## Risiko

- Analisis otomatis memakai kuota AI saat proyek dibuat. Mitigasi: satu kali,
  guard idempoten, error ditampilkan tanpa memblokir studio.
- `bpmn-js` menambah ukuran bundle. Mitigasi: dynamic import khusus viewer.
- Patch AI bisa menyasar file yang tidak ada. Mitigasi: validasi terhadap
  `codeArtifacts`, tolakpath traversal dan konten melebihi batas.
- Proyek lama tanpa koneksi GitHub tetap bisa memakai ZIP; koneksi tersedia di
  Pengaturan, bukan dipaksa di tahap 5.

## Rencana implementasi

1. `docs/superpowers/plans/2026-12-05-input-proyek-dan-rekomendasi.md` — brief
   tahap 1, analisis awal, edit rekomendasi dan patch.
2. `docs/superpowers/plans/2026-12-05-temuan-keterlacakan-dan-github.md` — tab
   per tahap, alur perbaikan temuan/matriks, verifikasi jujur, GitHub di awal.
3. `docs/superpowers/plans/2026-12-05-bpmn-desain-dan-development-book.md` —
   BPMN tahap 2, status hi-fi, Development Book.

