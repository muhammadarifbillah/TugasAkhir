/**
 * Copy for "Lorong Bukti", Indonesian and English.
 * NIST/ISO codes mirror GATE_MAPPING in src/lib/landing-facts.ts.
 * Zero coffee-shop examples and zero em dashes anywhere in text.
 */
import { DELIVERABLE_FILES } from "./facts";

export type Lang = "id" | "en";
export const langOf = (lang: string): Lang => (lang === "en" ? "en" : "id");

export interface Side {
  title: string;
  note: string;
}

export interface Beat {
  id: string;
  kicker: string;
  title: string;
  body: string;
  nist: string;
  iso: string;
  artifact: string;
  /** Scroll progress midpoint preserved for compatibility. */
  at: number;
  left: Side;
  right: Side;
}

/** Strings painted inside the 3D exhibits and reel boards. */
export interface SceneText {
  prompt: string;
  requirements: [string, string, string, string];
  dataItems: [string[], string[], string[]];
  stack: string;
  aiWriting: string;
  hero: [string, string];
  heroSub: string;
  cta: string;
  products: [string, string, string];
  savedHtml: string;
  boundary: string;
  stride: [string, string, string, string];
  mitigations: [string, string, string, string];
  rejected: string;
  used: string;
  safe: string;
  skipped: string;
  fixed: string;
  score: string;
  ready: string;
  locked: string;
  deliverables: string[];
  actionTag: string;
  outputTag: string;
  structure: {
    layers: [string, string, string];
    parts: [string[], string[], string[]];
    caption: string;
  };
}

interface Copy {
  hero: {
    kicker: string;
    title: string;
    body: string;
    primary: string;
    secondary: string;
    facts: { value: string; label: string }[];
  };
  beats: Beat[];
  limits: string[];
  ui: {
    brand: string;
    stages: string;
    nav: string;
    left: string;
    right: string;
    front: string;
    back: string;
    forward: string;
    enterHint: string;
    roomHint: string;
    holdHint: string;
    nextStage: string;
    bookHint: string;
    openBook: string;
    closeBook: string;
    prevPage: string;
    nextPage: string;
    bookGroup: string;
    bookClosed: string;
    lecterns: string;
    leaveBook: string;
    animLabel: string;
    playAnim: string;
    pauseAnim: string;
    inspect: string;
    spinHint: string;
    close: string;
    artifact: string;
    contents: string;
    chapter: string;
    notes: string;
    sideLeft: string;
    sideRight: string;
    roleAction: string;
    roleOutput: string;
    bulletsActionTitle: string;
    bulletsOutputTitle: string;
    clickMarkerHint: string;
    stageObjects: string;
    prevItem: string;
    nextItem: string;
    discovered: (n: number, total: number) => string;
    stage: (n: number, title: string) => string;
    looking: (side: string, title: string) => string;
    entrance: string;
    entranceLabel: string;
    vestibuleLabel: string;
    releaseChamberLabel: string;
    portalLoopHint: string;
    portalWrappedForward: string;
    portalWrappedBack: string;
    backHint: string;
    soundOn: string;
    soundOff: string;
    tourStart: string;
    tourStop: string;
    mapToggle: string;
    sealsLabel: (n: number, total: number) => string;
    allSealsUnlocked: string;
    proofLabel: string;
    simRunning: string;
    releaseExit: string;
    releaseCta: string;
    exitCorridor: string;
  };
  page: {
    problemKicker: string;
    problemTitle: string;
    problemStat: string;
    problemBody: string;
    dioramaLabel: string;
    dioramaHint: string;
    studioLede: string;
    outputsKicker: string;
    outputsTitle: string;
    outputsBody: string;
    vaultKicker: string;
    vaultHint: string;
    limitsKicker: string;
    limitsTitle: string;
    ctaKicker: string;
    ctaTitle: string;
    ctaBody: string;
    ctaPrimary: string;
    ctaSecondary: string;
  };
  scene: SceneText;
}

