/**
 * Structured inspection records for every clickable 3D physical object and deliverable podium
 * across the 5 Secure SDLC gallery stations (Left = Action, Right = Output).
 * Zero coffee examples and zero em dashes anywhere in copy.
 */
import type { Lang } from "./copy";

export const ARTIFACT_IDS = ["manual", "iso", "matrix", "source", "repo", "badge"] as const;
export type ArtifactId = (typeof ARTIFACT_IDS)[number];

export const HOTSPOT_IDS = [
  "s1-brief-console",
  "s1-substep-tower",
  "s1-compliance-prism",
  "s1-req-rack",
  "s1-pii-vault",
  "s1-stack-console",
  "s1-spec-ledger",
  "s2-ui-plan",
  "s2-design-monitor",
  "s2-diagram-table",
  "s2-token-foundry",
  "s2-arch-nodes",
  "s2-trust-gate",
  "s2-stride-board",
  "s2-auth-relay",
  "s3-code-editor",
  "s3-sandbox-preview",
  "s3-secrets-csrf",
  "s3-run-cassette",
  "s3-param-gate",
  "s3-protected-db",
  "s3-headers-shield",
  "s4-scanner-gantry",
  "s4-findings-board",
  "s4-sbom-scanner",
  "s4-score-dial",
  "s4-formula-tray",
  "s4-patch-forge",
] as const;
export type HotspotId = (typeof HOTSPOT_IDS)[number];

export type MarkerIcon =
  | "brief"
  | "checklist"
  | "spec"
  | "vault"
  | "stack"
  | "routes"
  | "screen"
  | "diagram"
  | "server"
  | "shield"
  | "threat"
  | "code"
  | "preview"
  | "seal"
  | "filter"
  | "database"
  | "radar"
  | "findings"
  | "gauge"
  | "formula"
  | "book"
  | "archive"
  | "git"
  | "badge";

export type HotspotRole = "action" | "output";

export interface HotspotDetail {
  id: string;
  station: number;
  side: -1 | 1;
  role: HotspotRole;
  icon: MarkerIcon;
  title: string;
  summary: string;
  bullets: readonly [string, string, string];
  nist: string;
  iso: string;
}

export interface Artifact {
  id: ArtifactId;
  title: string;
  body: string;
}

