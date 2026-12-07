/**
 * Copy for the "Lorong Bukti" lab, Indonesian and English.
 *
 * NIST/ISO per stage mirror src/lib/landing-facts.ts; lorong.test.ts pins both
 * languages against GATE_MAPPING so the lab cannot drift from the product.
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
  /** Scroll progress where this beat takes over (midway between two stops). */
  at: number;
  left: Side;
  right: Side;
}

/** Strings painted inside the 3D exhibits. */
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
    /** Label on the wall panels at each stage boundary. */
    nextStage: string;
    bookHint: string;
    openBook: string;
    closeBook: string;
    prevPage: string;
    nextPage: string;
    bookGroup: string;
    bookClosed: string;
    /** Group label of the three lectern buttons on one wall. */
    lecterns: string;
    /** Step back from the lectern being read. */
    leaveBook: string;
    video: string;
    play: string;
    pause: string;
    restart: string;
    seek: string;
    inspect: string;
    spinHint: string;
    close: string;
    artifact: string;
    contents: string;
    chapter: string;
    notes: string;
    sideLeft: string;
    sideRight: string;
    stage: (n: number, title: string) => string;
    looking: (side: string, title: string) => string;
    entrance: string;
    entranceLabel: string;
    watch: string;
    backHint: string;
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
    body: "Setiap rilis melewati lima tahap Secure SDLC, dari kebutuhan sampai serah terima. Hasilnya artefak, temuan pemindai, dan pemetaan ke ISO/IEC 27001:2022 yang bisa Anda periksa sendiri.",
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
      body: "Permintaan Anda diterjemahkan menjadi kebutuhan yang bisa diuji: setiap aturan keamanan diberi ID, dipetakan ke task NIST SP 800-218, lalu diuji ulang di tahap berikutnya.",
      artifact: "Kebutuhan REQ-SEC",
      left: { title: "Kebutuhan keamanan", note: "Empat kebutuhan ber-ID (REQ-SEC-001…004), masing-masing memikul satu task NIST dan satu kontrol ISO, dilacak sampai baris uji." },
      right: { title: "Kelas data & stack", note: "Data dipilah public / sensitive / PII; PII dikunci dengan retensi terbatas, dan stack dipilih dari kebutuhan, bukan selera." },
    },
    {
      id: "desain",
      kicker: "Tahap 02 / 05",
      title: "Desain & Arsitektur",
      body: "Peran, halaman, dan rute disusun lebih dulu; layar hi-fi ditulis langsung sebagai HTML yang bisa dibuka di browser. Model ancaman STRIDE selesai sebelum kode pertama.",
      artifact: "Layar hi-fi + STRIDE",
      left: { title: "Dari prompt ke layar hi-fi", note: "Potongan layar (hero, menu, keranjang) disebar, lalu dipasang otomatis menjadi HTML hi-fi yang bisa langsung dibuka." },
      right: { title: "Arsitektur & STRIDE", note: "Browser → Next.js → PostgreSQL, dengan batas kepercayaan di server. Empat kelas STRIDE diuji; jalur tanpa mitigasi ditolak." },
    },
    {
      id: "pengembangan",
      kicker: "Tahap 03 / 05",
      title: "Pengembangan Aman",
      body: "Kode ditulis dari layar yang sudah disetujui dengan pola aman sejak baris pertama: query berparameter, rahasia di variabel lingkungan, dan pipeline keamanan di CI.",
      artifact: "Kode + run.json",
      left: { title: "Kode yang ditulis", note: "Baris kode tumbuh, berkas wajib tersusun, lalu run.json menyegel proyek: skema, daftar berkas, dan tahap yang sudah lulus." },
      right: { title: "Anti-injeksi", note: "Input seperti ' OR 1=1 -- pecah di lapisan parameter; database hanya menerima nilai, tidak pernah potongan SQL." },
    },
    {
      id: "pengujian",
      kicker: "Tahap 04 / 05",
      title: "Pengujian & Audit",
      body: "Semgrep, Trivy, npm-audit, dan pip-audit memindai kode serta dependensi. Skor dihitung dari temuan (20 / 10 / 4 / 1 per level), lalu naik saat temuan ditutup.",
      artifact: "Temuan + skor",
      left: { title: "Pemindaian berjalan", note: "Empat pemindai berjalan berurutan di atas kota kode; pip-audit dilewati karena proyek ini Node. Tiap temuan menyala sesuai keparahan." },
      right: { title: "Skor dari rumus", note: "100 − (20·critical + 10·high + 4·medium + 1·low). Contoh ini turun ke 76 saat dipindai dan kembali ke 91 setelah temuan ditutup." },
    },
    {
      id: "serah-terima",
      kicker: "Tahap 05 / 05",
      title: "Serah Terima",
      body: "Setelah tahap kelima lulus, enam keluaran terbuka: Manual Book, laporan ISO 27001, matriks keterlacakan, ZIP sumber, repo GitHub, dan lencana skor untuk README.",
      artifact: `${DELIVERABLE_FILES.length} keluaran`,
      left: { title: "Dokumen", note: "Tiga podium: Manual Book, Laporan ISO 27001, Matriks keterlacakan. Klik podium untuk membaca bukunya." },
      right: { title: "Sumber & bukti", note: "Tiga podium: kode sumber ZIP, repo GitHub, lencana skor. Klik podium untuk membuka katalognya." },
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
    enterHint: "Gulir, klik, atau tekan ↓ untuk masuk",
    roomHint: "WASD atau panah = jalan ke arah pandang · seret atau Q/E = menoleh · klik pameran = lihat dekat",
    holdHint: "Tahan Maju/Mundur, WASD, atau panah untuk berjalan",
    nextStage: "Selanjutnya",
    bookHint: "Seret atau klik halaman · ← → balik · Esc kembali",
    openBook: "Buka buku",
    closeBook: "Tutup buku",
    prevPage: "Halaman sebelumnya",
    nextPage: "Halaman berikutnya",
    bookGroup: "Buku",
    bookClosed: "Buku tertutup",
    lecterns: "Podium",
    leaveBook: "Kembali",
    video: "Video",
    play: "Putar",
    pause: "Jeda",
    restart: "Ulang dari awal",
    seek: "Posisi video",
    inspect: "Periksa 360°",
    spinHint: "Seret untuk memutar 360°",
    close: "Tutup",
    artifact: "Isi keluaran",
    contents: "Daftar isi",
    chapter: "Bab",
    notes: "Catatan",
    sideLeft: "kiri",
    sideRight: "kanan",
    stage: (n, title) => `Tahap ${n} dari 5, ${title}.`,
    looking: (side, title) => ` Melihat ${side}: ${title}.`,
    entrance: "Pintu masuk lorong.",
    entranceLabel: "Pintu masuk",
    watch: "Putar video tahap ini",
    backHint: "Klik untuk kembali",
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
    studioLede: "Tiga panel nyata dari ruang kerja FUSE: percakapan terpandu per sub-langkah, status pemindaian keamanan, dan matriks kontrol ISO/IEC 27001:2022.",
    outputsKicker: "Hasil",
    outputsTitle: "Enam keluaran yang bisa Anda unduh.",
    outputsBody: "Setiap tahap menyimpan hasilnya di proyek. Setelah tahap kelima, dokumen dan kode terbuka untuk diunduh dan diserahkan ke klien atau auditor.",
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
    prompt: "Toko kopi daring + dasbor admin",
    requirements: ["Login wajib untuk admin", "Kata sandi di-hash argon2id", "Query berparameter", "Rahasia di env"],
    dataItems: [["Menu", "Harga"], ["Pesanan", "Stok"], ["Email", "No. HP"]],
    stack: "Stack rekomendasi",
    aiWriting: "AI menulis HTML…",
    hero: ["Kopi pagi,", "tanpa antre."],
    heroSub: "Pesan dari meja, ambil di bar.",
    cta: "Pesan sekarang",
    products: ["Kopi Susu", "Americano", "Croissant"],
    savedHtml: "✓ hi-fi · disimpan sebagai HTML",
    boundary: "batas kepercayaan",
    stride: ["Spoofing", "Tampering", "Info. disclosure", "Elevation"],
    mitigations: ["Rate limit + MFA", "Harga dihitung server", "Akses per peran", "Cek peran di server"],
    rejected: "✕ DITOLAK",
    used: "✓ BERPARAMETER",
    safe: "401 · aman",
    skipped: "dilewati",
    fixed: "diperbaiki",
    score: "SKOR KEAMANAN",
    ready: "✓ siap diunduh",
    locked: "terkunci",
    deliverables: ["Manual Book", "Laporan ISO 27001", "Matriks keterlacakan", "Kode sumber", "Repo GitHub", "Lencana publik"],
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
    body: "Every release passes five secure SDLC stages, from requirements to handover. The result is artifacts, scanner findings, and a mapping to ISO/IEC 27001:2022 you can inspect yourself.",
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
      body: "Your request becomes requirements you can test: every security rule gets an ID, maps to a NIST SP 800-218 task, and is checked again at the next stage.",
      artifact: "REQ-SEC requirements",
      left: { title: "Security requirements", note: "Four requirements with IDs (REQ-SEC-001…004), each carrying one NIST task and one ISO control, traced down to a test line." },
      right: { title: "Data classes & stack", note: "Data is sorted public / sensitive / PII; PII is locked with limited retention, and the stack follows the requirements, not taste." },
    },
    {
      id: "desain",
      kicker: "Stage 02 / 05",
      title: "Design & Architecture",
      body: "Roles, pages and routes come first; hi-fi screens are written directly as HTML you can open in a browser. The STRIDE model is finished before any code.",
      artifact: "Hi-fi screens + STRIDE",
      left: { title: "From prompt to hi-fi screen", note: "Screen pieces (hero, menu, cart) are spread out, then assembled into hi-fi HTML you can open and click right away." },
      right: { title: "Architecture & STRIDE", note: "Browser → Next.js → PostgreSQL, with the trust boundary at the server. Four STRIDE classes are tested; unmitigated paths are rejected." },
    },
    {
      id: "pengembangan",
      kicker: "Stage 03 / 05",
      title: "Secure Development",
      body: "Code is written from the approved screens with safe patterns from the first line: parameterised queries, secrets in env variables, and a security pipeline in CI.",
      artifact: "Code + run.json",
      left: { title: "Code being written", note: "Lines grow, required files stack up, then run.json seals the project: schema, file list, and the stages already passed." },
      right: { title: "Anti-injection", note: "Input like ' OR 1=1 -- shatters on the parameter layer; the database only receives values, never a SQL fragment." },
    },
    {
      id: "pengujian",
      kicker: "Stage 04 / 05",
      title: "Testing & Audit",
      body: "Semgrep, Trivy, npm-audit and pip-audit scan code and dependencies. The score is computed from findings (20 / 10 / 4 / 1 per level) and climbs as they close.",
      artifact: "Findings + score",
      left: { title: "Scan in progress", note: "Four scanners run in order over the code city; pip-audit is skipped because this project is Node. Each finding lights up by severity." },
      right: { title: "Score by formula", note: "100 − (20·critical + 10·high + 4·medium + 1·low). This sample drops to 76 on the scan and returns to 91 once findings close." },
    },
    {
      id: "serah-terima",
      kicker: "Stage 05 / 05",
      title: "Handover",
      body: "Once stage five passes, six outputs unlock: Manual Book, ISO 27001 report, traceability matrix, source ZIP, GitHub repo, and a score badge for your README.",
      artifact: `${DELIVERABLE_FILES.length} outputs`,
      left: { title: "Documents", note: "Three lecterns: Manual Book, ISO 27001 report, traceability matrix. Click one to read its book." },
      right: { title: "Source & proof", note: "Three lecterns: source ZIP, GitHub repo, score badge. Click one to open its catalogue." },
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
    enterHint: "Scroll, click or press ↓ to enter",
    roomHint: "WASD or arrows = walk where you look · drag or Q/E = turn · click an exhibit = close-up",
    holdHint: "Hold Forward/Back, WASD or the arrows to walk",
    nextStage: "Next",
    bookHint: "Drag or click a page · ← → turn · Esc back",
    openBook: "Open book",
    closeBook: "Close book",
    prevPage: "Previous page",
    nextPage: "Next page",
    bookGroup: "Book",
    bookClosed: "Book closed",
    lecterns: "Lecterns",
    leaveBook: "Step back",
    video: "Video",
    play: "Play",
    pause: "Pause",
    restart: "Restart",
    seek: "Video position",
    inspect: "Inspect 360°",
    spinHint: "Drag to spin 360°",
    close: "Close",
    artifact: "What is inside",
    contents: "Contents",
    chapter: "Chapter",
    notes: "Notes",
    sideLeft: "left",
    sideRight: "right",
    stage: (n, title) => `Stage ${n} of 5, ${title}.`,
    looking: (side, title) => ` Looking ${side}: ${title}.`,
    entrance: "Corridor entrance.",
    entranceLabel: "Entrance",
    watch: "Play this stage's video",
    backHint: "Click to go back",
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
    studioLede: "Three live panels from the FUSE workspace: guided sub-step chat, security scan status, and the ISO/IEC 27001:2022 control crosswalk.",
    outputsKicker: "Outputs",
    outputsTitle: "Six outputs you can download.",
    outputsBody: "Each stage stores its results in the project. After stage five, documents and code unlock for download and handover to a client or auditor.",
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
    prompt: "Online coffee shop + admin dashboard",
    requirements: ["Admin requires login", "Passwords hashed with argon2id", "Parameterised queries", "Secrets in env"],
    dataItems: [["Menu", "Prices"], ["Orders", "Stock"], ["Email", "Phone"]],
    stack: "Recommended stack",
    aiWriting: "AI writing HTML…",
    hero: ["Morning coffee,", "no queue."],
    heroSub: "Order from your table, pick up at the bar.",
    cta: "Order now",
    products: ["Iced Latte", "Americano", "Croissant"],
    savedHtml: "✓ hi-fi · saved as HTML",
    boundary: "trust boundary",
    stride: ["Spoofing", "Tampering", "Info. disclosure", "Elevation"],
    mitigations: ["Rate limit + MFA", "Server-side prices", "Role-based access", "Server role check"],
    rejected: "✕ REJECTED",
    used: "✓ PARAMETERISED",
    safe: "401 · safe",
    skipped: "skipped",
    fixed: "fixed",
    score: "SECURITY SCORE",
    ready: "✓ ready",
    locked: "locked",
    deliverables: ["Manual Book", "ISO 27001 report", "Traceability matrix", "Source code", "GitHub repo", "Public badge"],
    structure: {
      layers: ["01 · BROWSER", "02 · SERVER", "03 · DATABASE"],
      parts: [["session", "form"], ["page", "route"], ["tables", "index"]],
      caption: "Separate parts, assembled into one structure.",
    },
  },
};

export const COPY: Record<Lang, Copy> = { id: ID, en: EN };