const STAGES = [
  { nist: "PO.1.1", iso: "A.5.1 · A.5.8" },
  { nist: "PW.1.1", iso: "A.8.26 · A.8.27" },
  { nist: "PW.5.1", iso: "A.8.28" },
  { nist: "PW.8.1", iso: "A.8.29" },
  { nist: "PS.3.1", iso: "A.8.13 · A.8.10" },
];
const AT = [0.1, 0.3, 0.5, 0.7, 0.9];

const ID: Copy = {
  hero: {
    kicker: "Studio website berbasis AI · Secure SDLC",
    title: "Kode AI dengan bukti di setiap tahap.",
    body: "Setiap rilis melewati lima tahap Secure SDLC, dari kebutuhan sampai serah terima. Klik masuk untuk berjalan bebas menyusuri galeri 3D interaktif dan klik ikon di atas setiap objek fisik untuk memeriksa apa yang Anda lakukan dan dapatkan.",
    primary: "Mulai proyek",
    secondary: "Masuk ke lorong",
    facts: [
      { value: "5", label: "tahap server" },
      { value: "26", label: "sub-langkah" },
      { value: "42", label: "task NIST SSDF" },
      { value: "91", label: "skor contoh" },
    ],
  },
  beats: [
    {
      id: "analisis",
      kicker: "Tahap 01 / 05",
      title: "Analisis & Kebutuhan",
      body: "Di dinding kiri Anda melihat aksi Anda mendefinisikan tujuan dan 5 sub-langkah berurutan; di dinding kanan tampak hasilnya berupa ID kebutuhan REQ-SEC, brankas PII, dan stack terpilih.",
      artifact: "Kebutuhan REQ-SEC + PII",
      left: {
        title: "Yang Anda Lakukan: Brief & 5 Sub-Langkah",
        note: "Isi ruang lingkup dan peran pengguna, lalu selesaikan 5 sub-langkah berurutan bersama AI.",
      },
      right: {
        title: "Yang Anda Dapatkan: REQ-SEC, Brankas PII & Stack",
        note: "Kebutuhan ber-ID terpetakan ke NIST/ISO, pemilahan data PII terkunci, serta rekomendasi stack teknologi.",
      },
    },
    {
      id: "desain",
      kicker: "Tahap 02 / 05",
      title: "Desain & Arsitektur",
      body: "Susun peta halaman per peran, setujui antarmuka HTML hi-fi di Design Studio, dan tinjau diagram sebelum kode ditulis untuk mengunci batas kepercayaan dan model STRIDE.",
      artifact: "Layar hi-fi + STRIDE",
      left: {
        title: "Yang Anda Lakukan: Peta Peran, Design Studio & Diagram",
        note: "Atur rute per peran, tinjau pratinjau HTML hi-fi interaktif, serta periksa ERD dan alur autentikasi.",
      },
      right: {
        title: "Yang Anda Dapatkan: Arsitektur 3-Lapis, Trust Gate & STRIDE",
        note: "Pemisahan Browser ke Server dan DB dengan gerbang validasi serta matriks mitigasi empat ancaman STRIDE.",
      },
    },
    {
      id: "pengembangan",
      kicker: "Tahap 03 / 05",
      title: "Pengembangan Aman",
      body: "Arahkan AI membangun kode aman sesuai desain dan uji langsung di pratinjau sandbox untuk mendapatkan kaset artefak run.json beserta query berparameter anti-injeksi.",
      artifact: "Kode aman + run.json",
      left: {
        title: "Yang Anda Lakukan: Editor Kode & Pratinjau Sandbox",
        note: "Tinjau kode autentikasi dan proteksi CSRF secara langsung sambil menguji aplikasi berjalan di sandbox.",
      },
      right: {
        title: "Yang Anda Dapatkan: Segel run.json & Gerbang Query $1",
        note: "Enam berkas konfigurasi aman, query berparameter anti-injeksi SQL, dan sesi terenkripsi.",
      },
    },
    {
      id: "pengujian",
      kicker: "Tahap 04 / 05",
      title: "Pengujian & Audit",
      body: "Jalankan pemindai deterministik dan tinjau temuan per baris file untuk mendapatkan skor keamanan objektif 0 sampai 100 berbasis rumus bobot nyata.",
      artifact: "Temuan SARIF + skor",
      left: {
        title: "Yang Anda Lakukan: Gantri Pemindai & Tinjauan Temuan",
        note: "Jalankan Semgrep, Trivy, dan npm-audit, lalu terapkan perbaikan pada temuan high/critical.",
      },
      right: {
        title: "Yang Anda Dapatkan: Dial Skor & Rumus Remediasi",
        note: "Skor objektif terhitung (contoh 76 naik ke 91) lengkap dengan rincian penalti yang transparan.",
      },
    },
    {
      id: "serah-terima",
      kicker: "Tahap 05 / 05",
      title: "Serah Terima",
      body: "Setelah kelima tahap lulus, verifikasi tiga buku dokumentasi di sisi kiri dan ambil tiga paket rilis kode serta lencana publik di sisi kanan.",
      artifact: `${DELIVERABLE_FILES.length} keluaran`,
      left: {
        title: "Yang Anda Lakukan: Periksa 3 Dokumen Audit",
        note: "Buka podium Manual Book, Laporan ISO 27001, dan Matriks Ketertelusuran. Klik ikon buku untuk membacanya.",
      },
      right: {
        title: "Yang Anda Dapatkan: Paket ZIP, Repo GitHub & Lencana",
        note: "Unduh kode sumber ZIP bebas rahasia asli, push commit per tahap ke GitHub, dan aktifkan lencana README.",
      },
    },
  ].map((b, i) => ({ ...b, ...STAGES[i], at: AT[i] })),
  limits: [
    "Laporan ISO yang dihasilkan bersifat konsep, bukan sertifikasi formal.",
    "Pemindai tidak menangkap semua kelas kerentanan; tinjauan manusia tetap wajib.",
    "Skor menilai temuan yang terdeteksi, bukan jaminan bebas celah.",
  ],
  ui: {
    brand: "FUSE · Lorong Bukti",
    stages: "Tahap",
    nav: "Navigasi lorong",
    left: "Kiri",
    right: "Kanan",
    front: "Depan",
    back: "Mundur",
    forward: "Maju",
    enterHint: "Klik 'Masuk ke lorong' untuk menjelajah 3D · Gulir ke bawah untuk lihat detail produk",
    roomHint: "WASD / Panah / Roda mouse = jalan bebas ujung ke ujung · Shift = cepat · Seret / Q / E = menoleh 360° · Klik ikon di atas objek 3D",
    holdHint: "Tahan Maju/Mundur, WASD, atau panah untuk berjalan bebas",
    nextStage: "Tahap",
    bookHint: "Seret atau klik halaman · ← → balik · Esc kembali",
    openBook: "Buka buku",
    closeBook: "Tutup buku",
    prevPage: "Halaman sebelumnya",
    nextPage: "Halaman berikutnya",
    bookGroup: "Buku",
    bookClosed: "Buku tertutup",
    lecterns: "Podium",
    leaveBook: "Kembali",
    animLabel: "Animasi 3D",
    playAnim: "Putar animasi",
    pauseAnim: "Jeda animasi",
    inspect: "Inspeksi 3D 360°",
    spinHint: "Seret kanvas untuk memutar objek 360°",
    close: "Tutup",
    artifact: "Detail Objek 3D",
    contents: "Daftar isi",
    chapter: "Bab",
    notes: "Catatan",
    sideLeft: "kiri",
    sideRight: "kanan",
    roleAction: "Yang Anda Lakukan",
    roleOutput: "Yang Anda Dapatkan",
    bulletsActionTitle: "Langkah Anda di Studio",
    bulletsOutputTitle: "Bukti & Hasil yang Diperoleh",
    clickMarkerHint: "Klik untuk buka penjelasan",
    stageObjects: "Objek 3D tahap ini",
    prevItem: "Objek Sebelumnya",
    nextItem: "Objek Berikutnya",
    discovered: (n, total) => `Objek diperiksa: ${n} / ${total}`,
    stage: (n, title) => `Tahap ${n} dari 5, ${title}.`,
    looking: (side, title) => ` Melihat ${side}: ${title}.`,
    entrance: "Foyer pintu masuk lorong.",
    entranceLabel: "Pintu Masuk",
    vestibuleLabel: "Foyer Pintu Masuk",
    releaseChamberLabel: "Gerbang Rilis",
    portalLoopHint: "Anda berada di ujung gerbang rilis. Jalan terus ke depan untuk kembali mulus ke pintu masuk tanpa batas.",
    portalWrappedForward: "Berpindah mulus ke Foyer Awal",
    portalWrappedBack: "Berpindah mulus ke Gerbang Rilis",
    backHint: "Klik untuk kembali",
    soundOn: "Suara aktif",
    soundOff: "Suara lorong",
    tourStart: "Tur otomatis",
    tourStop: "Hentikan tur",
    mapToggle: "Peta lorong",
    sealsLabel: (n, total) => `Segel ${n}/${total}`,
    allSealsUnlocked: "Semua 5 segel tahap terverifikasi! Gerbang Rilis menyala penuh.",
    proofLabel: "Bukti Artefak Nyata FUSE",
    simRunning: "Simulasi 3D aktif...",
    releaseExit: "RILIS →",
    releaseCta: "Lihat 6 keluaran ↓",
    exitCorridor: "Keluar lorong",
  },
  page: {
    problemKicker: "Masalah",
    problemTitle: "AI menulis cepat. Menguji bukan pekerjaannya.",
    problemStat: "kode yang dihasilkan AI mengandung kerentanan OWASP Top 10 pada pengujian Veracode. Yang gagal bukan penulisannya, tetapi tidak ada yang memeriksa sebelum tayang.",
    problemBody: "FUSE memindahkan pemeriksaan itu ke dalam alur: lima tahap berjalan di server, dan rilis berhenti bila salah satunya belum punya bukti.",
    dioramaLabel: "Meja Putar Pameran 3D",
    dioramaHint: "Seret kanvas untuk memutar 360° · pilih tahap di bawah",
    studioLede: "Tiga panel aktif di ruang kerja FUSE: sub-langkah terpandu bersama AI, pindai keamanan deterministik, dan pemetaan kontrol ISO/IEC 27001:2022.",
    outputsKicker: "Hasil",
    outputsTitle: "Enam artefak siap serah terima.",
    outputsBody: "Setiap tahap mengunci buktinya di server. Setelah tahap kelima lulus, dokumen audit, matriks ketertelusuran, dan kode bersih terbuka untuk diunduh.",
    vaultKicker: "Kubah Keluaran 3D",
    vaultHint: "Seret untuk memutar podium 3D · klik berkas untuk menyorot jilidnya",
    limitsKicker: "Batasan",
    limitsTitle: "Yang tidak kami janjikan.",
    ctaKicker: "Mulai",
    ctaTitle: "Bangun website Anda, lalu buktikan.",
    ctaBody: "Gratis untuk proyek pertama. Lima tahap berjalan otomatis; Anda hanya perlu menutup temuannya.",
    ctaPrimary: "Mulai proyek",
    ctaSecondary: "Lihat template",
  },
  scene: {
    prompt: "Aplikasi web bisnis + dasbor admin",
    requirements: ["Login wajib untuk admin", "Kata sandi di-hash argon2id", "Query berparameter", "Rahasia di env"],
    dataItems: [["Katalog", "Halaman"], ["Transaksi", "Role"], ["Email", "No. HP"]],
    stack: "Stack rekomendasi",
    aiWriting: "Design Studio merender HTML…",
    hero: ["Portal layanan,", "aman sejak awal."],
    heroSub: "Autentikasi kuat, data terkelola.",
    cta: "Buka dasbor",
    products: ["Modul Auth", "Manajemen Data", "Audit Log"],
    savedHtml: "✓ hi-fi · disimpan sebagai HTML",
    boundary: "batas kepercayaan",
    stride: ["Spoofing", "Tampering", "Info. disclosure", "Elevation"],
    mitigations: ["Rate limit + MFA", "Validasi sisi server", "Akses per peran", "Cek peran di server"],
    rejected: "✕ DITOLAK",
    used: "✓ BERPARAMETER",
    safe: "401 · aman",
    skipped: "dilewati",
    fixed: "diperbaiki",
    score: "SKOR KEAMANAN",
    ready: "✓ siap diunduh",
    locked: "terkunci",
    deliverables: ["Manual Book", "Laporan ISO 27001", "Matriks ketertelusuran", "Kode sumber", "Repo GitHub", "Lencana publik"],
    actionTag: "YANG ANDA LAKUKAN",
    outputTag: "YANG ANDA DAPATKAN",
    structure: {
      layers: ["01 · PERAMBAN", "02 · SERVER", "03 · BASIS DATA"],
      parts: [["sesi", "form"], ["halaman", "rute"], ["tabel", "indeks"]],
      caption: "Komponen terpisah, dipasang jadi satu struktur.",
    },
  },
};