const ID_HOTSPOT_DETAILS: readonly HotspotDetail[] = [
  // Stage 01: Analysis & Requirements
  {
    id: "s1-brief-console",
    station: 0,
    side: -1,
    role: "action",
    icon: "brief",
    title: "Konsol Brief Proyek & Peran",
    summary: "Anda memulai dengan menjelaskan tujuan website atau memilih template, lalu menetapkan siapa saja aktor penggunanya (Guest, User, Admin).",
    bullets: [
      "Pilih template awal atau tulis ruang lingkup fungsional aplikasi web Anda.",
      "Tentukan aktor pengguna dan batasan hak akses sebelum desain UI dibuat.",
      "Catatan tujuan proyek menjadi konteks resmi bagi keempat tahap berikutnya.",
    ],
    nist: "PO.1.1",
    iso: "A.5.8",
  },
  {
    id: "s1-substep-tower",
    station: 0,
    side: -1,
    role: "action",
    icon: "checklist",
    title: "Menara 5 Sub-Langkah Berurutan",
    summary: "Di Studio FUSE, Anda menyelesaikan lima sub-langkah secara berurutan bersama AI: gerbang tidak bisa loncat sebelum tiap syarat terpenuhi.",
    bullets: [
      "Selesaikan Scope, Rekomendasi Stack, Keamanan & Privasi, dan Klasifikasi Data.",
      "Minta AI menyusun minimal 3 rekomendasi keamanan dengan langkah aksi konkret.",
      "Panel sub-langkah mencatat bukti JSON terstruktur agar tahap Analisis dapat disegel.",
    ],
    nist: "PO.4.1",
    iso: "A.6.3",
  },
  {
    id: "s1-compliance-prism",
    station: 0,
    side: -1,
    role: "action",
    icon: "shield",
    title: "Menara Prisma Kepatuhan NIST & ISO",
    summary: "Anda memetakan profil risiko aplikasi langsung ke kerangka NIST SP 800-218 SSDF dan kontrol Annex A ISO/IEC 27001:2022 sebelum desain dimulai.",
    bullets: [
      "Setiap kebutuhan keamanan langsung ditautkan ke task PO/PW/PS/RV yang relevan.",
      "Cakupan kontrol ISO A.5 dan A.8 ditetapkan sejak awal agar tidak tertinggal di akhir.",
      "Prisma ini memverifikasi fondasi kepatuhan proyek siap dibawa ke tahap arsitektur.",
    ],
    nist: "PO.1.2 · PO.3.1",
    iso: "A.5.8 · A.8.26",
  },
  {
    id: "s1-req-rack",
    station: 0,
    side: 1,
    role: "output",
    icon: "spec",
    title: "Rak Kartu Kebutuhan REQ-SEC",
    summary: "Setiap aturan keamanan diberi pengenal permanen (REQ-SEC-001 hingga 004) yang langsung terikat ke task NIST SP 800-218 dan kontrol ISO 27001.",
    bullets: [
      "Kebutuhan terdokumentasi rapi, bukan sekadar teks obrolan lepas.",
      "Setiap REQ-SEC dilacak hingga ke implementasi kode dan temuan uji tahap 4.",
      "Menjadi dasar baris pada Matriks Keterlacakan saat serah terima akhir.",
    ],
    nist: "PW.1.1 · PO.1.2",
    iso: "A.5.8 · A.8.26",
  },
  {
    id: "s1-pii-vault",
    station: 0,
    side: 1,
    role: "output",
    icon: "vault",
    title: "Brankas Klasifikasi Data & PII",
    summary: "Setiap tipe data aplikasi dipilah tegas menjadi Public, Sensitive, atau PII agar data pribadi terkunci aturan privasi dan retensi sejak awal.",
    bullets: [
      "Kolom seperti Email dan No. HP masuk zona PII terkunci dengan perlindungan ekstra.",
      "Katalog publik tetap terpisah dari payload sensitif dan kredensial sesi.",
      "Memudahkan kepatuhan hukum serta penentuan batas enkripsi di tahap desain.",
    ],
    nist: "PO.1.2",
    iso: "A.5.31 · A.5.34",
  },
  {
    id: "s1-stack-console",
    station: 0,
    side: 1,
    role: "output",
    icon: "stack",
    title: "Konsol Rekomendasi Stack Teknologi",
    summary: "Anda menerima rekomendasi bahasa, framework, database, dan hosting (Next.js, PostgreSQL, Prisma, Vercel) lengkap dengan alasan keamanannya.",
    bullets: [
      "Pemilihan teknologi disesuaikan dengan kebutuhan keamanan serta beban sistem Anda.",
      "Menghindari kecocokan runtime yang rapuh saat aplikasi masuk container sandbox.",
      "Menjadi blueprint resmi untuk arsitektur kode dan CI/CD pipeline tahap 3.",
    ],
    nist: "PW.1.1",
    iso: "A.8.26",
  },
  {
    id: "s1-spec-ledger",
    station: 0,
    side: 1,
    role: "output",
    icon: "spec",
    title: "Mesin Ledger Spesifikasi & Retensi Data",
    summary: "Seluruh keputusan Analisis disegel ke berkas analysis.json bertanda tangan lengkap dengan kebijakan retensi data, masa simpan log, dan batas audit.",
    bullets: [
      "Membekukan cakupan sistem, klasifikasi PII, dan peta peran ke dalam ledger permanen.",
      "Menetapkan durasi retensi serta penutupan log untuk data pribadi pengguna.",
      "Menjadi bukti otoritatif agar tahap desain dan implementasi tidak melenceng.",
    ],
    nist: "PO.1.2 · PO.5.1",
    iso: "A.5.8 · A.5.31",
  },

  // Stage 02: Design & Architecture
  {
    id: "s2-ui-plan",
    station: 1,
    side: -1,
    role: "action",
    icon: "routes",
    title: "Konsol Peta Peran & Rute (uiPlan)",
    summary: "Anda menyusun struktur halaman per peran pengguna (misalnya Guest untuk beranda dan login, Admin untuk dasbor dan pengaturan) sebelum membuat HTML.",
    bullets: [
      "Memastikan setiap rute terlindungi hanya dapat dibuka peran yang berwenang.",
      "Mencegah halaman admin atau API penting tertinggal dari pemodelan otorisasi.",
      "Menjadi daftar tugas resmi bagi Design Studio saat merender pratinjau layar.",
    ],
    nist: "PW.1.1",
    iso: "A.8.26",
  },
  {
    id: "s2-design-monitor",
    station: 1,
    side: -1,
    role: "action",
    icon: "screen",
    title: "Monitor Design Studio Hi-Fi",
    summary: "Anda meninjau, mengedit, dan menyetujui rancangan antarmuka HTML interaktif di Design Studio agar tampilan sesuai keinginan sebelum kode ditulis.",
    bullets: [
      "Layar dibangun sebagai berkas HTML hi-fi nyata, bukan gambar wireframe statis.",
      "Anda dapat mengeklik komponen dan menyetujui tata letak tiap halaman per peran.",
      "Layar yang disetujui menjadi acuan visual tunggal di Tahap Pengembangan.",
    ],
    nist: "PW.1.1",
    iso: "A.8.26",
  },
  {
    id: "s2-diagram-table",
    station: 1,
    side: -1,
    role: "action",
    icon: "diagram",
    title: "Meja Blueprint Diagram & Skema",
    summary: "Anda meninjau visualisasi teknis berupa diagram arsitektur Mermaid, alur otentikasi sequence, ERD tabel database, dan alur proses bisnis BPMN.",
    bullets: [
      "Memeriksa relasi tabel inti serta batas otorisasi antar pengguna dan data.",
      "Memastikan setiap alur masuk (OAuth/session) tergambar jelas dari klien ke DB.",
      "Diagram terdokumentasi otomatis untuk tim pengembang maupun auditor teknis.",
    ],
    nist: "PW.1.2 · PW.2.1",
    iso: "A.5.15 · A.8.5",
  },
  {
    id: "s2-token-foundry",
    station: 1,
    side: -1,
    role: "action",
    icon: "screen",
    title: "Meja Kalibrasi Token Desain & Aksesibilitas",
    summary: "Anda menyelaraskan palet warna merek, skala tipografi, rasio kontras WCAG AA, dan tata letak responsif Desktop, Tablet, dan Mobile sebelum generasi UI.",
    bullets: [
      "Menguji rasio kontras teks terhadap latar gelap maupun terang agar terbaca jelas.",
      "Menetapkan token desain konsisten agar seluruh halaman tampil menyatu.",
      "Mengunci breakpoint responsif sebelum AI memproduksi komponen antarmuka.",
    ],
    nist: "PW.1.1",
    iso: "A.8.26",
  },
  {
    id: "s2-arch-nodes",
    station: 1,
    side: 1,
    role: "output",
    icon: "server",
    title: "Model Arsitektur 3-Lapis & Alur Data",
    summary: "Anda mendapatkan arsitektur sistem terpisah antara klien Browser, server Next.js, dan database PostgreSQL lengkap dengan jalur enkripsi dan data at rest.",
    bullets: [
      "Alur permintaan dipaksa melewati lapisan server sebelum menyentuh basis data.",
      "Skema database dan indeks terstruktur siap dipakai generator ORM di tahap 3.",
      "Mengurangi risiko kebocoran akses langsung dari sisi klien.",
    ],
    nist: "PW.1.3",
    iso: "A.8.26 · A.8.27",
  },
  {
    id: "s2-trust-gate",
    station: 1,
    side: 1,
    role: "output",
    icon: "shield",
    title: "Gerbang Batas Kepercayaan (Trust Boundary)",
    summary: "Zona batas fisik di sisi server memisahkan input pengguna tak tepercaya dari logika bisnis inti dan penyimpanan rahasia.",
    bullets: [
      "Validasi input, sesi, dan otorisasi dijalankan ketat di belakang gerbang server.",
      "Serangan langsung ke harga, peran, atau data pengguna lain ditahan sebelum dieksekusi.",
      "Menjadi garis pertahanan arsitektural sebelum satu baris kode diproduksi.",
    ],
    nist: "PW.1.3",
    iso: "A.8.27",
  },
  {
    id: "s2-stride-board",
    station: 1,
    side: 1,
    role: "output",
    icon: "threat",
    title: "Papan Matriks Ancaman STRIDE",
    summary: "Empat kelas ancaman utama (Spoofing, Tampering, Information Disclosure, Elevation of Privilege) dipetakan lengkap dengan mitigasi terverifikasi.",
    bullets: [
      "Setiap skenario ancaman mencatat tingkat kemungkinan, dampak, dan mitigasinya.",
      "Contoh mitigasi nyata: MFA + rate limit, kalkulasi sisi server, dan cek peran.",
      "Menutup potensi celah logika bisnis sebelum masuk tahap implementasi kode.",
    ],
    nist: "PW.1.1",
    iso: "A.8.27",
  },
  {
    id: "s2-auth-relay",
    station: 1,
    side: 1,
    role: "output",
    icon: "server",
    title: "Stasiun Relai Otorisasi & Skema RBAC",
    summary: "Arsitektur akses menghasilkan kontrak otorisasi per peran, kebijakan cookie sesi HttpOnly, dan penjaga rute middleware yang siap diimplementasikan.",
    bullets: [
      "Setiap endpoint memetakan izin eksplisit antara peran Guest, User, dan Admin.",
      "Batas rotasi sesi serta penolakan akses non-otoritatif dikunci dalam desain API.",
      "Mencegah eskalasi hak akses (broken access control) sebelum penulisan kode.",
    ],
    nist: "PW.1.3 · PW.2.1",
    iso: "A.5.15 · A.8.2",
  },

  // Stage 03: Secure Development
  {
    id: "s3-code-editor",
    station: 2,
    side: -1,
    role: "action",
    icon: "code",
    title: "Workstation Editor Kode Aman",
    summary: "Anda mengarahkan AI membangkitkan UI dan backend sesuai desain disetujui sambil memeriksa langsung berkas kode (termasuk autentikasi dan CSRF).",
    bullets: [
      "Periksa implementasi hashing kata sandi (argon2id) dan cookie sesi HttpOnly.",
      "Verifikasi penanganan rahasia hanya melalui variabel lingkungan, bukan hardcode.",
      "Semua impor lokal dipastikan lengkap agar aplikasi siap dibangun dan berjalan.",
    ],
    nist: "PW.5.1 · PS.1.1",
    iso: "A.8.28",
  },
  {
    id: "s3-sandbox-preview",
    station: 2,
    side: -1,
    role: "action",
    icon: "preview",
    title: "Layar Pratinjau Sandbox Live",
    summary: "Anda menjalankan langsung proyek hasil kode di container sandbox terisolasi untuk menguji rute halaman, registrasi, login, dan API secara nyata.",
    bullets: [
      "Runner membaca manifes proyek serta menyiapkan database dan seed otomatis.",
      "Uji interaksi login maupun API endpoint secara real-time di dalam Studio.",
      "Memastikan proyek bukan sekadar fragmen teks, melainkan aplikasi web hidup.",
    ],
    nist: "PW.6.1 · PW.6.2",
    iso: "A.8.28 · A.8.29",
  },
  {
    id: "s3-secrets-csrf",
    station: 2,
    side: -1,
    role: "action",
    icon: "vault",
    title: "Brankas Environment & Penjaga Token CSRF",
    summary: "Anda memverifikasi seluruh kunci API dan rahasia berada di variabel lingkungan terisolasi serta setiap mutasi form dilindungi token CSRF.",
    bullets: [
      "Memastikan tidak ada token atau kata sandi hardcoded di berkas klien maupun repo.",
      "Validasi Origin/Referer dan header aman diterapkan konsisten di route handler.",
      "Menjaga integritas sesi pengguna dari pemalsuan permintaan lintas situs.",
    ],
    nist: "PW.5.1 · PS.1.1",
    iso: "A.8.24 · A.8.28",
  },
  {
    id: "s3-run-cassette",
    station: 2,
    side: 1,
    role: "output",
    icon: "seal",
    title: "Kaset Artefak & Segel .securesdlc/run.json",
    summary: "Seluruh berkas konfigurasi proyek (package.json, .env.example, README, .gitignore, security.yml, dan run.json) tersusun tersegel untuk audit ulang.",
    bullets: [
      "Berkas run.json mencatat stack, perintah start, port, dan daftar artefak wajib.",
      "Tidak ada rahasia produksi yang ikut tersimpan, hanya templat aman .env.example.",
      "Disertai workflow CI keamanan otomatis untuk setiap perubahan kode.",
    ],
    nist: "PW.6.1 · PW.6.2",
    iso: "A.8.28",
  },
  {
    id: "s3-param-gate",
    station: 2,
    side: 1,
    role: "output",
    icon: "filter",
    title: "Gerbang Query Berparameter (Anti-Injeksi)",
    summary: "Permintaan ke basis data melewati query berparameter ORM ($1) sehingga payload injeksi SQL seperti ' OR 1=1 -- hancur ke zona karantina.",
    bullets: [
      "Struktur query SQL dipisah total dari data input pengguna.",
      "Output encoding melindungi halaman dari serangan skrip lintas situs (XSS).",
      "Mengatasi sumber celah keamanan web paling sering secara deterministik.",
    ],
    nist: "PW.5.1",
    iso: "A.8.28",
  },
  {
    id: "s3-protected-db",
    station: 2,
    side: 1,
    role: "output",
    icon: "database",
    title: "Penyimpanan DB & Sesi Terlindungi",
    summary: "Basis data dan rute API hanya menerima parameter terikat yang valid, menolak permintaan tak terautentikasi dengan status aman (401).",
    bullets: [
      "Kata sandi selalu disimpan sebagai hash argon2id dan tidak pernah dikirim mentah.",
      "Sesi terlindungi atribut keamanan serta pembatasan kebocoran pesan eror.",
      "Semua prasyarat pemrograman aman NIST PW.5 siap dipindai pada tahap 4.",
    ],
    nist: "PS.1.1",
    iso: "A.8.22 · A.8.28",
  },
  {
    id: "s3-headers-shield",
    station: 2,
    side: 1,
    role: "output",
    icon: "shield",
    title: "Menara Guard Header HTTP & Cookie",
    summary: "Setiap respons server secara otomatis menyisipkan header keamanan wajib (CSP, HSTS, X-Frame-Options) serta cookie HttpOnly/SameSite/Secure.",
    bullets: [
      "Mencegah klikjacking, sniffing tipe MIME, serta eksekusi skrip liar di browser.",
      "Menjamin cookie sesi terenkripsi tidak dapat dibaca oleh JavaScript sisi klien.",
      "Diverifikasi langsung melalui konfigurasi middleware dan next.config.ts.",
    ],
    nist: "PW.5.1 · PS.1.1",
    iso: "A.8.20 · A.8.28",
  },

  // Stage 04: Security Testing & Audit
  {
    id: "s4-scanner-gantry",
    station: 3,
    side: -1,
    role: "action",
    icon: "radar",
    title: "Gantri Laser & Armada Pemindai Keamanan",
    summary: "Anda memicu pemindaian deterministik nyata di Panel Keamanan menggunakan Semgrep, Trivy, npm-audit, serta pip-audit (jika manifest Python ada).",
    bullets: [
      "Semgrep menganalisis pola kode tak aman dan celah OWASP Top 10 di berkas sumber.",
      "Trivy dan npm-audit memeriksa kerentanan CVE pada pustaka serta konfigurasi container.",
      "Pemindai yang tidak relevan (seperti pip-audit di proyek Node) dilewati otomatis dengan jujur.",
    ],
    nist: "RV.1.1 · RV.1.2",
    iso: "A.8.8 · A.8.29",
  },
  {
    id: "s4-findings-board",
    station: 3,
    side: -1,
    role: "action",
    icon: "findings",
    title: "Papan Tinjauan Temuan SARIF & Perbaikan",
    summary: "Anda meninjau daftar temuan terurut dari tingkat kritis hingga rendah, membaca baris kode terdampak, lalu menerapkan atau meninjau saran perbaikannya.",
    bullets: [
      "Setiap temuan menunjuk file, nomor baris, dan rekomendasi patch konkret.",
      "Anda dapat menerapkan patch AI untuk menutup temuan high dan critical.",
      "Syarat kelulusan memastikan tidak ada temuan high atau critical yang masih terbuka.",
    ],
    nist: "PW.8.1 · PW.8.2",
    iso: "A.8.29",
  },
  {
    id: "s4-sbom-scanner",
    station: 3,
    side: -1,
    role: "action",
    icon: "radar",
    title: "Mesin Audit SBOM & Dependensi Paket",
    summary: "Anda memindai seluruh graf dependensi package-lock.json dan lapisan image container melalui Trivy serta npm-audit untuk menutup paket rentan CVE.",
    bullets: [
      "Menginventarisasi setiap pustaka pihak ketiga beserta pohon ketergantungan transitifnya.",
      "Mendeteksi CVE terbuka pada dependensi dan mengarahkan upgrade versi aman.",
      "Menghasilkan bukti kepatuhan rantai pasok perangkat lunak deterministik.",
    ],
    nist: "PS.3.1 · RV.1.2",
    iso: "A.8.8 · A.8.21",
  },
  {
    id: "s4-score-dial",
    station: 3,
    side: 1,
    role: "output",
    icon: "gauge",
    title: "Instrumen Dial Skor Keamanan (0 hingga 100)",
    summary: "Anda memperoleh skor keamanan objektif yang dihitung langsung dari hasil pemindai deterministik, naik seiring temuan ditutup (contoh: 76 naik ke 91).",
    bullets: [
      "Angka skor berasal dari alat pemindai nyata, bukan perkiraan acak model AI.",
      "Dial 60-segmen memberi umpan balik status kesiapan keamanan aplikasi.",
      "Skor terverifikasi yang sama diteruskan otomatis ke lencana README saat rilis.",
    ],
    nist: "RV.2.1",
    iso: "A.8.8",
  },
  {
    id: "s4-formula-tray",
    station: 3,
    side: 1,
    role: "output",
    icon: "formula",
    title: "Pelat Rumus Bobot & Bukti Remediasi",
    summary: "Perhitungan penalti dibuka transparan dengan rumus 100 - (20·C + 10·H + 4·M + 1·L), menampilkan token temuan mana yang sudah ditutup.",
    bullets: [
      "Bobot penalti konsisten: Critical 20, High 10, Medium 4, dan Low 1 poin.",
      "Pemindaian ulang membuktikan perbaikan benar-benar menutup kerentanan.",
      "Memberi auditor dasar verifikasi kuantitatif sebelum masuk tahap serah terima.",
    ],
    nist: "PW.7.1 · PW.7.2",
    iso: "A.8.31",
  },
  {
    id: "s4-patch-forge",
    station: 3,
    side: 1,
    role: "output",
    icon: "seal",
    title: "Penempa Patch Deterministik & Re-Scan",
    summary: "Setiap perbaikan di fixedArtifacts diuji ulang oleh armada pemindai hingga seluruh temuan kritis dan tinggi tertutup permanen sebelum rilis.",
    bullets: [
      "Menyimpan rekam jejak file sebelum dan sesudah patch pada manifest proyek.",
      "Siklus pemindaian ulang memastikan nol temuan CRITICAL dan HIGH tersisa.",
      "Mengeluarkan status hijau terverifikasi untuk membuka tahap Serah Terima.",
    ],
    nist: "PW.8.2 · RV.2.2",
    iso: "A.8.29 · A.8.31",
  },

  // Stage 05: Handover & Deliverables (paired with the 6 Stage 5 lecterns)
  {
    id: "manual",
    station: 4,
    side: -1,
    role: "action",
    icon: "book",
    title: "Manual Book · PDF",
    summary: "Anda membuka dan memverifikasi Buku Panduan 5 bab (Overview, Project Structure, Getting Started, Security Notes, Deployment) langsung sebelum rilis.",
    bullets: [
      "Disusun otomatis dari data run.json proyek sehingga cocok dengan struktur asli.",
      "Memuat panduan variabel lingkungan, daftar rute UI, serta cara menjalankan lokal.",
      "Klik podium ini untuk membuka halaman bukunya atau lanjutkan di Studio.",
    ],
    nist: "PW.9.1",
    iso: "A.8.30",
  },
  {
    id: "iso",
    station: 4,
    side: -1,
    role: "action",
    icon: "book",
    title: "Laporan Kepatuhan ISO 27001 · PDF",
    summary: "Anda memeriksa dokumen pemetaan konsep antara kontrol Annex A.5 hingga A.8 ISO/IEC 27001:2022 dan bukti tiap tahap proyek Anda.",
    bullets: [
      "Menampilkan Executive Summary, Crosswalk Matrix, dan Gap Analysis secara jujur.",
      "Disiapkan sebagai dokumen pendukung kesiapan audit (bukan sertifikat formal).",
      "Siap diekspor bersama paket dokumentasi proyek.",
    ],
    nist: "RV.3.1",
    iso: "A.8.30",
  },
  {
    id: "matrix",
    station: 4,
    side: -1,
    role: "action",
    icon: "book",
    title: "Matriks Keterlacakan · Markdown",
    summary: "Anda menelusuri bukti end-to-end dalam berkas .md: setiap REQ-SEC tertaut ke task NIST, file kode sumber, dan status pemindai.",
    bullets: [
      "Satu baris per kebutuhan memastikan tidak ada persyaratan keamanan yang tercecer.",
      "Format Markdown standar mudah dibuka di editor maupun di-commit ke repositori.",
      "Menandai celah terbuka apabila masih ada kontrol yang memerlukan tinjauan.",
    ],
    nist: "PW.9.2 · PS.3.1",
    iso: "A.8.9 · A.8.15",
  },
  {
    id: "source",
    station: 4,
    side: 1,
    role: "output",
    icon: "archive",
    title: "Paket Kode Sumber Lengkap · ZIP",
    summary: "Anda mengunduh arsip ZIP proyek lengkap berisi app/, prisma/, konfigurasi aman, dokumentasi, dan manifest .securesdlc/run.json tanpa rahasia asli.",
    bullets: [
      "Berisi contoh .env.example bersih agar aman dibagikan ke tim maupun klien.",
      "Dapat langsung diekstrak dan dijalankan melalui npm install lalu npm run dev.",
      "Seluruh artefak dari 5 tahap dikemas menjadi satu bundel rilis siap pakai.",
    ],
    nist: "PS.3.2",
    iso: "A.8.13 · A.8.31",
  },
  {
    id: "repo",
    station: 4,
    side: 1,
    role: "output",
    icon: "git",
    title: "Repositori GitHub per Tahap",
    summary: "Jika ditautkan ke GitHub, FUSE mendorong satu commit terstruktur per tahap lengkap dengan .securesdlc/run.json dan workflow CI keamanan.",
    bullets: [
      "Setiap gate tahap terdokumentasi di riwayat commit agar audit dapat memutar ulang.",
      "Termasuk folder docs/ dan berkas .github/workflows/security.yml siap jalan.",
      "Opsional: pengguna tetap bebas memakai unduhan ZIP tanpa menghubungkan GitHub.",
    ],
    nist: "PS.3.1 · PS.3.2",
    iso: "A.8.9 · A.8.13",
  },
  {
    id: "badge",
    station: 4,
    side: 1,
    role: "output",
    icon: "badge",
    title: "Lencana Skor Publik · /api/badge",
    summary: "Lencana SVG dinamis untuk README Anda yang membaca skor keamanan terverifikasi langsung dari hasil pemindaian terakhir bila diizinkan pemilik.",
    bullets: [
      "Menampilkan skor aktual (misalnya 91/100) serta jumlah tahap yang lulus.",
      "Hanya aktif setelah proyek selesai dan pemilik menyalakan opsi publikasi lencana.",
      "Melindungi privasi proyek yang masih berjalan (mengembalikan 404 saat privat).",
    ],
    nist: "RV.3.4",
    iso: "A.8.10 · A.8.15",
  },
];

