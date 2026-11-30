# Lorong Bukti v2 — Ruang per Tahap (desain)

Status: **draf, menunggu persetujuan** · Lokasi: tetap `/[lang]/lab/lorong` (noindex). Landing utama tidak disentuh.

## Maksud
Pengunjung berjalan melewati 5 tahap FUSE seperti di ruangan sungguhan, bisa maju dan mundur, dan di tiap tahap
menoleh ke kiri/kanan untuk melihat **apa yang benar-benar ia dapat** di tahap itu. Ilustrasi = keluaran produk
nyata (lihat "Sumber kebenaran"), bukan klaim pemasaran.

## Tujuan / bukan tujuan
- Tujuan: navigasi per tahap (maju/mundur), tengok kiri/kanan, 10 panel ilustrasi bergerak, buku manual yang bisa
  dibuka, ruangan terasa nyata (material, cahaya, plafon, lantai berkilap), desktop ≥1280px.
- Bukan tujuan: mobile, file video, dependency baru, data proyek asli user (semua ilustrasi adalah contoh statis),
  promosi ke `src/app/[lang]/page.tsx`.
- Anti-tujuan: ilustrasi yang menampilkan fitur yang tidak ada (mis. DOCX, "12 keluaran", wireframe terpisah).

## Pendekatan
| | Navigasi | Untung | Rugi |
|---|---|---|---|
| **A (dipilih)** | Scroll tetap jalan, tapi *snap* ke 5 stasiun; tombol Maju/Mundur + tombol ↑/↓ menggulir ke stasiun | Halaman tetap bisa digulir normal ke section bawah; satu sumber progres | Perlu snap yang tidak "melawan" Lenis |
| B | Satu layar, hanya tombol (scroll dibajak) | Kontrol penuh | Membajak wheel; menyebalkan, section bawah sulit dicapai |
| C | Bebas jalan (WASD) | Imersif | Mudah tersesat, berat, jauh dari tujuan "lihat hasil per tahap" |

Video = opsi **B** yang Anda pilih: animasi digambar real-time di `<canvas>` 2D → `CanvasTexture` di dinding.
Hanya panel stasiun aktif yang digambar ulang tiap frame; yang lain beku.

## Kontrol
- Maju/Mundur: tombol di bawah tengah, `↑`/`↓`, `PageUp`/`PageDown`, atau scroll (snap ke stasiun terdekat).
- Tengok: tombol `◀ Kiri` / `Kanan ▶`, tombol `←`/`→`, atau seret mouse. Kamera berputar ±68°, mendekat ke panel.
  Bergerak ke stasiun lain otomatis kembali menghadap depan.
- Buku (tahap 5): klik buku → terbuka; klik halaman kanan/kiri atau `←`/`→` saat buku fokus → balik halaman.
- Semua tombol punya label, fokus terlihat, `aria-live` mengumumkan tahap & sisi yang dilihat.
- `prefers-reduced-motion`: tanpa animasi kamera (lompat), panel menampilkan frame akhir.

## Ruangan "asli"
- Material: `MeshStandardMaterial` + environment `RoomEnvironment` (PMREM, bawaan three/examples, tanpa aset),
  tone mapping ACES. Lantai beton poles (roughness rendah → pantulan lampu), dinding panel akustik berongga dengan
  plint, plafon dengan lampu troffer berjarak (emissive), kolom struktural di tiap stasiun.
- Cahaya: 1 hemisphere + 1 lampu sorot per stasiun aktif (lampu stasiun lain redup). Tanpa shadow map.
- Gerbang = kusen baja dengan pita warna temper (warna data tetap dari `TEMPER`).
- Layar panel memakai `MeshBasicMaterial` (`toneMapped: false`) supaya terbaca seperti monitor menyala.
- Anggaran: < 150 draw call, 60fps di laptop iGPU, tanpa postprocessing.

## Isi panel (kiri / kanan) — dari kode produk
| Tahap | Kiri | Kanan |
|---|---|---|
| 1 Analisis | Kartu kebutuhan mengetik masuk `REQ-SEC-001…004` | Klasifikasi data (public / sensitive / PII) + chip stack rekomendasi |
| 2 Desain | **Video AI → hi-fi**: prompt diketik → rencana peran→halaman→rute → blok kerangka muncul → elemen terpasang satu per satu (navbar, hero, kartu, tombol) → warna & tipografi mengisi → layar hi-fi dalam bingkai desktop | Model ancaman STRIDE (tabel ancaman/dampak/mitigasi) + diagram arsitektur yang tergambar garis demi garis |
| 3 Pengembangan | Editor kode mengetik; pohon berkas `package.json`, `.env.example`, `README.md`, `.github/workflows/security.yml`, `.securesdlc/run.json` | Sebelum/sesudah anti-injeksi (query string → query berparameter) + preview sandbox |
| 4 Pengujian | **Video scan**: garis pindai menyapu kode, 4 alat jalan (Semgrep, Trivy, npm-audit, pip-audit), temuan muncul dengan severity | Skor 100 turun sesuai rumus nyata (−20/−10/−4/−1), perbaikan diterapkan → skor naik ke 91; jumlah critical/high/medium/low |
| 5 Serah terima | **Buku `MANUAL-BOOK` 3D yang bisa dibuka**: sampul + 5 bab asli (Overview, Project Structure, Getting Started, Security Notes, Deployment) | Rak keluaran: `ISO-27001-COMPLIANCE.pdf`, `TRACEABILITY-MATRIX.md`, `<nama>-<versi>.zip`, repo GitHub, lencana publik |

## Koreksi copy (wajib ikut)
- "12 keluaran" diganti keluaran nyata (**6**: Manual Book, laporan ISO, matriks keterlacakan, ZIP sumber, repo GitHub,
  lencana). `OUTPUTS`, beat 5, section "Hasil", dan `lorong.test.ts` ikut berubah; `analisa.md` diberi catatan koreksi.
- Desain disebut "layar HTML hi-fi langsung dari AI", bukan "wireframe".

## Sumber kebenaran
`src/lib/stages.ts`, `src/lib/scanner/{run,score}.ts`, `src/lib/docs.ts`, `src/lib/export-files.ts`,
`prisma/schema.prisma` (enum deliverable). Test baru mengunci: rumus skor panel = `scanner/score.ts`, judul bab buku =
`buildManualBook`, nama alat scan = `run.ts`.

## Struktur kode (keputusan pembangun)
- `lorong/scene.ts` → dipecah: `room.ts` (ruangan), `rig.ts` (kamera maju/mundur/tengok), `panels/*.ts` (satu
  file per tahap, tiap panel = fungsi `draw(ctx, t)`), `book.ts` (buku berengsel + raycast).
- `lorong-suite.tsx` → tambah kontrol, keyboard, `aria-live`, snap ScrollTrigger.

## Diserahkan ke pembangun
Timing animasi panel, tata letak persis tiap panel, warna aksen sekunder (dari palet `--fuse-*`).
