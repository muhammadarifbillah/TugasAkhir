# Berkas Bab I dan Bukti Sitasi

Seluruh sitasi memakai **artikel jurnal nasional Indonesia** terbitan 2023–2025.

## Berkas utama

| Berkas | Isi |
|---|---|
| `../Laporan-TA-FUSE.docx` | Berkas laporan dari template resmi; judul dan Bab I (1.1–1.3) terisi + Daftar Pustaka IEEE, sub bab 1.4 dan Bab II–V masih template |
| `../Lampiran-Bukti-Sitasi-BAB-I.docx` | 10 bukti sitasi: screenshot, kutipan asli, parafrase, sitasi IEEE |
| `referensi-fuse.ris` | Berkas impor Zotero untuk 10 referensi |
| `screenshots-id/` | Screenshot bukti (sorotan kuning pada bagian yang disitasi) |
| `pdf-id/` | PDF sumber jurnal Indonesia |
| `build_docs.py` | Membangun ulang lampiran bukti + RIS |
| `zotero_import.py` | Mengisi koleksi Zotero `FUSE - Bab I` dari berkas RIS |

## Rekap sitasi

| No | Sumber | Tahun | Halaman bukti | Jurnal |
|---|---|---|---|---|
| 1 | Pane & Kasmawi, SSDLC pada website UMKM | 2025 | 3892 | JUTIN 8(4) |
| 2 | Erizo, AI-augmented code generation | 2025 | 19 | JAFOTIK 3(1) |
| 3 | Saragih dkk., secure code + OWASP ZAP | 2023 | 28 | Jurnal Times 12(1) |
| 4 | Raazi dkk., vulnerability assessment | 2023 | 2 | JINTECH 4(1) |
| 5 | Mu'min dkk., pengujian kerentanan OWASP ZAP | 2025 | 36 | RESTIA 3(1) |
| 6 | Rahmawati & Susetyo, analisis kode statis SonarQube | 2023 | 90 | IT-Explore 2(2) |
| 7 | Aziz dkk., secure code review | 2025 | 1807 | IJEECS 39(3) |
| 8 | Utomo dkk., pemindaian kerentanan Docker (Trivy/Grype) | 2025 | 2122 | Jurnal Algoritma 22(2) |
| 9 | Arumdiya & Rudianto, ISO 27001:2022 | 2025 | 143 | Jurnal PETISI 6(2) |
| 10 | Nurbojatmiko dkk., ISO 27001 SLR | 2025 | 484 | SinkrOn 9(1) |

## Zotero

Koleksi **FUSE - Bab I** berisi 10 entri di atas. Entri lama (jurnal internasional) sudah dihapus dari koleksi.

Berkas `screenshots/` dan `pdf/` adalah sisa set referensi internasional sebelumnya dan tidak dipakai lagi.

## Regenerasi

```bash
python LaporanTA/bukti-sitasi/build_docs.py
python LaporanTA/bukti-sitasi/zotero_import.py   # Zotero harus tertutup
```

`Laporan-TA-FUSE.docx` sekarang diisi langsung di Word, jadi tidak ada skrip yang menimpa berkas itu. `build_docs.py` hanya membangun lampiran bukti dan berkas RIS. Screenshot tidak dibuat ulang; berkasnya sudah ada di `screenshots-id/`.