const EN_HOTSPOT_DETAILS: readonly HotspotDetail[] = [
  // Stage 01: Analysis & Requirements
  {
    id: "s1-brief-console",
    station: 0,
    side: -1,
    role: "action",
    icon: "brief",
    title: "Project Brief & Role Console",
    summary: "You start by describing your website goals or picking a template, then defining which user roles (Guest, User, Admin) will access the application.",
    bullets: [
      "Choose a starting template or enter the functional scope of your web project.",
      "Declare user actors and permission expectations before any screen is drafted.",
      "The approved project brief anchors all prompts across the next four stages.",
    ],
    nist: "PO.1.1",
    iso: "A.5.8",
  },
  {
    id: "s1-substep-tower",
    station: 0,
    side: -1,
    role: "action",
    icon: "checklist",
    title: "5-Step Sequential Gate Tower",
    summary: "Inside FUSE Studio you complete five guided sub-steps in strict sequence with the AI: each gate stays locked until the required deliverable is met.",
    bullets: [
      "Complete Scope, Recommended Stack, Security & Privacy, and Data Classification.",
      "Have the AI produce at least 3 concrete security recommendations with action steps.",
      "Structured JSON checks confirm stage completeness before Stage 2 unlocks.",
    ],
    nist: "PO.4.1",
    iso: "A.6.3",
  },
  {
    id: "s1-compliance-prism",
    station: 0,
    side: -1,
    role: "action",
    icon: "shield",
    title: "NIST & ISO Compliance Mapping Prism",
    summary: "You align your application profile directly to NIST SP 800-218 SSDF practices and ISO/IEC 27001:2022 Annex A controls before architecture starts.",
    bullets: [
      "Every security requirement links explicitly to traceable PO, PW, PS, or RV tasks.",
      "Establishes Annex A.5 and A.8 coverage upfront rather than retrofitting documentation.",
      "Locks verified governance baselines to feed Stage 2 architectural gates.",
    ],
    nist: "PO.1.2 · PO.3.1",
    iso: "A.5.8 · A.8.26",
  },
  {
    id: "s1-req-rack",
    station: 0,
    side: 1,
    role: "output",
    icon: "spec",
    title: "REQ-SEC Indexed Requirement Rack",
    summary: "Every security rule gets a permanent identifier (REQ-SEC-001 to 004) mapped directly to its NIST SP 800-218 task and ISO/IEC 27001:2022 control.",
    bullets: [
      "Security expectations become traceable cards instead of loose chat prose.",
      "Each ID stays linked through secure coding checks and scanner tests.",
      "Feeds the final Traceability Matrix Markdown report upon handover.",
    ],
    nist: "PW.1.1 · PO.1.2",
    iso: "A.5.8 · A.8.26",
  },
  {
    id: "s1-pii-vault",
    station: 0,
    side: 1,
    role: "output",
    icon: "vault",
    title: "Data Classification & PII Vault",
    summary: "Every data entity is sorted strictly into Public, Sensitive, or PII vaults so personal identifiers receive retention and locking rules from day one.",
    bullets: [
      "Fields like Email and Phone are sealed inside the locked PII container.",
      "Public catalog attributes stay clearly separated from credentials and tokens.",
      "Guides database schema privacy and encryption choices in Stage 2.",
    ],
    nist: "PO.1.2",
    iso: "A.5.31 · A.5.34",
  },
  {
    id: "s1-stack-console",
    station: 0,
    side: 1,
    role: "output",
    icon: "stack",
    title: "Recommended Stack Architecture Console",
    summary: "You receive a security-justified recommendation of framework, database, ORM, and hosting (Next.js, PostgreSQL, Prisma, Vercel).",
    bullets: [
      "Stack picks follow recorded functional and security constraints, not guesswork.",
      "Ensures runtime compatibility with FUSE's live container sandbox preview.",
      "Locks consistent tooling expectations across Design and Development stages.",
    ],
    nist: "PW.1.1",
    iso: "A.8.26",
  },
  {
    id: "s1-spec-ledger",
    station: 0,
    side: 1,
    role: "output",
    icon: "spec",
    title: "Specification & Data Retention Ledger",
    summary: "Every Stage 1 decision seals into a signed analysis.json ledger locking scope rules, log-masking targets, and PII retention lifetimes.",
    bullets: [
      "Freezes functional scope, PII policies, and role matrices inside one ledger.",
      "Attaches retention and audit masking policies directly to personal fields.",
      "Prevents drift between Stage 1 security guarantees and downstream designs.",
    ],
    nist: "PO.1.2 · PO.5.1",
    iso: "A.5.8 · A.5.31",
  },

  // Stage 02: Design & Architecture
  {
    id: "s2-ui-plan",
    station: 1,
    side: -1,
    role: "action",
    icon: "routes",
    title: "Role & Route Plan Console (uiPlan)",
    summary: "You organise pages by user role (for instance Guest for public landing/login and Admin for dashboard and settings) before building screens.",
    bullets: [
      "Separates unauthenticated public routes from role-guarded workspaces.",
      "Prevents orphaned routes or forgotten authorization boundaries.",
      "Feeds the Design Studio directly so each role's screen set stays complete.",
    ],
    nist: "PW.1.1",
    iso: "A.8.26",
  },
  {
    id: "s2-design-monitor",
    station: 1,
    side: -1,
    role: "action",
    icon: "screen",
    title: "Interactive Design Studio Monitor",
    summary: "You inspect, refine, and approve real interactive HTML screens inside FUSE Design Studio before source code generation begins.",
    bullets: [
      "Every page preview is real clickable HTML and CSS rather than a static image.",
      "Approve layout, hierarchy, and copy per role right inside the workspace.",
      "Approved screens serve as the visual source of truth during Stage 3.",
    ],
    nist: "PW.1.1",
    iso: "A.8.26",
  },
  {
    id: "s2-diagram-table",
    station: 1,
    side: -1,
    role: "action",
    icon: "diagram",
    title: "Architecture, ERD & BPMN Drafting Desk",
    summary: "You review Mermaid architecture diagrams, database ERD cardinality, auth sequence flows, and end-to-end BPMN business processes.",
    bullets: [
      "Verify table relationships and primary/foreign keys before database generation.",
      "Inspect step-by-step authentication and session issuance across actors.",
      "Every diagram stays saved cleanly inside project specifications for handover.",
    ],
    nist: "PW.1.2 · PW.2.1",
    iso: "A.5.15 · A.8.5",
  },
  {
    id: "s2-token-foundry",
    station: 1,
    side: -1,
    role: "action",
    icon: "screen",
    title: "Design Token & WCAG Calibration Rig",
    summary: "You tune brand palettes, typography hierarchy, WCAG AA contrast ratios, and responsive breakpoints across Desktop, Tablet, and Mobile views.",
    bullets: [
      "Verifies readable contrast across both light surfaces and dark workspaces.",
      "Locks semantic palette tokens so all generated pages stay visually cohesive.",
      "Previews viewport balance before locking hi-fi HTML prototypes for Stage 3.",
    ],
    nist: "PW.1.1",
    iso: "A.8.26",
  },
  {
    id: "s2-arch-nodes",
    station: 1,
    side: 1,
    role: "output",
    icon: "server",
    title: "3-Tier Architecture & Encrypted Flow",
    summary: "You gain a clean 3-tier topology connecting Browser, Next.js server handlers, and PostgreSQL with clear auth and storage separation.",
    bullets: [
      "Requests pass strictly through server endpoints rather than raw client queries.",
      "Aligned with Prisma schema models and authenticated session lookups.",
      "Reduces accidental privilege leakage between client and storage.",
    ],
    nist: "PW.1.3",
    iso: "A.8.26 · A.8.27",
  },
  {
    id: "s2-trust-gate",
    station: 1,
    side: 1,
    role: "output",
    icon: "shield",
    title: "Physical Server Trust-Boundary Gate",
    summary: "A server-enforced trust boundary sits between untrusted browser input and core application services plus database storage.",
    bullets: [
      "Input validation, CSRF checks, and role checks run behind the server gate.",
      "Hostile attempts to tamper with requests or escalate roles are blocked.",
      "Documents exactly where controls live before secure coding starts.",
    ],
    nist: "PW.1.3",
    iso: "A.8.27",
  },
  {
    id: "s2-stride-board",
    station: 1,
    side: 1,
    role: "output",
    icon: "threat",
    title: "STRIDE Threat Model Matrix Board",
    summary: "Four threat categories (Spoofing, Tampering, Information Disclosure, Elevation of Privilege) are paired with verified server-side mitigations.",
    bullets: [
      "Captures likelihood, severity impact, and concrete countermeasure per threat.",
      "Concrete mitigations include MFA/rate limits, server calculation, and RBAC.",
      "Closes architectural flaws cheaply while the app is still in design.",
    ],
    nist: "PW.1.1",
    iso: "A.8.27",
  },
  {
    id: "s2-auth-relay",
    station: 1,
    side: 1,
    role: "output",
    icon: "server",
    title: "RBAC & Session Auth Relay Station",
    summary: "Stage 2 outputs an enforceable authorization contract defining role permissions, HttpOnly cookie boundaries, and server middleware guards.",
    bullets: [
      "Maps explicit Guest, User, and Admin access guarantees per backend endpoint.",
      "Specifies session rotation and least-privilege defaults across route handlers.",
      "Stops horizontal and vertical privilege escalation before code generation begins.",
    ],
    nist: "PW.1.3 · PW.2.1",
    iso: "A.5.15 · A.8.2",
  },

  // Stage 03: Secure Development
  {
    id: "s3-code-editor",
    station: 2,
    side: -1,
    role: "action",
    icon: "code",
    title: "Secure Code Workstation",
    summary: "You guide the AI to implement every approved page and backend route using NIST PW.5 secure patterns while inspecting generated files live.",
    bullets: [
      "Verify argon2id password hashing and HttpOnly authenticated sessions.",
      "Confirm all sensitive tokens rely on environment variables via .env.example.",
      "Edit or review any file directly inside the workspace editor.",
    ],
    nist: "PW.5.1 · PS.1.1",
    iso: "A.8.28",
  },
  {
    id: "s3-sandbox-preview",
    station: 2,
    side: -1,
    role: "action",
    icon: "preview",
    title: "Live Container Sandbox Preview",
    summary: "You boot and test the real generated application in an isolated sandbox container to verify signup, login routes, and live API responses.",
    bullets: [
      "The runner reads .securesdlc/run.json, pushes DB schema, and seeds demo login.",
      "Test forms, endpoints, and server logs interactively right inside FUSE Studio.",
      "Proves the generated codebase runs cleanly before moving to security scanning.",
    ],
    nist: "PW.6.1 · PW.6.2",
    iso: "A.8.28 · A.8.29",
  },
  {
    id: "s3-secrets-csrf",
    station: 2,
    side: -1,
    role: "action",
    icon: "vault",
    title: "Env Secrets & CSRF Guard Vault",
    summary: "You inspect environment isolation and verify that state-changing routes validate CSRF tokens, origin headers, and strict server secrets.",
    bullets: [
      "Confirms API keys and database credentials remain strictly outside client bundles.",
      "Verifies Origin checks and CSRF defenses on authenticated mutation routes.",
      "Protects active user sessions from cross-site request forgery during runtime.",
    ],
    nist: "PW.5.1 · PS.1.1",
    iso: "A.8.24 · A.8.28",
  },
  {
    id: "s3-run-cassette",
    station: 2,
    side: 1,
    role: "output",
    icon: "seal",
    title: "Artifact Cassette & .securesdlc/run.json",
    summary: "Required scaffold files (package.json, .env.example, README, .gitignore, security.yml, run.json) stack cleanly and lock into a reproducible manifest.",
    bullets: [
      "run.json pins stack, start command, port, and required database services.",
      "Zero real credentials are baked into source control, only safe env examples.",
      "Includes CI security workflow configuration for ongoing checks.",
    ],
    nist: "PW.6.1 · PW.6.2",
    iso: "A.8.28",
  },
  {
    id: "s3-param-gate",
    station: 2,
    side: 1,
    role: "output",
    icon: "filter",
    title: "Parameterised Query Gate (Anti-Injection)",
    summary: "Database lookups route strictly through parameterised ORM calls ($1) so hostile SQL fragments like ' OR 1=1 -- shatter into quarantine.",
    bullets: [
      "Query structure is strictly separated from user-controlled request values.",
      "Output encoding guards templates against reflected and stored XSS.",
      "Eliminates the most frequent AI coding vulnerability deterministically.",
    ],
    nist: "PW.5.1",
    iso: "A.8.28",
  },
  {
    id: "s3-protected-db",
    station: 2,
    side: 1,
    role: "output",
    icon: "database",
    title: "Hardened Auth & Database Storage",
    summary: "Only verified typed inputs reach PostgreSQL while unauthenticated requests fail cleanly with minimal error leakage and HTTP 401.",
    bullets: [
      "Credentials are verified against hashed values and never logged in plain text.",
      "CSRF protection and session controls satisfy NIST PS.1.1 before scanning.",
      "Readiness verified cleanly for deterministic Stage 4 static and dependency audits.",
    ],
    nist: "PS.1.1",
    iso: "A.8.22 · A.8.28",
  },
  {
    id: "s3-headers-shield",
    station: 2,
    side: 1,
    role: "output",
    icon: "shield",
    title: "HTTP Security Headers & Cookie Guard Tower",
    summary: "Generated routes enforce defense-in-depth HTTP headers (CSP, HSTS, X-Frame-Options) paired with strict HttpOnly and SameSite cookie attributes.",
    bullets: [
      "Blocks clickjacking, MIME-type confusion, and unauthorized inline scripts.",
      "Prevents client-side JavaScript from accessing signed authentication tokens.",
      "Audited deterministically across Next.js config and middleware headers.",
    ],
    nist: "PW.5.1 · PS.1.1",
    iso: "A.8.20 · A.8.28",
  },

  // Stage 04: Security Testing & Audit
  {
    id: "s4-scanner-gantry",
    station: 3,
    side: -1,
    role: "action",
    icon: "radar",
    title: "Laser Scanner & Deterministic Tool Fleet",
    summary: "You trigger real deterministic scanning in the Security Panel across Semgrep, Trivy, npm-audit, and pip-audit (skipped honestly when no Python manifest exists).",
    bullets: [
      "Semgrep scans generated routes and handlers for OWASP Top 10 anti-patterns.",
      "Trivy and npm-audit inspect dependencies and containers for known CVEs.",
      "Deterministic results cannot be hallucinated away by an LLM response.",
    ],
    nist: "RV.1.1 · RV.1.2",
    iso: "A.8.8 · A.8.29",
  },
  {
    id: "s4-findings-board",
    station: 3,
    side: -1,
    role: "action",
    icon: "findings",
    title: "SARIF Findings & Remediation Review",
    summary: "You review findings ordered from critical to low, inspect affected files and line numbers, and apply or audit targeted patches in fixedArtifacts.",
    bullets: [
      "Every issue maps directly to its affected file path and remediation steps.",
      "Apply secure code fixes to close open high or critical findings.",
      "Completion guard blocks Stage 5 handover until high/critical findings reach zero.",
    ],
    nist: "PW.8.1 · PW.8.2",
    iso: "A.8.29",
  },
  {
    id: "s4-sbom-scanner",
    station: 3,
    side: -1,
    role: "action",
    icon: "radar",
    title: "SBOM & Package Dependency Centrifuge",
    summary: "You inspect transitive dependency trees in package-lock.json and container layers through Trivy and npm-audit to catch known CVEs.",
    bullets: [
      "Enumerates every third-party dependency and container base package layer.",
      "Flags vulnerable transitive versions with deterministic upgrade targets.",
      "Generates verifiable supply-chain safety proof alongside SAST findings.",
    ],
    nist: "PS.3.1 · RV.1.2",
    iso: "A.8.8 · A.8.21",
  },
  {
    id: "s4-score-dial",
    station: 3,
    side: 1,
    role: "output",
    icon: "gauge",
    title: "60-Segment Deterministic Score Gauge",
    summary: "You receive an objective 0 to 100 security score calculated strictly from scanner counts (climbing from 76 to 91 after high and medium issues close).",
    bullets: [
      "Driven by real tool counts rather than arbitrary model self-rating.",
      "Clearly signals project readiness across every sub-step and audit screen.",
      "Feeds the final /api/badge SVG endpoint identically on completion.",
    ],
    nist: "RV.2.1",
    iso: "A.8.8",
  },
  {
    id: "s4-formula-tray",
    station: 3,
    side: 1,
    role: "output",
    icon: "formula",
    title: "Transparent Penalty Formula & Remediation Tray",
    summary: "The scoring plate makes weights explicit: 100 - (20·Critical + 10·High + 4·Medium + 1·Low), showing fixed findings clearing out cleanly.",
    bullets: [
      "Inspect exact deductions per finding severity without hidden heuristics.",
      "Re-scanning verifies each patched file actually removes the flagged pattern.",
      "Produces verifiable evidence ahead of Stage 5 documentation packaging.",
    ],
    nist: "PW.7.1 · PW.7.2",
    iso: "A.8.31",
  },
  {
    id: "s4-patch-forge",
    station: 3,
    side: 1,
    role: "output",
    icon: "seal",
    title: "Deterministic Patch & Re-Scan Forge",
    summary: "Every patch logged in fixedArtifacts runs through a full scanner re-verification cycle until Critical and High findings reach zero.",
    bullets: [
      "Captures before-and-after remediation state directly inside project evidence.",
      "Re-scanning proves zero Critical and zero High vulnerabilities remain open.",
      "Issues a verified green release readiness signal to unlock Stage 5 handover.",
    ],
    nist: "PW.8.2 · RV.2.2",
    iso: "A.8.29 · A.8.31",
  },

  // Stage 05: Handover & Deliverables
  {
    id: "manual",
    station: 4,
    side: -1,
    role: "action",
    icon: "book",
    title: "Manual Book · PDF",
    summary: "You inspect and verify the 5-chapter Manual Book (Overview, Project Structure, Getting Started, Security Notes, Deployment) generated from real project data.",
    bullets: [
      "Written straight from run.json and project metadata rather than static templates.",
      "Covers environment variables, endpoints, pages, and local startup commands.",
      "Click this lectern to flip open the interactive 3D chapters right here.",
    ],
    nist: "PW.9.1",
    iso: "A.8.30",
  },
  {
    id: "iso",
    station: 4,
    side: -1,
    role: "action",
    icon: "book",
    title: "ISO 27001 Compliance Report · PDF",
    summary: "You review the audit-readiness concept report mapping ISO/IEC 27001:2022 Annex A.5 through A.8 controls to each stage's verified evidence.",
    bullets: [
      "Includes Executive Summary, Crosswalk Matrix, Implemented Controls, and Gap Analysis.",
      "Explicitly notes its status as an implementation aid, not formal certification.",
      "Exportable as PDF or Markdown alongside your source package.",
    ],
    nist: "RV.3.1",
    iso: "A.8.30",
  },
  {
    id: "matrix",
    station: 4,
    side: -1,
    role: "action",
    icon: "book",
    title: "Traceability Matrix · Markdown",
    summary: "You inspect end-to-end requirement linkage in a plain .md file connecting prompt -> REQ-SEC -> NIST task -> scanner findings -> status.",
    bullets: [
      "One clean row per security requirement ensures zero gaps remain untracked.",
      "Easy to open in any code editor or commit directly into repository docs/.",
      "Highlights any remaining items that warrant human code review.",
    ],
    nist: "PW.9.2 · PS.3.1",
    iso: "A.8.9 · A.8.15",
  },
  {
    id: "source",
    station: 4,
    side: 1,
    role: "output",
    icon: "archive",
    title: "Complete Source Package · ZIP",
    summary: "You download a self-contained ZIP archive holding app/, prisma/, .env.example, security CI config, docs/, and .securesdlc/run.json with zero embedded secrets.",
    bullets: [
      "Contains clean .env.example templates safe to share with clients or reviewers.",
      "Ready to extract and boot locally with npm install and npm run dev.",
      "Bundles source and stage verification into a single portable handover package.",
    ],
    nist: "PS.3.2",
    iso: "A.8.13 · A.8.31",
  },
  {
    id: "repo",
    station: 4,
    side: 1,
    role: "output",
    icon: "git",
    title: "GitHub Repository with Stage Commits",
    summary: "When connected to GitHub, FUSE pushes one structured commit per stage complete with .securesdlc/run.json snapshots and security workflows.",
    bullets: [
      "Each commit lets auditors inspect exact project state at every SDLC gate.",
      "Includes docs/ reports and .github/workflows/security.yml out of the box.",
      "Optional: full ZIP export stays available without linking a GitHub account.",
    ],
    nist: "PS.3.1 · PS.3.2",
    iso: "A.8.9 · A.8.13",
  },
  {
    id: "badge",
    station: 4,
    side: 1,
    role: "output",
    icon: "badge",
    title: "Public Verification Badge · /api/badge",
    summary: "A live SVG badge endpoint for your README displaying the verified latest scan score and stage progress whenever the project owner opts in.",
    bullets: [
      "Reads verified scanner metrics (e.g. 91/100) rather than manual edits.",
      "Remains private (HTTP 404) until Stage 5 completes and the owner opts in.",
      "Demonstrates measurable Secure SDLC completion to clients and teams.",
    ],
    nist: "RV.3.4",
    iso: "A.8.10 · A.8.15",
  },
];

