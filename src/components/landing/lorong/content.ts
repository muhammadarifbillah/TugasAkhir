/**
 * What a visitor reads when they click a piece of the room.
 *
 * DETAILS: one paragraph per station side (left, right) — what the illustration
 * actually shows. ARTIFACTS: the six hand-over items, keyed by ARTIFACT_IDS and
 * in the same order as DELIVERABLE_FILES, so a click on the ZIP explains the ZIP.
 */
import type { Lang } from "./copy";

export const ARTIFACT_IDS = ["manual", "iso", "matrix", "source", "repo", "badge"] as const;
export type ArtifactId = (typeof ARTIFACT_IDS)[number];

export interface Artifact {
  id: ArtifactId;
  title: string;
  body: string;
}

const ID_DETAILS: { left: string; right: string }[] = [
  {
    left: "Empat kartu kebutuhan ber-ID (REQ-SEC-001…004). Tiap kartu memikul satu task NIST SP 800-218 dan satu kontrol ISO 27001, dan ID yang sama dipakai lagi sebagai baris uji di tahap pengujian — jadi tidak ada kebutuhan yang hilang di tengah jalan.",
    right: "Tiga kotak memilah setiap field: public, sensitive, dan PII. PII masuk kotak terkunci dengan retensi terbatas, sementara stack (Next.js, PostgreSQL, Prisma, Vercel) dipilih dari kebutuhan yang sudah tercatat, bukan dari selera.",
  },
  {
    left: "Potongan layar tersebar di udara — hero, menu, keranjang — lalu merapat satu per satu menjadi halaman HTML hi-fi. Hasilnya bukan gambar mati: berkas HTML-nya bisa dibuka di browser dan diklik seperti aplikasi sungguhan.",
    right: "Tiga kotak bertumpuk — browser, Next.js, PostgreSQL — dengan garis batas kepercayaan di server. Empat kelas STRIDE (spoofing, tampering, information disclosure, elevation) diuji satu per satu; ancaman tanpa mitigasi tidak diberi jalan lewat.",
  },
  {
    left: "Editor menulis berkas dari layar yang sudah disetujui: package.json, .env.example, README, dan security.yml. Setelah berkas wajib lengkap, run.json menyegel proyek — skema, daftar berkas, dan tahap yang sudah lulus — sehingga keadaan proyek bisa diulang persis.",
    right: "String berbahaya seperti ' OR 1=1 -- diarahkan ke perisai parameter dan pecah di sana. Yang sampai ke database hanya nilai, bukan potongan SQL, sehingga injeksi tidak punya tempat untuk menempel.",
  },
  {
    left: "Kota kode disapu laser sambil empat drone memindai: semgrep untuk pola tak aman, trivy untuk dependensi dan image, npm-audit untuk paket Node, pip-audit dilewati karena proyek ini Node. Temuan menyala sebagai mercusuar; makin terang, makin tinggi keparahannya.",
    right: "Skor dihitung, bukan dikira: 100 − (20·critical + 10·high + 4·medium + 1·low). Contoh ini mulai dari 76 setelah pemindaian, lalu naik ke 91 ketika temuan high dan medium ditutup — angka yang sama muncul di lencana README.",
  },
  {
    left: "Tiga podium dokumen: Manual Book, Laporan ISO 27001, dan Matriks keterlacakan. Klik podium untuk maju membacanya; tiap buku punya lima bab di empat lembar berengsel. Seret atau klik halaman, ← → membalik, Esc menutup lalu kembali. Isinya ditulis dari data proyek, bukan templat kosong.",
    right: "Tiga podium bukti: kode sumber ZIP, repo GitHub, dan lencana skor. Bukunya berupa katalog: isi ZIP dan cara menjalankannya, satu commit per tahap dengan run.json-nya, serta asal angka lencana dan siapa yang boleh melihatnya.",
  },
];

