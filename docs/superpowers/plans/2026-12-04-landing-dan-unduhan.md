# Landing dan struktur unduhan resmi

Tanggal: 2026-12-04

## Tujuan

1. Hilangkan error hydration `FuseLockup` (cache `.next` basi, bukan bug komponen).
2. Rapikan landing sesuai permintaan pemilik:
   - hapus section rak template (`#rak`),
   - hapus buku "Dibawa pulang" karena isinya sudah terwakili daftar 6 keluaran yang dapat diunduh,
   - setiap buku yang tersisa menjelaskan komponennya dengan bahasa pengguna,
   - ganti ketiga screenshot studio dengan tangkapan terbaru,
   - hapus teks "skor keamanan terverifikasi",
   - ganti judul dan penjelasan hero,
   - hapus bagian "Yang tidak kami janjikan"/batasan, sisakan FAQ.
3. Buat setiap unduhan (Manual Book, laporan ISO, matriks ketertelusuran, README/ZIP, PDF) berstruktur resmi: kendali dokumen, riwayat revisi, daftar isi, ruang lingkup, persetujuan, dan pernyataan batasan.

## Batasan

- Pemetaan tetap disebut "dipetakan ke ISO/IEC 27001:2022"; tidak ada klaim sertifikasi/patuh/terjamin.
- Semua string UI ada di `en.json` dan `id.json` dengan set kunci sama.
- Tidak ada `npm run build` di working copy root; verifikasi lewat `npm run verify` dan dev server.
- Bagian Docker tidak disentuh.

## Langkah

1. `src/app/[lang]/page.tsx`: buang `TemplateShelf`, buang kartu batasan, `#faq`.
2. `src/components/landing/books/*`: sisakan 6 buku studio, tambah `explain`, satu rak.
3. `src/components/landing/lorong/copy.ts`: hero baru (ID/EN).
4. `src/dictionaries/{en,id}.json`: kunci baru/hapus, caption screenshot baru, label nav FAQ.
5. `src/lib/docs.ts`, `src/lib/pdf.tsx`, `src/lib/export-files.ts`: struktur dokumen resmi.
6. `public/landing/*.jpg`: tangkapan studio terbaru.
7. Perbarui tes yang memaku IA/daftar buku/hero, lalu `npm run verify`.