export const HOTSPOT_DETAILS: Record<Lang, readonly HotspotDetail[]> = {
  id: ID_HOTSPOT_DETAILS,
  en: EN_HOTSPOT_DETAILS,
};

/** Backwards-compatible exports for reel and stage summary views. */
export const ARTIFACTS: Record<Lang, Artifact[]> = {
  id: ID_HOTSPOT_DETAILS.filter((d) => d.station === 4).map((d) => ({
    id: d.id as ArtifactId,
    title: d.title,
    body: `${d.summary} ${d.bullets.join(" ")}`,
  })),
  en: EN_HOTSPOT_DETAILS.filter((d) => d.station === 4).map((d) => ({
    id: d.id as ArtifactId,
    title: d.title,
    body: `${d.summary} ${d.bullets.join(" ")}`,
  })),
};

export const DETAILS: Record<Lang, { left: string; right: string }[]> = {
  id: [0, 1, 2, 3, 4].map((st) => ({
    left: ID_HOTSPOT_DETAILS.filter((d) => d.station === st && d.side === -1)
      .map((d) => d.summary)
      .join(" "),
    right: ID_HOTSPOT_DETAILS.filter((d) => d.station === st && d.side === 1)
      .map((d) => d.summary)
      .join(" "),
  })),
  en: [0, 1, 2, 3, 4].map((st) => ({
    left: EN_HOTSPOT_DETAILS.filter((d) => d.station === st && d.side === -1)
      .map((d) => d.summary)
      .join(" "),
    right: EN_HOTSPOT_DETAILS.filter((d) => d.station === st && d.side === 1)
      .map((d) => d.summary)
      .join(" "),
  })),
};

/** Full detail record for any 3D clickable object or deliverable id. */
export function detailOf(lang: Lang, id: string): HotspotDetail | null {
  return HOTSPOT_DETAILS[lang].find((item) => item.id === id) ?? null;
}

/** Ordered clickable objects at station `station` (Left Action items first, then Right Output items). */
export function hotspotsForStation(lang: Lang, station: number): HotspotDetail[] {
  return HOTSPOT_DETAILS[lang].filter((item) => item.station === station);
}

/** Legacy helper preserved for callers needing title + body. */
export function artifactOf(lang: Lang, id: string): { id: string; title: string; body: string } | null {
  const item = detailOf(lang, id);
  if (!item) return null;
  return { id: item.id, title: item.title, body: item.summary };
}