const EN_DETAILS: { left: string; right: string }[] = [
  {
    left: "Four requirement cards with IDs (REQ-SEC-001…004). Each one carries a NIST SP 800-218 task and an ISO 27001 control, and the same ID comes back as a test row at the testing stage — so no requirement quietly disappears on the way.",
    right: "Three bins sort every field: public, sensitive and PII. PII goes into the locked bin with limited retention, while the stack (Next.js, PostgreSQL, Prisma, Vercel) is chosen from the recorded requirements rather than taste.",
  },
  {
    left: "Screen pieces float apart — hero, menu, cart — then close in one by one into a hi-fi HTML page. It is not a flat picture: the HTML file opens in a browser and clicks like a real app.",
    right: "Three stacked boxes — browser, Next.js, PostgreSQL — with the trust boundary drawn at the server. Four STRIDE classes (spoofing, tampering, information disclosure, elevation) are tested one by one; a threat with no mitigation gets no way through.",
  },
  {
    left: "An editor writes files from the approved screen: package.json, .env.example, README and security.yml. Once the required files are complete, run.json seals the project — schema, file list, stages already passed — so the state can be rebuilt exactly.",
    right: "A hostile string like ' OR 1=1 -- is aimed at the parameter shield and shatters there. Only values reach the database, never a SQL fragment, so injection has nothing to attach to.",
  },
  {
    left: "A code city is swept by a laser while four drones scan: semgrep for unsafe patterns, trivy for dependencies and images, npm-audit for Node packages, pip-audit skipped because this project is Node. Findings light up as beacons; brighter means more severe.",
    right: "The score is computed, not guessed: 100 − (20·critical + 10·high + 4·medium + 1·low). This sample starts at 76 after the scan and climbs to 91 once high and medium findings close — the same number the README badge shows.",
  },
  {
    left: "Three document lecterns: Manual Book, ISO 27001 report and traceability matrix. Click a lectern to step up and read; each book has five chapters on four hinged leaves. Drag or click a page, ← → turn, Esc closes and then steps back. The text comes from the project data, not a blank template.",
    right: "Three proof lecterns: source ZIP, GitHub repo and score badge. Their books are catalogues: what the ZIP holds and how to run it, one commit per stage with its run.json, and where the badge number comes from and who may see it.",
  },
];

const ID_ARTIFACTS: Artifact[] = [
  {
    id: "manual",
    title: "Manual Book · PDF",
    body: "Lima bab: Overview, Project Structure, Getting Started, Security Notes, Deployment. Ditulis dari run.json proyek, jadi isinya sama dengan bukti yang tersimpan — bukan templat kosong.",
  },
  {
    id: "iso",
    title: "Laporan ISO 27001 · PDF",
    body: "Pemetaan kontrol A.5–A.8 ke bukti tiap tahap, lengkap dengan status terbuka/tertutup. Ini dokumen kesiapan audit, bukan sertifikat resmi.",
  },
  {
    id: "matrix",
    title: "Matriks keterlacakan · Markdown",
    body: "Satu baris per permintaan: permintaan → REQ-SEC → task NIST → temuan pemindai → status. Berkas .md biasa, bisa dibuka di editor atau di-commit ke repo.",
  },
  {
    id: "source",
    title: "Kode sumber · ZIP",
    body: "Isi toko-kopi-senja-v1.zip: app/ (Next.js), prisma/ (schema + migrasi), package.json, .env.example, README.md, security.yml, dan run.json. Pakai: unzip, npm install, npm run dev. Rahasia asli tidak ikut — hanya contoh di .env.example.",
  },
  {
    id: "repo",
    title: "Repo GitHub",
    body: "Satu commit per tahap, masing-masing membawa run.json-nya sendiri, sehingga audit bisa mengulang keadaan proyek persis seperti saat tahap lulus.",
  },
  {
    id: "badge",
    title: "Lencana publik · /api/badge",
    body: "Data publik skor 91: skor, kemajuan tahap, kerangka acuan, dan waktu pembaruan. Hanya tampil bila proyek selesai dan pemiliknya mengizinkan. Angkanya dibaca dari hasil pemindaian terakhir, bukan diketik manual.",
  },
];

const EN_ARTIFACTS: Artifact[] = [
  {
    id: "manual",
    title: "Manual Book · PDF",
    body: "Five chapters: Overview, Project Structure, Getting Started, Security Notes, Deployment. Written from the project's run.json, so it matches the stored evidence rather than a blank template.",
  },
  {
    id: "iso",
    title: "ISO 27001 report · PDF",
    body: "Controls A.5–A.8 mapped to each stage's evidence, with open/closed status. An audit-readiness document, not a certificate.",
  },
  {
    id: "matrix",
    title: "Traceability matrix · Markdown",
    body: "One row per request: request → REQ-SEC → NIST task → scanner finding → status. A plain .md file you can open in any editor or commit to the repo.",
  },
  {
    id: "source",
    title: "Source code · ZIP",
    body: "Inside toko-kopi-senja-v1.zip: app/ (Next.js), prisma/ (schema + migrations), package.json, .env.example, README.md, security.yml and run.json. Use it with unzip, npm install, npm run dev. Real secrets are not included — only the examples in .env.example.",
  },
  {
    id: "repo",
    title: "GitHub repo",
    body: "One commit per stage, each carrying its own run.json, so an audit can replay the project exactly as it was when the stage passed.",
  },
  {
    id: "badge",
    title: "Public badge · /api/badge",
    body: "Public data for the 91 score: score, stage progress, framework and last update. Shown only when the project is complete and its owner opts in. The number is read from the latest scan, not typed by hand.",
  },
];

export const DETAILS: Record<Lang, { left: string; right: string }[]> = { id: ID_DETAILS, en: EN_DETAILS };
export const ARTIFACTS: Record<Lang, Artifact[]> = { id: ID_ARTIFACTS, en: EN_ARTIFACTS };

/** Detail copy for an artifact id, in the visitor's language. */
export function artifactOf(lang: Lang, id: string) {
  return ARTIFACTS[lang].find((a) => a.id === id) ?? null;
}