const EN: Copy = {
  hero: {
    kicker: "AI website studio · Secure SDLC",
    title: "AI code with evidence at every stage.",
    body: "Every release passes five secure SDLC stages, from requirements to handover. Enter the interactive 3D gallery to walk freely end to end and click the icons hovering above physical objects to see what you do and what you get.",
    primary: "Start a project",
    secondary: "Enter the corridor",
    facts: [
      { value: "5", label: "server stages" },
      { value: "26", label: "sub-steps" },
      { value: "42", label: "NIST SSDF tasks" },
      { value: "91", label: "sample score" },
    ],
  },
  beats: [
    {
      id: "analisis",
      kicker: "Stage 01 / 05",
      title: "Analysis & Requirements",
      body: "On the left wall you see your actions defining project goals and completing 5 sequential sub-steps; on the right stand your outputs: indexed REQ-SEC cards, a locked PII vault, and the recommended stack.",
      artifact: "REQ-SEC + PII vault",
      left: {
        title: "What You Do: Brief & 5 Sub-Steps",
        note: "Describe scope and user roles, then complete all 5 sequential analysis sub-steps with the AI.",
      },
      right: {
        title: "What You Get: REQ-SEC, PII Vault & Stack",
        note: "Indexed security requirements mapped to NIST/ISO, sorted PII retention bins, and a justified stack.",
      },
    },
    {
      id: "desain",
      kicker: "Stage 02 / 05",
      title: "Design & Architecture",
      body: "Group pages by role, approve real HTML screens in Design Studio, and inspect system diagrams so trust boundaries and the STRIDE model lock before coding.",
      artifact: "Hi-fi screens + STRIDE",
      left: {
        title: "What You Do: Role Plan, Design Studio & Diagrams",
        note: "Organise routes per role, review interactive hi-fi HTML screens, and check ERD and auth diagrams.",
      },
      right: {
        title: "What You Get: 3-Tier Architecture, Trust Gate & STRIDE",
        note: "Browser-to-Server-to-DB topology protected by a physical validation boundary and STRIDE matrix.",
      },
    },
    {
      id: "pengembangan",
      kicker: "Stage 03 / 05",
      title: "Secure Development",
      body: "Guide the AI to build secure source files matching approved designs and boot them inside the live sandbox to collect a sealed run.json bundle and anti-injection query gate.",
      artifact: "Secure code + run.json",
      left: {
        title: "What You Do: Code Editor & Live Sandbox",
        note: "Review password hashing and CSRF handlers directly while testing live routes in the sandbox.",
      },
      right: {
        title: "What You Get: run.json Cassette & Parameter Gate",
        note: "Six clean configuration files sealed without leaked secrets, plus parameterised ORM lookup protection.",
      },
    },
    {
      id: "pengujian",
      kicker: "Stage 04 / 05",
      title: "Testing & Audit",
      body: "Run deterministic security scanners and review per-line findings to unlock an objective 0 to 100 security score backed by a transparent formula.",
      artifact: "SARIF findings + score",
      left: {
        title: "What You Do: Scanner Gantry & SARIF Review",
        note: "Trigger Semgrep, Trivy, and npm-audit scans, then apply remediation patches to close severe hits.",
      },
      right: {
        title: "What You Get: Score Dial & Penalty Formula",
        note: "Measured score (for example 76 rising to 91) backed by explicit severity deductions.",
      },
    },
    {
      id: "serah-terima",
      kicker: "Stage 05 / 05",
      title: "Handover",
      body: "Once stage five clears, verify three audit documentation volumes on the left and collect three release packages on the right.",
      artifact: `${DELIVERABLE_FILES.length} outputs`,
      left: {
        title: "What You Do: Inspect 3 Audit Volumes",
        note: "Review the Manual Book, ISO 27001 Report, and Traceability Matrix. Click an icon to flip open the pages.",
      },
      right: {
        title: "What You Get: ZIP Package, GitHub Repo & Badge",
        note: "Download secret-free source code ZIP, push stage-by-stage commits to GitHub, and enable your score badge.",
      },
    },
  ].map((b, i) => ({ ...b, ...STAGES[i], at: AT[i] })),
  limits: [
    "The generated ISO report is a concept, not a formal certification.",
    "Scanners do not catch every class of vulnerability; human review is still required.",
    "The score rates detected findings; it is not a guarantee of no flaws.",
  ],
  ui: {
    brand: "FUSE · Evidence Corridor",
    stages: "Stages",
    nav: "Corridor navigation",
    left: "Left",
    right: "Right",
    front: "Front",
    back: "Back",
    forward: "Forward",
    enterHint: "Click 'Enter the corridor' to explore in 3D · Scroll down for product details",
    roomHint: "WASD / Arrows / Mouse wheel = walk end to end · Shift = sprint · Drag / Q / E = look 360° · Click icons above 3D objects",
    holdHint: "Hold Forward/Back, WASD or arrows to walk freely",
    nextStage: "Stage",
    bookHint: "Drag or click a page · ← → turn · Esc back",
    openBook: "Open book",
    closeBook: "Close book",
    prevPage: "Previous page",
    nextPage: "Next page",
    bookGroup: "Book",
    bookClosed: "Book closed",
    lecterns: "Lecterns",
    leaveBook: "Step back",
    animLabel: "3D Motion",
    playAnim: "Play animation",
    pauseAnim: "Pause animation",
    inspect: "360° 3D Inspection",
    spinHint: "Drag canvas to rotate object 360°",
    close: "Close",
    artifact: "3D Object Details",
    contents: "Contents",
    chapter: "Chapter",
    notes: "Notes",
    sideLeft: "left",
    sideRight: "right",
    roleAction: "What You Do",
    roleOutput: "What You Get",
    bulletsActionTitle: "What You Do in Studio",
    bulletsOutputTitle: "Verified Output & Evidence",
    clickMarkerHint: "Click to read explanation",
    stageObjects: "Objects at this stage",
    prevItem: "Previous Object",
    nextItem: "Next Object",
    discovered: (n, total) => `Objects inspected: ${n} / ${total}`,
    stage: (n, title) => `Stage ${n} of 5, ${title}.`,
    looking: (side, title) => ` Looking ${side}: ${title}.`,
    entrance: "Corridor entrance vestibule.",
    entranceLabel: "Entrance",
    vestibuleLabel: "Entrance Vestibule",
    releaseChamberLabel: "Release Portal",
    portalLoopHint: "You reached the Release Portal. Keep walking forward to loop seamlessly back to the entrance.",
    portalWrappedForward: "Looped seamlessly to Entrance Vestibule",
    portalWrappedBack: "Looped seamlessly to Release Portal",
    backHint: "Click to go back",
    soundOn: "Audio on",
    soundOff: "Hall audio",
    tourStart: "Auto-tour",
    tourStop: "Stop tour",
    mapToggle: "Floorplan",
    sealsLabel: (n, total) => `Seals ${n}/${total}`,
    allSealsUnlocked: "All 5 stage seals verified! Release Chamber illuminated.",
    proofLabel: "Real FUSE Evidence Artifact",
    simRunning: "3D simulation active...",
    releaseExit: "RELEASE →",
    releaseCta: "See all 6 outputs ↓",
    exitCorridor: "Exit corridor",
  },
  page: {
    problemKicker: "Problem",
    problemTitle: "AI writes fast. Testing is not its job.",
    problemStat: "of AI-generated code contained OWASP Top 10 flaws in Veracode's testing. The writing did not fail; nobody checked before it shipped.",
    problemBody: "FUSE moves that check into the flow: five stages run on the server, and the release stops while any of them lacks evidence.",
    dioramaLabel: "3D Exhibit Turntable",
    dioramaHint: "Drag canvas to orbit 360° · switch stage below",
    studioLede: "Three active panels inside the FUSE workspace: guided sub-steps with AI, deterministic security scanning, and ISO/IEC 27001:2022 control mapping.",
    outputsKicker: "Outputs",
    outputsTitle: "Six handover-ready artefacts.",
    outputsBody: "Each stage locks its evidence on the server. Once stage five passes, audit documents, the traceability matrix, and clean source code unlock for download.",
    vaultKicker: "3D Deliverable Vault",
    vaultHint: "Drag to spin the 3D pedestal · click any file to spotlight its volume",
    limitsKicker: "Limits",
    limitsTitle: "What we do not promise.",
    ctaKicker: "Start",
    ctaTitle: "Build your website, then prove it.",
    ctaBody: "Free for your first project. The five stages run automatically; you only close the findings.",
    ctaPrimary: "Start a project",
    ctaSecondary: "See templates",
  },
  scene: {
    prompt: "Business web app + admin dashboard",
    requirements: ["Admin requires login", "Passwords hashed with argon2id", "Parameterised queries", "Secrets in env"],
    dataItems: [["Catalog", "Pages"], ["Orders", "Roles"], ["Email", "Phone"]],
    stack: "Recommended stack",
    aiWriting: "Design Studio writing HTML…",
    hero: ["Service portal,", "secure by design."],
    heroSub: "Strong auth, structured data.",
    cta: "Open dashboard",
    products: ["Auth Module", "Data Manager", "Audit Log"],
    savedHtml: "✓ hi-fi · saved as HTML",
    boundary: "trust boundary",
    stride: ["Spoofing", "Tampering", "Info. disclosure", "Elevation"],
    mitigations: ["Rate limit + MFA", "Server validation", "Role-based access", "Server role check"],
    rejected: "✕ REJECTED",
    used: "✓ PARAMETERISED",
    safe: "401 · safe",
    skipped: "skipped",
    fixed: "fixed",
    score: "SECURITY SCORE",
    ready: "✓ ready",
    locked: "locked",
    deliverables: ["Manual Book", "ISO 27001 report", "Traceability matrix", "Source code", "GitHub repo", "Public badge"],
    actionTag: "WHAT YOU DO",
    outputTag: "WHAT YOU GET",
    structure: {
      layers: ["01 · BROWSER", "02 · SERVER", "03 · DATABASE"],
      parts: [["session", "form"], ["page", "route"], ["tables", "index"]],
      caption: "Separate parts, assembled into one structure.",
    },
  },
};

export const COPY: Record<Lang, Copy> = { id: ID, en: EN };
