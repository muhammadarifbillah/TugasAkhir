/**
 * Isi halaman Panduan: bagian A (`use`) memakai FUSE, bagian B (`setup`)
 * menjalankan aplikasi secara lokal.
 *
 * Konten ditulis sebagai blok terstruktur, bukan Markdown, supaya halaman tidak
 * butuh parser atau dependensi baru. Label tombol dikutip persis dari kamus;
 * `guide.test.ts` mencocokkannya dengan kamus dan kode (jenis situs, tema,
 * pemindai, pintasan, variabel .env) dan memastikan blok kode identik di
 * kedua bahasa.
 */
import { PROVIDER_CATALOG } from "./ai/provider-catalog";

export type GuideBlock =
  | { kind: "p"; text: string }
  | { kind: "code"; text: string }
  | { kind: "steps"; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] }
  | { kind: "note"; text: string };

export interface GuideSection {
  id: string;
  part: "use" | "setup";
  title: string;
  blocks: GuideBlock[];
}

const PROVIDER_COUNT = PROVIDER_CATALOG.length;

// The custom provider has no base URL in .env; each user sets it up in Settings.
const providerRows = (local: string, noKey: string) =>
  PROVIDER_CATALOG.filter((p) => !p.baseUrlEditable).map((p) => [
    p.name.replace("(local)", local),
    p.code,
    p.defaultModel,
    p.keyRequired ? (p.keyHint ?? "-") : noKey,
  ]);

const providersEn: Extract<GuideBlock, { kind: "table" }> = {
  kind: "table",
  head: ["Provider", "DEFAULT_AI_PROVIDER", "DEFAULT_AI_MODEL", "Example API key"],
  rows: providerRows("(local)", "No API key needed"),
};

const providersId: Extract<GuideBlock, { kind: "table" }> = {
  kind: "table",
  head: ["Provider", "DEFAULT_AI_PROVIDER", "DEFAULT_AI_MODEL", "Contoh API key"],
  rows: providerRows("(lokal)", "Tanpa API key"),
};

const CODE = {
  clone: "git clone <url-repo>\ncd <folder-repo>\nnpm install",
  generate: "npm run db:generate",
  secrets: "openssl rand -base64 32   # AUTH_SECRET\nopenssl rand -hex 32      # ENCRYPTION_MASTER_KEY",
  gemini: 'DEFAULT_AI_PROVIDER="gemini"\nDEFAULT_AI_MODEL="gemini-flash-latest"\nDEFAULT_AI_API_KEY="your-api-key-here"',
  dbCheck: 'docker ps -a --filter "name=secure-sdlc"',
  dbRun: "docker run --name secure-sdlc-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=secure_sdlc -p 5432:5432 -d postgres:16-alpine",
  dbStart: "docker start secure-sdlc-db",
  migrate: "npm run db:migrate\nnpm run db:seed",
  seedOut: `Seeded ${PROVIDER_COUNT} providers, 5 stages, 42 NIST SSDF controls.`,
  dev: "npm run dev\n# Ready in http://localhost:3000",
};

const allFor = (copyEnv: string) => `# 1. Get the code and install dependencies
git clone <url-repo>
cd <folder-repo>
npm install
# 2. Prisma Client
npm run db:generate
# 3. .env: copy the template, then fill it in
${copyEnv} .env.example .env
# 4. Database (Docker Desktop must be running)
${CODE.dbRun}
# 5. Migrations and seed
npm run db:migrate
npm run db:seed
# 6. Dev server, then open http://localhost:3000
npm run dev`;

const WINDOWS = "Windows (PowerShell)";
const UNIX = "macOS / Linux";

// Satu blok per OS, isinya jalan dari atas ke bawah tanpa diedit; label sama di kedua bahasa.
const perOs = (windows: string, unix: string): GuideBlock[] => [
  { kind: "p", text: WINDOWS },
  { kind: "code", text: windows },
  { kind: "p", text: UNIX },
  { kind: "code", text: unix },
];

const copyEnv = perOs("copy .env.example .env", "cp .env.example .env");
const resetNext = perOs("Remove-Item -Recurse -Force .next\nnpm run dev", "rm -rf .next\nnpm run dev");
const allCommands = perOs(allFor("copy"), allFor("cp"));

export const GUIDE: Record<"en" | "id", GuideSection[]> = {
  id: [
    {
      id: "sign-in",
      part: "use",
      title: "Masuk atau daftar",
      blocks: [
        {
          kind: "p",
          text: "Buka halaman “Masuk” dari landing. Belum punya akun? Pilih “Daftar” untuk membuat akun dengan email dan kata sandi (minimal 8 karakter), lalu masuk dengan akun itu. Tombol “Lanjutkan dengan GitHub” bekerja bila OAuth GitHub sudah diisi di .env.",
        },
        {
          kind: "note",
          text: "Saat menjalankan lokal, tombol “Masuk dengan Akun Dev (lokal)” muncul di luar mode production sehingga Anda bisa mencoba tanpa mendaftar.",
        },
      ],
    },
    {
      id: "ai-key",
      part: "use",
      title: "Pasang kunci AI di Pengaturan",
      blocks: [
        {
          kind: "steps",
          items: [
            "Buka Pengaturan dari menu atas, lalu bagian “Model AI & Kunci API”.",
            "Klik “Tambah Kunci API”, pilih penyedia, tempel kunci API Anda, lalu simpan. “Uji koneksi” memastikan kunci bekerja.",
            "Klik “Tambah model” untuk memilih model dari kunci itu, lalu “Jadikan default” bila perlu.",
          ],
        },
        {
          kind: "p",
          text: "Kunci dienkripsi dengan AES-256-GCM dan tidak pernah dikirim ke browser. Tanpa kunci (dan tanpa DEFAULT_AI_API_KEY di server), chat AI di studio tidak bisa dipakai.",
        },
        {
          kind: "p",
          text: "Setelah memilih penyedia, kartu petunjuk menampilkan langkah singkat, tautan “Ambil API key” (bila halaman kuncinya diketahui) dan contoh format kunci (bila didokumentasikan). Bila uji gagal, pesannya menyebut sebabnya: kunci salah, saldo habis, wilayah diblokir, model tidak tersedia, base URL salah, waktu habis, atau alamat diblokir. Bila kunci valid tetapi modelnya sudah tidak tersedia, pilih atau ketik model lain di “Model untuk uji”.",
        },
        {
          kind: "note",
          text: "“Kustom (OpenAI-compatible)” untuk endpoint lain yang mengikuti API OpenAI: isi base URL (https, biasanya berakhiran /v1), kunci API dan nama model. Base URL disimpan bersama kuncinya; untuk mengubahnya, kunci harus dimasukkan lagi. Demi keamanan, alamat lokal atau jaringan internal (localhost, 10.x, 192.168.x, dan sejenisnya) ditolak, kecuali operator server mengisi ALLOW_LOCAL_AI_ENDPOINTS=true. Alamat link-local (169.254.x termasuk metadata cloud, dan IPv6 fe80) selalu ditolak.",
        },
      ],
    },
    {
      id: "new-project",
      part: "use",
      title: "Membuat proyek baru",
      blocks: [
        {
          kind: "p",
          text: "Klik “Proyek Baru” di dasbor. Wizard punya tujuh langkah: Jenis, Tema, Desain, Pengalaman Pengguna, Kebutuhan, Keamanan, dan Detail. Semua pilihan mulai kosong; FUSE hanya menandai sarannya dengan “Disarankan”. Isian berlabel “Wajib” harus Anda pilih, dan tombol untuk lanjut baru bekerja setelah semuanya terisi; pesan di sampingnya menyebut yang masih kurang. Isian lain boleh dibiarkan kosong: proyek lalu memakai sarannya, dan itu tertulis di kelompoknya serta di langkah Detail. “Pakai saran untuk yang belum dipilih” di langkah 2 sampai 6 mengisi yang masih kosong dan punya saran di langkah itu, dan “Urungkan” mengosongkannya lagi. Untuk melepas pilihan yang aktif, klik dua kali, atau tekan “Hapus pilihan” di kelompoknya. Hanya kontrol keamanan serta teks seperti deskripsi dan persyaratan yang terisi sendiri; teksnya berlabel “Otomatis”. Tombol ⓘ menjelaskan satu pilihan beserta gambarnya. Pilihan yang tidak lagi cocok, misalnya setelah platform diganti, disesuaikan dan disebutkan di langkahnya. Isian Anda tersimpan sebagai draf di browser ini, tanpa token GitHub.",
        },
        {
          kind: "steps",
          items: [
            "Jenis: pilih salah satu dari 18 jenis situs atau Kustom. Kartunya dikelompokkan per rak (saring lewat tombol kelompok atau kotak cari): Toko Online / E-Commerce, Marketplace, Portal Pembelajaran / LMS, Sekolah & Kampus, Dasbor SaaS, Profil Perusahaan, Portofolio Pribadi, Backend REST API, Dokumentasi & Basis Pengetahuan, Portal Berita, Blog, Komunitas & Forum, Nirlaba & Donasi, Lowongan Kerja, Booking Klinik, Restoran & Kafe, Hotel & Penginapan, Acara & Tiket. Kustom selalu tampil, apa pun saringannya. Klik kartu untuk membuka penjelasannya di dekat kartu itu. Isinya ringkasan, cocok untuk, halaman yang dibuat, fitur inti, fitur AI tersedia, hal yang diperiksa keamanannya (dengan tahap serta kode NIST dan ISO), serta tema dan tata letak yang disarankan. Penjelasan ditutup dengan tombol tutup atau Esc. Klik “Pilih fitur” di dalamnya untuk memilih jenis itu; untuk Kustom tombolnya “Pakai Kustom”. Untuk jenis selain Kustom, muncul daftar fitur dengan kotak centang dalam empat kelompok: Fitur inti (tombol “Pilih fitur inti” mencentang semuanya), Fitur tambahan, Fitur AI (berlabel “AI”, butuh kunci penyedia AI milik Anda sendiri di situs jadi), dan Fitur modern umum (terlipat, jumlah yang dipilih tetap tampil). Daftarnya mulai kosong dan perlu minimal satu fitur; fitur bertanda “Perlu akun Anda sendiri di penyedia layanan” memakai akun Anda di layanan pihak ketiga, dan catatan “Pemeriksaan keamanan” menyebut pemeriksaan yang terkait dengan fitur itu. Tombol ⓘ di samping kotak fitur membuka penjelasannya: apa yang dilakukan, contoh penggunaan, data yang ditangani, pemeriksaan keamanan dengan kodenya, dan untuk fitur AI juga kunci AI, risikonya, serta pengaman yang diminta FUSE. Esc pertama menutup penjelasan, Esc berikutnya menutup pop-up. Pemeriksaan keamanan tiap fitur dikirim ke AI dan ditinjau di Tahap Pengujian; pemindai otomatis memeriksa seluruh kode, bukan per fitur. Klik “Setuju”, lalu pilih Platform di bawah kartu jenis: Web, Mobile, atau keduanya. Bila jenisnya Anda ganti belakangan, pilihan Anda tetap ada selama masih cocok; yang tidak cocok disebut FUSE beserta alasannya. Peran pengguna dan langkah Keamanan dimulai dari awal, karena jenis situs lain punya pengguna yang berbeda dan bisa butuh perlindungan lain. “Urungkan” mengembalikan semuanya.",
            "Tema: pilih tampilan situs dari 17 tema dalam empat kelompok, masing-masing dengan tiga palet warna. Modern: Kaca, Lembut, Minimalis, Neumorfik, Aurora. Profesional: Korporat, Majalah, Swiss, Akademik. Ekspresif: Brutalis, Clay, Ceria (Memphis), Organik, Riso. Gelap & teknis: Terminal, Neon, Mewah. Tombol kelompok di atas kartu menyaring daftar; bila jenis situs sudah dipilih, saringan “Disarankan” aktif lebih dulu dan tema yang cocok untuk jenis itu berlabel “Disarankan” (saran ini pertimbangan desain FUSE). Temanya harus Anda pilih sendiri; sebelum itu pratinjau menampilkan tema pertama yang disarankan (untuk Kustom: Kaca). Palet boleh dilewati: situs lalu memakai palet pertama tema itu. Tema yang dipilih tetap tampil walau tersembunyi oleh saringan, berlabel “Pilihan Anda”. Tombol ⓘ pada kartu tema membuka penjelasannya: deskripsi, karakter, jenis situs yang cocok, ciri visual (sudut, bayangan, garis tepi, huruf), dan ketiga paletnya; palet dan gaya tata letak punya tombol ⓘ sendiri. Di bawah tema ada Gaya tata letak (opsional), tiap pilihan dengan gambar pola halamannya: Visual (galeri), Editorial, Ringkas, atau “Biarkan AI memilih” (sama dengan bila dilewati). Gaya yang cocok untuk jenis Anda berlabel “Disarankan”. FUSE memetakan gaya itu ke tiap halaman: beranda, halaman daftar, dan halaman detail mengikuti gaya. Empat jenis halaman selalu memakai pola baku: artikel, dokumentasi, dan halaman Tentang memakai satu kolom lebar baca nyaman (area konten); login, checkout, dan booking memakai formulir satu kolom; keranjang, konfirmasi, dan tiket memakai satu kolom sempit: item dan total atau rincian konfirmasi, tanpa isian tambahan kecuali kode promo bila fitur itu dipilih; panel penjual/admin, akun pelanggan, dan dasbor pemberi kerja memakai sidebar + konten. Bila semua halaman suatu jenis berpola baku (misalnya Dasbor SaaS), pilihan gaya tidak ditampilkan. Pratinjau menampilkan dua halaman dan langsung berubah.",
            "Desain: pilih Mode warna dan Navigasi. Gambar, gaya ikon, kepadatan, ukuran teks, animasi, identitas merek, logo, dan sumber konten opsional. Bilah bawah hanya tersedia bila platform Mobile dipilih. Pratinjau di sampingnya mengikuti pilihan Anda.",
            "Pengalaman Pengguna: pilih Tujuan utama pengunjung dan minimal satu Bahasa konten. Prioritas perangkat, aksesibilitas, nada bahasa, alur, bantuan, dan koneksi pengunjung opsional. “Mobile dulu” hanya ditawarkan bila platform Mobile dipilih, jadi situs khusus Web tidak pernah dirancang untuk ponsel lebih dulu. Bila situs tidak butuh alur atau bantuan, pilih “Tidak perlu”; kartu yang sama ada di Integrasi, Regulasi, dan Operasional.",
            "Kebutuhan: pilih Peran pengguna (bisa ditambah peran Anda sendiri) dan Preferensi stack: “Biarkan AI memilih” (stack lalu ditentukan di Tahap 1) atau “Saya punya preferensi”. Untuk preferensi sendiri, ambil kombinasi siap pakai atau isi bahasa, framework, dan database. Saran integrasi mengikuti fitur Anda; fitur tambahan bisa ditunda ke fase berikutnya, dan skala serta target rilis bisa diatur.",
            "Keamanan: pilih Tingkat perlindungan, Data yang dikelola, dan Cara login. Bila situs tidak menyimpan data pribadi, pilih “Tidak ada data pribadi”; FUSE memberi tahu bila fitur atau integrasi Anda mengelola data yang belum dicentang, dan kontrol untuk data itu tetap ikut dalam daftar. Regulasi, operasional, dan masa simpan data opsional, dengan saran dari fitur, peran, dan data Anda. Dari semua jawaban itu, dan dari saran untuk yang belum dijawab, FUSE menyusun daftar kontrol keamanan. Kontrol wajib hanya bisa dimatikan dengan “Saya terima risiko tanpa kontrol ini”; AI diminta tidak membuat kontrol itu, dan risiko yang Anda terima tercatat di bagian Cakupan Tahap 1. Mengganti tingkat perlindungan mengembalikan kontrol ke otomatis; kontrol disarankan yang Anda matikan tetap mati, kecuali bila menjadi wajib.",
            "Detail: isi Nama. “Memakai saran” mendaftar isian opsional yang Anda biarkan kosong beserta saran yang dipakai, “Dibiarkan kosong” mendaftar yang tidak punya saran, dan “Ganti” membuka pertanyaannya. “Semua pilihan Anda” menampilkan setiap nilai beserta sumbernya (pilihan Anda, otomatis, atau disesuaikan) dengan tombol untuk mengubahnya, dan “Data yang akan dikirim” memperlihatkan isi yang diterima FUSE. Bahasa konten website, deskripsi, kanvas ide, catatan tampilan, dan persyaratan boleh diubah; deskripsi, kanvas ide, dan persyaratan ditulis otomatis dari pilihan Anda dan mengikutinya sampai Anda menulisnya sendiri. Di kotak GitHub (opsional), tempel personal access token bila belum tersimpan, lalu pilih “Sambungkan sekarang” (repo baru atau URL repo yang sudah ada) atau “Nanti saja”. Tombol ⓘ di samping Bahasa Konten Website dan Repo GitHub menjelaskan apa yang diatur bahasa konten, apa yang terjadi pada tiap pilihan GitHub, dan token yang dibutuhkan. Terakhir klik “Buat proyek”.",
          ],
        },
        {
          kind: "p",
          text: "Pilihan di wizard saling terhubung. Yang tidak cocok dengan jenis situs, platform, atau pilihan sebelumnya dilipat di bawah judul Tidak cocok untuk situs ini beserta alasannya; sebagian tetap bisa dibuka lewat “Situs saya memerlukannya”, sisanya dengan mengubah pilihan yang menjadi syaratnya. Pilihan Anda yang tidak lagi cocok akan disebutkan dan bisa diurungkan. Klik atau ketuk dua kali pilihan yang aktif, atau pakai “Hapus pilihan”, untuk melepasnya.",
        },
        {
          kind: "p",
          text: "Anda langsung masuk ke studio tahap Analisis & Kebutuhan. Semua pilihan Anda tersimpan di sana sebagai brief, sedangkan isi Tahap 1 masih kosong. Klik “Gunakan brief” untuk mengisinya, tanpa AI. “Periksa dengan AI” opsional, dan pilihan Anda masih bisa diubah lewat “Ubah brief” (jenis situs dan tema tetap). Bagian tentang Tahap 1 di bawah menjelaskan langkahnya. Bila GitHub gagal tersambung, proyek tetap dibuat dan repo bisa disambungkan nanti di tahap Serah Terima.",
        },
      ],
    },
    {
      id: "studio-basics",
      part: "use",
      title: "Dasar studio",
      blocks: [
        {
          kind: "p",
          text: "Kotak chat punya dua mode. “Rencana” untuk berdiskusi atau menyusun rencana terstruktur sebelum berkas diubah. “Bangun” untuk menerapkan kode dan hasil tahap dari rencana yang sudah disetujui.",
        },
        {
          kind: "table",
          head: ["Pintasan", "Fungsi"],
          rows: [
            ["Ctrl/⌘ + Enter", "Kirim pesan (Enter saja membuat baris baru)"],
            ["Ctrl/⌘ + Shift + Enter", "Setujui rencana aktif dan mulai membangun (“Setujui & Bangun”)"],
            ["Ctrl/⌘ + K", "Buka palet perintah"],
            ["Alt + 1–5", "Pindah ke tahap 1 sampai 5 yang sudah terbuka (di macOS: Option)"],
            ["Ctrl/⌘ + S", "Simpan berkas di editor kode (Ctrl/⌘ + Shift + S menyimpan semua)"],
          ],
        },
        {
          kind: "p",
          text: "Panel kiri mendaftar sub-langkah tiap tahap; klik satu baris untuk melihat hasilnya. Bilah “Langkah berikutnya” di bawah deretan tahap menampilkan sub-langkah yang sedang dikerjakan dengan tombol “Minta AI”, serta chip untuk sub-langkah lain yang belum terpenuhi. Di Tahap 1 yang memakai brief, bilah itu berisi “Buka brief” selama brief belum dipakai atau perubahannya belum diterapkan, dan “Buka Pengesahan” setelah semuanya terisi. Selama chat masih kosong, chip “Mulai cepat dari sub-langkah” juga menyiapkan prompt; di Tahap 1 yang memakai brief, chip itu langsung menjalankan pemeriksaan AI. Selama AI bekerja, “Batalkan” menghentikan permintaan itu; pesan Anda kembali ke kotak ketik. Panel keamanan di kanan berisi tab Skor, Saran, dan Kepatuhan; khusus di tahap Pengujian & Audit Keamanan ada juga tab Temuan, yang membawa ke daftar temuan di panel tengah, dan Ketertelusuran. Hasil setiap tahap di panel tengah dibagi menjadi beberapa bagian berjudul, misalnya “Kode” dan “Versi” di tahap Pengembangan. Tahap 1 yang memakai brief tidak punya tab Saran, karena temuan dan sarannya tampil di panel tengah.",
        },
      ],
    },
    {
      id: "stages",
      part: "use",
      title: "Lima tahap dan syarat selesai",
      blocks: [
        {
          kind: "table",
          head: ["Tahap", "Isi utama"],
          rows: [
            ["1. Analisis & Kebutuhan", "Cakupan, stack, persyaratan keamanan, klasifikasi data, temuan dan saran"],
            ["2. Desain & Arsitektur", "Desain UI, arsitektur, ancaman STRIDE, diagram, skema database"],
            ["3. Pengembangan Aman", "Frontend, scaffold, autentikasi, anti-injeksi, pengelolaan rahasia"],
            ["4. Pengujian & Audit Keamanan", "Pindai keamanan, skor, remediasi temuan"],
            ["5. Serah Terima & Hasil Akhir", "Buku manual, laporan kepatuhan, checklist rilis, ekspor"],
          ],
        },
        {
          kind: "p",
          text: "Sub-langkah berurutan: satu sub-langkah baru terpenuhi bila sub-langkah sebelumnya sudah terpenuhi. Tahap 2 sampai 5 masing-masing butuh minimal tiga rekomendasi keamanan. Tahap 1 yang memakai brief berbeda: sub-langkahnya terisi sekaligus dan jumlah rekomendasinya tidak ditentukan, tetapi isinya harus Anda sahkan dulu. Tombol “Selesaikan Tahap” aktif setelah semua sub-langkah terpenuhi; pada tahap terakhir tombolnya “Selesaikan Proyek”.",
        },
        {
          kind: "note",
          text: "Tahap Pengujian & Audit Keamanan baru bisa selesai bila tidak ada temuan kritis atau tinggi yang masih terbuka, baik dari pemindai maupun dari audit AI. Tahap Serah Terima butuh minimal satu hasil akhir yang dibuat sejak tahap itu dimulai: unduhan ZIP atau push ke GitHub. Unduhan SBOM tidak dihitung, begitu juga unduhan ZIP dari sebelum tahap Serah Terima dimulai: unduh ZIP lagi di tahap ini. Hasil akhir yang sudah tercatat tetap dihitung setelah “Kembali ke tahap ini”.",
        },
      ],
    },
    {
      id: "stage-one",
      part: "use",
      title: "Tahap 1: memakai dan mengesahkan brief",
      blocks: [
        {
          kind: "p",
          text: "Brief mencatat apa yang Anda inginkan; Tahap 1 memeriksa catatan itu, lalu Anda mengesahkannya sebagai acuan bagi tahap berikutnya. Halamannya punya tiga bagian: “Brief Anda”, “Pemeriksaan”, dan “Pengesahan”. Tabel “Apa beda brief dan Tahap 1?” ada di bagian pertama. Semuanya bisa diselesaikan tanpa kunci AI. Chat di Tahap 1 untuk bertanya dan meminta usulan; usulannya masuk ke bagian Pemeriksaan dan baru dipakai setelah Anda menerapkannya.",
        },
        {
          kind: "steps",
          items: [
            "Klik “Gunakan brief”. Cakupan, stack, keamanan, dan klasifikasi data terisi dari pilihan Anda, tanpa AI; buka barisnya di bagian “Pemeriksaan” untuk melihat isinya. Bila di wizard stack diserahkan ke AI, stack masih kosong: klik “Pilih stack sendiri”, atau “Minta usulan AI”, lalu centang dan terapkan usulannya di “Usulan perubahan”. Tahap 1 baru bisa disahkan setelah ada stack.",
            "Baca panel “Temuan & saran tambahan”. “Perlu diperhatikan” berasal dari pemeriksaan bawaan, tanpa AI: pilihan yang saling bertentangan dan isian penting yang masih kosong. “Perbaiki di brief” membuka bagian brief yang perlu diubah. Kecuali stack yang masih kosong, temuan ini boleh dibiarkan.",
            "Jika mau, klik “Periksa dengan AI” (butuh kunci AI). AI menilai semua pilihan bersama-sama. Di “Usulan perubahan”, centang yang Anda setujui lalu terapkan, atau klik “Abaikan”; brief tidak berubah sebelum Anda menerapkannya. “Temuan AI” berisi masalah yang dinilai tinggi atau kritis. Tahap 1 tetap bisa disahkan walaupun temuan itu ada. Yang Anda centang di sana dan di “Saran tambahan” diperhatikan AI di tahap berikutnya. Bila AI tidak menemukan apa-apa, itu juga hasil yang sah.",
            "Klik “Sahkan sebagai acuan”. Dialognya menampilkan isi yang Anda sahkan dan apa yang masih tersisa; klik “Sahkan sebagai acuan” sekali lagi di dialog itu. Setelah itu “Selesaikan Tahap” bisa dipakai.",
          ],
        },
        {
          kind: "p",
          text: "Setelah brief dipakai dan selama belum disahkan, isi Tahap 1 langsung mengikuti setiap perubahan lewat “Ubah brief”. Bila dialog itu ditutup sebelum perubahannya disimpan, FUSE bertanya dulu: “Buang perubahan?”. Setelah disahkan, isinya tetap seperti yang Anda sahkan. Bila perubahan brief membuatnya berbeda, lembar brief menampilkan perbedaannya; klik “Terapkan perubahan”, lalu sahkan lagi. Setelah menerapkan usulan AI, Tahap 1 juga perlu disahkan lagi. Bila Tahap 1 sudah selesai, buka lagi lewat “Kembali ke tahap ini” sebelum mengubah brief.",
        },
        {
          kind: "note",
          text: "Proyek lama yang isi Tahap 1-nya sudah berasal dari brief tidak perlu mengklik “Gunakan brief” lagi, kecuali bila tombol itu masih tampil untuk mengisi bagian yang masih kosong. Proyek yang lebih lama, yang Tahap 1-nya tidak menampilkan lembar brief, tetap memakai cara sebelumnya: Tahap 1 dikerjakan lewat chat AI dan butuh minimal tiga rekomendasi keamanan.",
        },
      ],
    },
    {
      id: "reopen",
      part: "use",
      title: "Tahap terkunci dan kembali ke tahap",
      blocks: [
        {
          kind: "p",
          text: "Tahap yang sudah selesai hanya bisa dilihat. Selama proyek belum selesai, Anda bisa membukanya lagi:",
        },
        {
          kind: "steps",
          items: [
            "Buka tahap yang sudah selesai dan klik “Kembali ke tahap ini”.",
            "Dialog konfirmasi menyebut tahap-tahap sesudahnya yang ikut dibuka ulang dan harus diselesaikan lagi.",
            "Konfirmasi. Hasil yang sudah ada tidak dihapus dan dipakai sebagai titik awal; versi proyek tetap sama (misalnya v1.0).",
          ],
        },
        {
          kind: "note",
          text: "Setelah “Selesaikan Proyek”, proyek selesai dan semua tahap hanya bisa dilihat. Satu pengecualian: kalau pindai ulang menemukan masalah baru, Tahap Pengujian bisa dibuka lagi lewat “Kembali ke tahap ini”; proyek kembali berstatus berjalan.",
        },
      ],
    },
    {
      id: "scan",
      part: "use",
      title: "Pemindaian keamanan dan cara membacanya",
      blocks: [
        {
          kind: "p",
          text: "Di tahap Pengujian & Audit Keamanan, buka bagian “Temuan” di panel tengah, lalu klik “Jalankan pindai keamanan”. FUSE menjalankan Semgrep dan Trivy di dalam container Docker terhadap kode proyek, ditambah npm-audit bila proyeknya Node (package.json) atau pip-audit bila proyeknya Python (requirements.txt). Kode harus sudah dihasilkan lebih dulu.",
        },
        {
          kind: "table",
          head: ["Tingkat", "Pengurang skor per temuan"],
          rows: [
            ["Kritis", "20"],
            ["Tinggi", "10"],
            ["Sedang", "4"],
            ["Rendah", "1"],
          ],
        },
        {
          kind: "p",
          text: "Skor dimulai dari 100 dan dikurangi sesuai tabel, minimal 0. Label “Terverifikasi pemindai” berarti skor berasal dari pemindai; “Kedaluwarsa” berarti kode berubah setelah pindai terakhir, jadi jalankan pindai lagi. Selama skor kedaluwarsa, tahap Pengujian belum bisa diselesaikan dan perbaikan belum dihitung. Pindai ulang juga bisa dijalankan di tahap Pengujian yang sudah selesai; bila hasilnya menemukan temuan kritis atau tinggi, studio menawarkan untuk membuka tahap itu lagi. Saring temuan menurut tingkat atau alat.",
        },
        {
          kind: "p",
          text: "Klik “Perbaiki dengan AI” pada satu temuan untuk meminta patch, atau perbaiki semua sekaligus. Tinjau perubahannya, lalu pindai ulang sampai tidak ada temuan kritis atau tinggi yang terbuka.",
        },
        {
          kind: "p",
          text: "Selain pemindai, AI di chat tahap ini mengaudit kode, termasuk target aksesibilitas dan UX dari brief. Hasilnya ada di sub-langkah Review OWASP Top 10. Temuan audit yang kritis atau tinggi menahan tahap ini apa pun kategorinya, juga bila tidak menyebut nama berkas, dan pindai ulang tidak menghapusnya. Perbaiki kodenya, pindai ulang bila sebelumnya sudah dipindai, lalu minta AI di chat tahap ini mengaudit ulang dan klik “Setujui & Bangun”. Temuan itu juga berhenti menahan bila AI menyertakan perbaikan untuk berkasnya, tetapi perbaikan yang hanya tampil di sub-langkah Remediasi & Saran Perbaikan belum mengubah kode Anda. Temuan sedang atau rendah, termasuk soal aksesibilitas dan UX, tidak menahan tahap.",
        },
      ],
    },
    {
      id: "handover",
      part: "use",
      title: "Serah terima: unduhan dan GitHub",
      blocks: [
        {
          kind: "p",
          text: "Di tahap Serah Terima & Hasil Akhir, tab Hasil akhir menyediakan Unduh ZIP (kode sumber), Unduh SBOM (CycloneDX), dan push ke GitHub; ketiganya bisa dipakai kapan saja di tahap ini selama kode sudah ada. Buku Pengembangan (PDF atau MD), Buku Panduan, Laporan ISO 27001, dan Matriks Ketertelusuran baru terbuka setelah kelima tahap selesai, yaitu setelah “Selesaikan Proyek”. Proyek yang sudah selesai dan tanpa masalah terbuka bisa dikunci lewat “Kunci untuk database” (di tahap Pengembangan dan Serah Terima); setelah itu “Buat Database” menyalakan container database tetap (Docker) untuk proyek itu, dan “Buka kunci database” melepas kuncinya.",
        },
        {
          kind: "steps",
          items: [
            "Repo baru: isi nama repositori dan visibilitas, lalu “Push ke GitHub”. Kode dikirim ke cabang utama repo baru itu.",
            "Repo yang sudah ada atau yang sudah tersambung ke proyek: push membuat atau melanjutkan cabang kerja fuse/<versi> (misalnya fuse/v1.0) dan membuka Pull Request untuk ditinjau; cabang utama tidak ditimpa. Cabang yang dipakai simpan otomatis dilanjutkan selama belum di-merge, dan Pull Request yang masih terbuka dipakai lagi. Setelah Pull Request di-merge, atau bila fuse/<versi> sudah dipakai, FUSE membuat cabang baru berstempel waktu UTC, misalnya fuse/v1.0-20261222-1430.",
            "Simpan otomatis: hanya bila Anda menyetujuinya (centang di wizard, centang saat menyambungkan repo di sini, atau “Aktifkan” pada tawaran di studio untuk proyek yang tersambung sebelumnya), setiap tahap yang selesai di-commit ke cabang kerja fuse/<versi> dengan pesan stage/<n>-<kode>: kode situs, README.md, docs/, .github/workflows/security.yml, dan .env.example, di atas isi cabang terbaru. Berkas di jalur itu diperbarui, berkas lain tidak dihapus, dan riwayat tidak ditulis ulang; di repo publik commit ini terlihat oleh semua orang. Cabang utama tidak pernah ditulis dan simpan otomatis tidak membuka pull request. Sakelarnya ada di setiap tahap studio; bila simpan otomatis gagal atau terputus, tahap tetap selesai dan studio menampilkan sebabnya beserta tombol “Coba lagi”.",
            "Repo bisa disambungkan saat membuat proyek atau di sini lewat “Sambungkan repo”. Bila belum ada, repo dari push pertama (repo baru atau URL repo yang ada) otomatis tersimpan sebagai repo proyek.",
          ],
        },
        {
          kind: "note",
          text: "Berkas rahasia seperti .env, kunci privat, dan .npmrc tidak pernah ikut diekspor. Nilai yang mirip rahasia di .env.example dikosongkan. README.md dan .env.example milik proyek dikirim apa adanya. Hanya bila proyek tidak punya README.md sendiri, README.md yang sudah ada di repo tetap dipakai dan mendapat bagian FUSE yang singkat (README bernama lain atau yang terlalu besar dibiarkan); bila repo juga belum punya, FUSE memakai README bawaannya. Begitu pula bila proyek tidak punya .env.example: .env.example milik repo tidak diubah. Token classic perlu scope repo + workflow; token fine-grained perlu Contents, Workflows, dan Pull requests (read/write), ditambah Administration bila membuat repo baru. Token disimpan di Pengaturan, bagian GitHub.",
        },
      ],
    },
    {
      id: "game",
      part: "use",
      title: "Tahap, sub-langkah, temuan, dan capaian",
      blocks: [
        {
          kind: "table",
          head: ["Istilah", "Artinya di FUSE"],
          rows: [
            ["Tahap 1–5", "Lima tahap proyek"],
            ["Sub-langkah", "Pekerjaan di dalam tahap yang dicentang saat syaratnya terpenuhi"],
            ["Temuan terbuka", "Temuan pindai yang masih terbuka"],
            ["Kritis-tinggi", "Temuan dengan tingkat kritis atau tinggi"],
          ],
        },
        {
          kind: "p",
          text: "Panel Capaian di studio menampilkan empat capaian yang dihitung dari progres nyata proyek: Tahap pertama selesai, Tanpa kritis-tinggi (pindai terakhir tanpa temuan kritis atau tinggi), Semua tahap selesai, dan Repo terhubung (kode tersimpan di repositori GitHub).",
        },
      ],
    },
    {
      id: "appearance",
      part: "use",
      title: "Tampilan terang, gelap, atau sistem",
      blocks: [
        {
          kind: "p",
          text: "Tombol Tema ruang kerja di header mengganti tampilan Dasbor dan Studio: Gelap, Cerah, atau Sistem (mengikuti perangkat). Tombol Aksesibilitas di sebelahnya mengatur ukuran font dan kontras. Di ponsel keduanya ada di menu.",
        },
      ],
    },
    {
      id: "problems",
      part: "use",
      title: "Masalah umum saat memakai",
      blocks: [
        {
          kind: "table",
          head: ["Gejala", "Penyebab", "Solusi"],
          rows: [
            ["“Pindai gagal.” atau alat dilewati", "Docker Desktop tidak berjalan", "Nyalakan Docker Desktop, lalu jalankan pindai lagi."],
            [
              "Run dan pindai tidak tersedia (RUNNER_MODE=disabled)",
              "Fitur Run dan Scan dimatikan di server",
              "Ubah RUNNER_MODE menjadi local-docker di .env dan mulai ulang server.",
            ],
            [
              "GitHub menolak token itu. Tidak ada yang disimpan.",
              "Token salah, kedaluwarsa, atau kurang scope",
              "Buat token baru (classic: repo + workflow) dan tempel lagi.",
            ],
            [
              "Belum semua syarat terpenuhi",
              "Masih ada sub-langkah yang belum terpenuhi",
              "Kerjakan sub-langkah pertama yang belum terpenuhi lewat “Minta AI” di bilah “Langkah berikutnya”. Di tahap Pengujian, perbaiki temuan kritis/tinggi, lalu pindai ulang. Untuk temuan audit AI, minta juga AI mengaudit ulang.",
            ],
            ["NO_MODEL_CONFIGURED (400)", "Belum ada kunci AI", "Tambahkan kunci di Pengaturan."],
          ],
        },
      ],
    },
    {
      id: "prerequisites",
      part: "setup",
      title: "Prasyarat",
      blocks: [
        {
          kind: "table",
          head: ["Software", "Versi minimum", "Keterangan"],
          rows: [
            [
              "Node.js",
              "20.19+ atau 22.12+",
              "Batas Prisma 7 (^20.19, ^22.12, atau ≥24); Next.js sendiri butuh ≥20.9. Untuk menjalankan test (Vitest) pakai 22.12+. Cek: node --version",
            ],
            ["npm", "10.x atau lebih baru", "Package manager. Cek: npm --version"],
            [
              "Docker Desktop",
              "Versi terbaru",
              "Untuk PostgreSQL, serta Scan dan Run proyek hasil (image semgrep/semgrep dan aquasec/trivy). Unduh di docker.com/products/docker-desktop",
            ],
            ["Git", "Versi terbaru", "Version control. Cek: git --version"],
            [
              "API key AI",
              "-",
              `${PROVIDER_COUNT} provider termasuk Gemini, OpenAI, Anthropic, OpenRouter, OmniRoute, atau Ollama (opsional untuk demo)`,
            ],
          ],
        },
      ],
    },
    {
      id: "install",
      part: "setup",
      title: "Ambil kode dan pasang dependensi",
      blocks: [
        { kind: "p", text: "Buka terminal (PowerShell atau Terminal), clone repositori, lalu pasang dependensi:" },
        { kind: "code", text: CODE.clone },
        { kind: "p", text: "Proses ini butuh sekitar 1–3 menit tergantung koneksi. Tunggu sampai selesai tanpa error." },
      ],
    },
    {
      id: "prisma-client",
      part: "setup",
      title: "Buat Prisma Client",
      blocks: [
        { kind: "p", text: "Buat Prisma Client dari schema (ulangi setiap kali schema berubah):" },
        { kind: "code", text: CODE.generate },
      ],
    },
    {
      id: "environment",
      part: "setup",
      title: "Isi berkas .env",
      blocks: [
        { kind: "p", text: "Salin template (pilih blok sesuai sistem operasi):" },
        ...copyEnv,
        { kind: "p", text: "Buat nilai rahasia dengan:" },
        { kind: "code", text: CODE.secrets },
        {
          kind: "table",
          head: ["Variabel", "Di lokal", "Isi"],
          rows: [
            ["DATABASE_URL", "Wajib", "Nilai bawaan cocok dengan container PostgreSQL di bawah."],
            ["AUTH_SECRET", "Wajib", "Hasil openssl rand -base64 32."],
            ["ENCRYPTION_MASTER_KEY", "Wajib", "Hasil openssl rand -hex 32. Mengenkripsi kunci AI dan token GitHub."],
            ["AUTH_URL", "Kosongkan", "Di server isi URL publik https."],
            ["APP_URL, NEXTAUTH_URL", "Biarkan", "http://localhost:3000"],
            ["POSTGRES_PASSWORD", "Tidak dipakai", "Hanya untuk container db di docker-compose.yml (server)."],
            ["ADMIN_EMAIL", "Opsional", "Email akun admin yang dibuat oleh seed."],
            ["ADMIN_PASSWORD", "Opsional", "Bila diisi, seed membuat akun admin. Kosong = akun admin dilewati (wajib di production)."],
            [
              "AUTH_GITHUB_ID, AUTH_GITHUB_SECRET",
              "Opsional",
              "OAuth App GitHub dengan callback <AUTH_URL>/api/auth/callback/github. Kosong = masuk dengan email atau akun dev.",
            ],
            [
              "DEFAULT_AI_PROVIDER, DEFAULT_AI_MODEL, DEFAULT_AI_API_KEY",
              "Opsional",
              "Kunci AI bawaan. Setiap pengguna tetap bisa memasang kunci sendiri di Pengaturan.",
            ],
            ["RUNNER_MODE", "local-docker", "local-docker menyalakan Run dan Scan (butuh Docker); disabled mematikan keduanya."],
            [
              "RUNNER_BIND_HOST, RUNNER_MAX_RUNS_PER_USER, RUNNER_MAX_RUNS_TOTAL, RUN_TTL_MINUTES",
              "Biarkan",
              "Batas pratinjau aplikasi hasil (Run), bukan pindai.",
            ],
            ["OMNIROUTE_BASE_URL", "Opsional", "Tidak ada di template. Alamat OmniRoute, dipakai saat database di-seed: setelah mengubahnya, jalankan npm run db:seed lagi. Kosong = bawaan https://router.bullsh.id/v1."],
            [
              "ALLOW_LOCAL_AI_ENDPOINTS",
              "false",
              "true mengizinkan base URL provider Kustom (OpenAI-compatible) ke alamat lokal atau jaringan internal, dan http hanya ke alamat itu. Link-local (169.254.x, IPv6 fe80) tetap ditolak. Biarkan false di server bersama. Ollama dan LM Studio bawaan tidak terpengaruh.",
            ],
          ],
        },
        { kind: "p", text: "Pilihan penyedia untuk kunci AI bawaan (Kustom (OpenAI-compatible) tidak ada di sini karena base URL-nya diisi tiap pengguna di Pengaturan):" },
        { kind: "table", head: providersId.head, rows: providersId.rows },
        { kind: "p", text: "Contoh untuk Gemini:" },
        { kind: "code", text: CODE.gemini },
      ],
    },
    {
      id: "database",
      part: "setup",
      title: "Jalankan PostgreSQL",
      blocks: [
        { kind: "p", text: "Nyalakan Docker Desktop. Cek apakah container sudah ada:" },
        { kind: "code", text: CODE.dbCheck },
        { kind: "p", text: "Bila belum ada, buat container:" },
        { kind: "code", text: CODE.dbRun },
        { kind: "p", text: "Bila sudah ada dengan status Exited, nyalakan:" },
        { kind: "code", text: CODE.dbStart },
        { kind: "note", text: "Status yang benar adalah Up di port 5432." },
      ],
    },
    {
      id: "migrate",
      part: "setup",
      title: "Migrasi dan seed",
      blocks: [
        {
          kind: "p",
          text: `Migrasi membuat semua tabel. Seed mengisi ${PROVIDER_COUNT} provider AI, 5 tahap SDLC, 42 tugas NIST SSDF beserta pemetaan Annex A, dan akun admin bila ADMIN_PASSWORD diisi.`,
        },
        { kind: "code", text: CODE.migrate },
        { kind: "p", text: "Keluaran seed yang diharapkan:" },
        { kind: "code", text: CODE.seedOut },
      ],
    },
    {
      id: "run",
      part: "setup",
      title: "Jalankan server dev",
      blocks: [
        { kind: "code", text: CODE.dev },
        { kind: "p", text: "Buka http://localhost:3000 di browser, lalu lanjutkan dari bagian A." },
      ],
    },
    {
      id: "build-vs-dev",
      part: "setup",
      title: "Jangan build saat dev berjalan",
      blocks: [
        {
          kind: "p",
          text: "npm run build dan npm run dev memakai folder .next yang sama. Menjalankan build saat server dev hidup merusak routing dev, sehingga sebagian halaman membalas 404 padahal ada. Jalankan build produksi di salinan atau worktree lain.",
        },
        { kind: "p", text: "Bila halaman dev mulai 404: hentikan server dev, hapus .next, lalu jalankan lagi:" },
        ...resetNext,
      ],
    },
    {
      id: "setup-problems",
      part: "setup",
      title: "Masalah pemasangan",
      blocks: [
        {
          kind: "table",
          head: ["Error", "Penyebab", "Solusi"],
          rows: [
            ["P1001: Can't reach database server", "PostgreSQL tidak berjalan", "Nyalakan container: docker start secure-sdlc-db"],
            ["P2002: Unique constraint failed", "Data sudah ada di database", "Normal bila sudah pernah seed. Tidak perlu apa-apa."],
            ["Stage master data not seeded", "Seed belum dijalankan", "Jalankan npm run db:seed."],
            ["AI request failed (500)", "API key tidak valid atau model salah", "Periksa kunci dan nama model di Pengaturan atau di .env."],
            ["Invalid or missing CSRF token (403)", "Cookie CSRF belum terbentuk", "Muat ulang halaman (F5), lalu coba lagi."],
            ["Rate limit exceeded (429)", "Terlalu banyak permintaan", "Tunggu 1–2 menit lalu coba lagi."],
            ["ECONNRESET", "Koneksi ke provider AI terputus", "Periksa internet. Bila memakai Ollama, pastikan server Ollama berjalan."],
            [
              "Port 3000 sudah dipakai",
              "Port dipakai proses lain",
              "Cari prosesnya: netstat -ano | findstr :3000 (Windows) atau lsof -i :3000 (macOS/Linux).",
            ],
          ],
        },
      ],
    },
    {
      id: "commands",
      part: "setup",
      title: "Semua perintah dalam satu blok",
      blocks: [
        { kind: "p", text: "Ganti <url-repo> dan <folder-repo> dengan nilai Anda, lalu jalankan berurutan dari atas ke bawah di blok untuk sistem operasi Anda." },
        ...allCommands,
      ],
    },
  ],
  en: [
    {
      id: "sign-in",
      part: "use",
      title: "Sign in or sign up",
      blocks: [
        {
          kind: "p",
          text: "Open the “Sign in” page from the landing page. No account yet? Choose “Sign up” to create one with email and password (at least 8 characters), then sign in with it. The “Continue with GitHub” button works once GitHub OAuth is set in .env.",
        },
        {
          kind: "note",
          text: "When running locally, the “Sign in with Dev Account (local)” button appears outside production mode, so you can try FUSE without signing up.",
        },
      ],
    },
    {
      id: "ai-key",
      part: "use",
      title: "Add an AI key in Settings",
      blocks: [
        {
          kind: "steps",
          items: [
            "Open Settings from the top menu, then the “AI Models & API Keys” section.",
            "Click “Add API Key”, pick a provider, paste your API key, then save. “Test connection” checks that the key works.",
            "Click “Add model” to pick a model for that key, then “Set as default” if needed.",
          ],
        },
        {
          kind: "p",
          text: "Keys are encrypted with AES-256-GCM and never sent to the browser. Without a key (and without DEFAULT_AI_API_KEY on the server), the studio AI chat cannot be used.",
        },
        {
          kind: "p",
          text: "After you pick a provider, a setup card shows short steps, a “Get API key” link (when the key page is known) and an example key format (when documented). When the test fails, the message names the cause: wrong key, no credit, blocked region, model not available, wrong base URL, timeout, or blocked address. When the key works but the model is no longer available, pick or type another model in “Model to test”.",
        },
        {
          kind: "note",
          text: "“Custom (OpenAI-compatible)” is for any other endpoint that follows the OpenAI API: enter the base URL (https, usually ending in /v1), the API key and a model name. The base URL is stored with its key; changing it requires entering the key again. For safety, local or internal network addresses (localhost, 10.x, 192.168.x and the like) are refused unless the server operator sets ALLOW_LOCAL_AI_ENDPOINTS=true. Link-local addresses (169.254.x including cloud metadata, and IPv6 fe80) are always refused.",
        },
      ],
    },
    {
      id: "new-project",
      part: "use",
      title: "Create a new project",
      blocks: [
        {
          kind: "p",
          text: "Click “New Project” on the dashboard. The wizard has seven steps: Type, Theme, Design, User experience, Needs, Security and Details. Every choice starts empty; FUSE only marks its suggestion “Recommended”. Anything marked “Required” is yours to choose, and the button to continue works once every one of them is filled in; the message beside it names what is still missing. You may leave the rest empty: the project then uses the suggestion, and both the question and the Details step say so. “Use suggestions for what is not chosen” on steps 2 to 6 fills in whatever is still empty and has a suggestion on that step, and “Undo” empties it again. To take back an active choice, double-click it, or press “Clear choice” in its group. Only the security controls and texts such as the description and the requirements fill themselves in; those texts are marked “Automatic”. The ⓘ button explains one option, with a drawing. A choice that stops fitting, for example after you change the platform, is adjusted and listed on its step. What you fill in is kept as a draft in this browser, without the GitHub token.",
        },
        {
          kind: "steps",
          items: [
            "Type: pick one of 18 site types or Custom. The cards are grouped by shelf (filter with the group buttons or the search box): E-Commerce Storefront, Marketplace, LMS / Learning Portal, School & Campus, SaaS Dashboard, Company Profile, Personal Portfolio, REST API Backend, Docs & Knowledge Base, News Portal, Blog, Community & Forum, Nonprofit & Donations, Job Board, Clinic Booking, Restaurant & Café, Hotel & Lodging, Events & Tickets. Custom is always shown, whatever the filter. Click a card to open its explanation next to it, with the summary, who it is good for, the pages created, core features, available AI features, the security checks (with their stage and NIST and ISO codes) and the suggested theme and layout. Close it with its close button or Esc. Click “Choose features” in it to pick that type; for Custom the button is “Use Custom”. For every type except Custom, a feature list with checkboxes opens in four groups: Core features (“Choose the core features” ticks them all), Additional features, AI features (labelled “AI”, they need your own AI provider key in the finished site) and Common modern features (collapsed, the number selected stays visible). The list starts empty and needs at least one feature; features marked “Needs your own account with the provider” use your account with a third-party service, and the “Security check” notes name the checks tied to that feature. The ⓘ button beside a feature opens its explanation: what it does, an example, the data it handles, its security checks with their codes, and for AI features also the AI key, the risks and the safeguards FUSE asks for. The first Esc closes the explanation, the next one closes the pop-up. Each feature's security checks go to the AI and are reviewed in the Testing stage; the automatic scanners check the whole code, not each feature. Click “Agree”, then choose the Platform below the type cards: Web, Mobile or both. If you change the type later, your choices stay as far as they fit; FUSE names the others with the reason. The user roles and the Security step start over, because another type of site has other users and may need other protection. “Undo” brings everything back.",
            "Theme: pick the site look from 17 themes in four groups, each with three colour palettes. Modern: Glass, Smooth, Minimal, Neumorphic, Aurora. Professional: Corporate, Magazine, Swiss, Academic. Expressive: Brutalist, Clay, Playful (Memphis), Organic, Riso. Dark & technical: Terminal, Neon, Luxury. Group buttons above the cards filter the list; once a site type is chosen, the “Recommended” filter is on first and the themes that suit that type are marked “Recommended” (FUSE's own design judgement). The theme is yours to choose; until then the preview shows the first recommended one (Glass for Custom). You may skip the palette: the site then uses the first one of that theme. Your chosen theme stays visible even when the filter would hide it, labelled “Your choice”. The ⓘ button on a theme card opens its explanation: its description, character, the site types it is good for, its visual traits (corners, shadows, outlines, letters) and its three palettes; palettes and layout styles have their own ⓘ button. Below the themes is the optional Layout style, each with a drawing of its page patterns: Visual (gallery), Editorial, Focused, or “Let the AI choose” (the same as skipping it). The style that suits your type is marked “Recommended”. FUSE maps the style onto each page: home, list and detail pages follow it. Four kinds of page always keep a fixed pattern: articles, documentation and About pages use a single readable column (content area); login, checkout and booking use a single-column form; cart, confirmation and ticket pages use a single narrow column: items and totals or confirmation details, no extra form fields except a promo code when that feature was chosen; seller or admin panels, the customer account and the employer dashboard use sidebar + content. When every page of a type is fixed (for example SaaS Dashboard), no style is offered. The preview shows two pages and updates right away.",
            "Design: choose the Color mode and Navigation. Imagery, icon style, density, text size, motion, brand identity, logo and content source are optional. The bottom bar is only available with the Mobile platform. The preview beside it follows your choices.",
            "User experience: choose the Main visitor goal and at least one of the Content languages. Device priority, accessibility, tone of voice, flows, help and visitor connection are optional. “Mobile first” is only offered with the Mobile platform, so a web-only site is never designed for phones first. If the site needs no flows or help, choose “Not needed”; Integrations, Regulations and Operations have the same card.",
            "Needs: choose the User roles (you can add your own) and the Technology stack: “Let the AI choose” (the stack is then settled in Stage 1) or “I have a preference”. For your own preference, take a ready-made combination or fill in the language, framework and database. The suggested integrations follow your features; additional features can wait for a later phase, and you can set the scale and target release.",
            "Security: choose the Protection level, the Data handled and the Login methods. If the site keeps no personal data, choose “No personal data”; FUSE tells you when your features or integrations handle data that is not ticked, and the controls for that data stay in the list. Regulations, operations and data retention are optional, with suggestions from your features, roles and data. From all these answers, and from the suggestion where you have not answered, FUSE makes the list of security controls. A required control can only be switched off with “I accept the risk of going without it”; the AI is asked not to build that control, and the risk you accepted is recorded under Scope in Stage 1. Another protection level puts the controls back to automatic; a recommended one you switched off stays off, unless it becomes required.",
            "Details: enter the Name. “Using the suggestion” lists the optional questions you left empty with the suggestion used for each, “Left empty” lists those without a suggestion, and “Change” opens the question. “All your choices” lists every value with its source (your choice, automatic or adjusted) and a button to change it, and “Data that will be sent” shows what FUSE receives. The website content language, description, idea canvas, display notes and requirements can be changed; the description, idea canvas and requirements are written from your choices and follow them until you write your own; “Back to automatic” brings the automatic text back. “Your edge” is never filled in for you. In the GitHub box (optional), paste a personal access token if none is saved, then choose “Connect now” (a new repo or the URL of an existing one) or “Later”. The ⓘ buttons next to Website Content Language and GitHub Repo explain what the content language sets, what happens with each GitHub choice and which token is needed. Finally click “Create project”.",
          ],
        },
        {
          kind: "p",
          text: "The choices are connected. What does not fit your site type, platform or earlier choices is folded away under the title Does not fit this site, with the reason; some of it can still be opened with “My site needs it”, the rest by changing the choice it depends on. A choice you made that no longer fits is named, and can be undone. Double-click or double-tap an active choice, or use “Clear choice”, to clear it.",
        },
        {
          kind: "p",
          text: "You land straight in the Analysis & Requirements studio. All your choices are saved there as the brief, while the Stage 1 content is still empty. Click “Use brief” to fill it in, without AI. “Check with AI” is optional, and your choices can still be changed with “Edit brief” (site type and theme stay fixed). The section about Stage 1 below explains the steps. If GitHub fails to connect, the project is still created and the repo can be connected later in the Handover stage.",
        },
      ],
    },
    {
      id: "studio-basics",
      part: "use",
      title: "Studio basics",
      blocks: [
        {
          kind: "p",
          text: "The chat box has two modes. “Plan” is for discussing or drafting a structured plan before any file changes. “Build” applies code and stage outputs from the approved plan.",
        },
        {
          kind: "table",
          head: ["Shortcut", "Action"],
          rows: [
            ["Ctrl/⌘ + Enter", "Send the message (Enter alone inserts a new line)"],
            ["Ctrl/⌘ + Shift + Enter", "Approve the active plan and start building (“Approve & Build”)"],
            ["Ctrl/⌘ + K", "Open the command palette"],
            ["Alt + 1–5", "Switch to an unlocked stage 1 to 5 (Option on macOS)"],
            ["Ctrl/⌘ + S", "Save the file in the code editor (Ctrl/⌘ + Shift + S saves all)"],
          ],
        },
        {
          kind: "p",
          text: "The left panel lists the stage sub-steps; click a row to see its result. The “Next step” bar under the stage row shows the sub-step you are working on with an “Ask AI” button, plus chips for the other unmet sub-steps. In a Stage 1 made from the brief, that bar has “Open brief” while the brief is not used yet or its changes are not applied, and “Open Approval” once everything is filled in. While the chat is still empty, the “Quick start prompts” chips also prepare a prompt; in a Stage 1 made from the brief they start the AI check directly. While the AI works, “Cancel” stops that request; your message goes back into the input box. The security panel on the right has the Score, Fixes and Compliance tabs; only in Security Testing & Audit does it also have the Findings tab, which leads to the list of findings in the middle panel, and Traceability. The result of every stage in the middle panel is divided into titled parts, such as “Code” and “Versions” in the Development stage. A Stage 1 made from the brief has no Fixes tab, because its findings and suggestions are in the middle panel.",
        },
      ],
    },
    {
      id: "stages",
      part: "use",
      title: "The five stages and when they are done",
      blocks: [
        {
          kind: "table",
          head: ["Stage", "Main content"],
          rows: [
            ["1. Analysis & Requirements", "Scope, stack, security requirements, data classification, findings and suggestions"],
            ["2. Design & Architecture", "UI design, architecture, STRIDE threats, diagrams, database schema"],
            ["3. Secure Development", "Frontend, scaffold, authentication, anti-injection, secrets handling"],
            ["4. Security Testing & Audit", "Security scan, score, remediation of findings"],
            ["5. Handover & Deliverables", "Manual, compliance report, release checklist, export"],
          ],
        },
        {
          kind: "p",
          text: "Sub-steps are sequential: a sub-step only counts once the one before it is met. Stages 2 to 5 each need at least three security recommendations. A Stage 1 made from the brief is different: its sub-steps are filled in together and it needs no set number of recommendations, but you have to approve its content first. The “Complete Stage” button turns on once every sub-step is met; on the last stage the button is “Finish Project”.",
        },
        {
          kind: "note",
          text: "Security Testing & Audit can only be completed when no critical or high finding is still open, whether it came from the scanners or from the AI audit. Handover needs at least one deliverable made since that stage started: a ZIP download or a GitHub push. SBOM downloads do not count, and neither does a ZIP downloaded before Handover started: download the ZIP again in this stage. Deliverables already recorded still count after “Go back to this stage”.",
        },
      ],
    },
    {
      id: "stage-one",
      part: "use",
      title: "Stage 1: using and approving the brief",
      blocks: [
        {
          kind: "p",
          text: "The brief writes down what you want; Stage 1 checks those notes, and then you approve them as the baseline for the next stages. The page has three parts: “Your brief”, “Check” and “Approval”. The table “How do the brief and Stage 1 differ?” is in the first one. All of it can be done without an AI key. The chat in Stage 1 is for questions and suggestions; the suggestions go into the Check part and are only used once you apply them.",
        },
        {
          kind: "steps",
          items: [
            "Click “Use brief”. Scope, stack, security and data classification are filled in from your choices, without AI; open its row under “Check” to see the content. If you left the stack to the AI in the wizard, it is still empty: click “Choose my own stack”, or “Ask AI for a suggestion”, then tick and apply it under “Suggested changes”. Stage 1 can only be approved once it has a stack.",
            "Read the “Findings and extra suggestions” panel. “Needs attention” comes from the built-in checks, without AI: choices that conflict and important parts that are still empty. “Fix in the brief” opens the place to change them. Except for an empty stack, you may leave these findings as they are.",
            "If you want, click “Check with AI” (needs an AI key). The AI judges all your choices together. Under “Suggested changes”, tick the ones you agree with and apply them, or click “Ignore”; the brief does not change until you apply them. “AI findings” holds the problems rated high or critical. You can still approve Stage 1 with them open. The ones you tick there and under “Extra suggestions” are taken into account by the AI in the next stages. If the AI finds nothing, that is a valid result too.",
            "Click “Approve as the baseline”. The dialog shows the content you approve and what is still open; click “Approve as the baseline” once more in it. After that, “Complete Stage” can be used.",
          ],
        },
        {
          kind: "p",
          text: "Once the brief is used and until you approve it, the Stage 1 content follows every change you make with “Edit brief” right away. If you close that dialog before saving your changes, FUSE asks first: “Discard changes?”. Once approved, it stays as you approved it. If a change to the brief makes it differ, the brief sheet shows the differences; click “Apply changes”, then approve again. After you apply suggested changes from the AI, Stage 1 needs your approval again too. If Stage 1 is already completed, open it again with “Go back to this stage” before you change the brief.",
        },
        {
          kind: "note",
          text: "In older projects whose Stage 1 content already came from the brief, you do not need to click “Use brief” again, unless that button is still there: it then fills in the parts that are still empty. Even older projects, whose Stage 1 shows no brief sheet, keep the earlier way of working: Stage 1 is done in the AI chat and needs at least three security recommendations.",
        },
      ],
    },
    {
      id: "reopen",
      part: "use",
      title: "Locked stages and going back",
      blocks: [
        {
          kind: "p",
          text: "A completed stage is read-only. While the project is not finished you can open it again:",
        },
        {
          kind: "steps",
          items: [
            "Open the completed stage and click “Go back to this stage”.",
            "The confirmation dialog lists the later stages that reopen too and must be completed again.",
            "Confirm. Existing results are not deleted and become the starting point; the project version stays the same (for example v1.0).",
          ],
        },
        {
          kind: "note",
          text: "After “Finish Project” the project is finished and every stage is read-only. One exception: when a new scan finds new problems, the Testing stage can be reopened with “Go back to this stage”; the project becomes in progress again.",
        },
      ],
    },
    {
      id: "scan",
      part: "use",
      title: "Security scan and how to read it",
      blocks: [
        {
          kind: "p",
          text: "In Security Testing & Audit, open the “Findings” part in the middle panel and click “Run security scan”. FUSE runs Semgrep and Trivy in Docker containers against the project code, plus npm-audit for a Node project (package.json) or pip-audit for a Python project (requirements.txt). The code must be generated first.",
        },
        {
          kind: "table",
          head: ["Severity", "Score deducted per finding"],
          rows: [
            ["Critical", "20"],
            ["High", "10"],
            ["Medium", "4"],
            ["Low", "1"],
          ],
        },
        {
          kind: "p",
          text: "The score starts at 100 and drops per the table, never below 0. “Verified by scanner” means the score comes from the scanners; “Stale” means the code changed after the last scan, so scan again. While the score is stale, the Testing stage cannot be completed and fixes do not count yet. You can also rescan a completed Testing stage; if the scan finds critical or high findings, the studio offers to reopen that stage. Filter findings by severity or tool.",
        },
        {
          kind: "p",
          text: "Click “Fix with AI” on a finding to request a patch, or fix them all at once. Review the changes, then rescan until no critical or high finding is open.",
        },
        {
          kind: "p",
          text: "Besides the scanners, the AI in this stage's chat audits the code, including the accessibility and UX targets from the brief. The result is in the OWASP Top 10 Review sub-step. A critical or high audit finding holds this stage whatever its category, also when it names no file, and a new scan does not clear it. Fix the code, scan again if you scanned before, then ask the AI in this stage's chat to audit it again and click “Approve & Build”. The finding also stops holding the stage when the AI supplies a fix for its file, but a fix that only appears under Remediation & Fix Suggestions has not changed your code. Medium and low findings, including those about accessibility and UX, do not hold the stage.",
        },
      ],
    },
    {
      id: "handover",
      part: "use",
      title: "Handover: downloads and GitHub",
      blocks: [
        {
          kind: "p",
          text: "In Handover & Deliverables, the Deliverables tab offers Download ZIP (source code), Download SBOM (CycloneDX) and the GitHub push; all three work any time in this stage once code exists. The Development Book (PDF or MD), the Manual Book, the ISO 27001 report and the Traceability Matrix unlock only after all five stages are completed, that is after “Finish Project”. A finished project without open problems can be locked with “Lock for database” (in the Development and Handover stages); then “Create Database” starts a persistent database container (Docker) for that project, and “Unlock database” removes the lock.",
        },
        {
          kind: "steps",
          items: [
            "New repo: enter the repository name and visibility, then “Push to GitHub”. The code goes to the default branch of that new repo.",
            "Existing repo, or the repo already connected to the project: a push creates or continues the work branch fuse/<version> (for example fuse/v1.0) and opens a Pull Request for review; the default branch is never overwritten. The branch auto-save uses is continued while it is not merged, and a Pull Request that is still open is reused. After a Pull Request is merged, or when fuse/<version> is taken, FUSE creates a new branch stamped with the UTC time, for example fuse/v1.0-20261222-1430.",
            "Auto-save: only when you agreed (the box in the wizard, the box when connecting a repo here, or “Turn on” in the studio's offer for projects connected earlier), each completed stage is committed to the work branch fuse/<version> with the message stage/<n>-<code>: the site code, README.md, docs/, .github/workflows/security.yml and .env.example, on top of the branch's latest state. Files at those paths are updated, other files are not deleted and history is not rewritten; in a public repo these commits are visible to everyone. The default branch is never written and auto-save never opens a pull request. The switch is in every studio stage; if an auto-save fails or is cut off, the stage stays completed and the studio shows why, with a “Try again” button.",
            "The repo can be connected when creating the project or here with “Connect repo”. If none is connected yet, the repo of the first push (a new repo or the URL of an existing one) is saved as the project repo.",
          ],
        },
        {
          kind: "note",
          text: "Secret files such as .env, private keys and .npmrc are never exported. Secret-like values in .env.example are left empty. The project's own README.md and .env.example are sent as they are. Only when the project has no README.md of its own does the repo's existing README.md stay, with a short FUSE section added (a README under another name or one too large is left alone); if the repo has none either, FUSE uses its default README. Likewise, when the project has no .env.example, the repo's .env.example is not changed. A classic token needs the repo + workflow scopes; a fine-grained token needs Contents, Workflows and Pull requests (read/write), plus Administration when creating a new repo. The token is saved in Settings, GitHub section.",
        },
      ],
    },
    {
      id: "game",
      part: "use",
      title: "Stages, sub-steps, findings and milestones",
      blocks: [
        {
          kind: "table",
          head: ["Term", "What it means in FUSE"],
          rows: [
            ["Stage 1–5", "The five project stages"],
            ["Sub-step", "A piece of work inside a stage, checked when its requirement is met"],
            ["Open findings", "A scan finding that is still open"],
            ["Critical-high", "Findings rated critical or high"],
          ],
        },
        {
          kind: "p",
          text: "The Milestones panel in the studio shows four milestones counted from the project's real progress: First stage done, No critical-high (latest scan found no critical or high problems), All stages done, and Repo linked (code saved to a GitHub repository).",
        },
      ],
    },
    {
      id: "appearance",
      part: "use",
      title: "Light, dark or system appearance",
      blocks: [
        {
          kind: "p",
          text: "The Workspace theme button in the header switches the Dashboard and Studio look: Dark, Light or System (follows the device). The Accessibility button next to it sets font size and contrast. On phones both are in the menu.",
        },
      ],
    },
    {
      id: "problems",
      part: "use",
      title: "Common problems while using FUSE",
      blocks: [
        {
          kind: "table",
          head: ["Symptom", "Cause", "Fix"],
          rows: [
            ["“Scan failed.” or tools skipped", "Docker Desktop is not running", "Start Docker Desktop, then run the scan again."],
            [
              "Run and scan unavailable (RUNNER_MODE=disabled)",
              "Run and Scan are turned off on the server",
              "Set RUNNER_MODE to local-docker in .env and restart the server.",
            ],
            [
              "GitHub rejected that token. Nothing was saved.",
              "The token is wrong, expired or missing scopes",
              "Create a new token (classic: repo + workflow) and paste it again.",
            ],
            [
              "Not all requirements are met yet",
              "A sub-step is still unmet",
              "Work on the first unmet sub-step with “Ask AI” in the “Next step” bar. In Testing, fix critical/high findings and rescan. For findings of the AI audit, also ask the AI to audit again.",
            ],
            ["NO_MODEL_CONFIGURED (400)", "No AI key yet", "Add a key in Settings."],
          ],
        },
      ],
    },
    {
      id: "prerequisites",
      part: "setup",
      title: "Prerequisites",
      blocks: [
        {
          kind: "table",
          head: ["Software", "Minimum version", "Notes"],
          rows: [
            [
              "Node.js",
              "20.19+ or 22.12+",
              "Prisma 7's range (^20.19, ^22.12 or ≥24); Next.js itself needs ≥20.9. Running the tests (Vitest) needs 22.12+. Check: node --version",
            ],
            ["npm", "10.x or newer", "Package manager. Check: npm --version"],
            [
              "Docker Desktop",
              "Latest",
              "Runs PostgreSQL, plus Scan and Run for generated projects (semgrep/semgrep and aquasec/trivy images). Download from docker.com/products/docker-desktop",
            ],
            ["Git", "Latest", "Version control. Check: git --version"],
            [
              "AI API key",
              "-",
              `${PROVIDER_COUNT} providers including Gemini, OpenAI, Anthropic, OpenRouter, OmniRoute, or Ollama (optional for a demo)`,
            ],
          ],
        },
      ],
    },
    {
      id: "install",
      part: "setup",
      title: "Get the code and install dependencies",
      blocks: [
        { kind: "p", text: "Open a terminal (PowerShell or Terminal), clone the repository, then install the dependencies:" },
        { kind: "code", text: CODE.clone },
        { kind: "p", text: "This takes about 1–3 minutes depending on the connection. Wait until it finishes without errors." },
      ],
    },
    {
      id: "prisma-client",
      part: "setup",
      title: "Generate the Prisma Client",
      blocks: [
        { kind: "p", text: "Generate the Prisma Client from the schema (repeat whenever the schema changes):" },
        { kind: "code", text: CODE.generate },
      ],
    },
    {
      id: "environment",
      part: "setup",
      title: "Fill in the .env file",
      blocks: [
        { kind: "p", text: "Copy the template (pick the block for your operating system):" },
        ...copyEnv,
        { kind: "p", text: "Generate the secret values with:" },
        { kind: "code", text: CODE.secrets },
        {
          kind: "table",
          head: ["Variable", "Locally", "Value"],
          rows: [
            ["DATABASE_URL", "Required", "The default matches the PostgreSQL container below."],
            ["AUTH_SECRET", "Required", "Output of openssl rand -base64 32."],
            ["ENCRYPTION_MASTER_KEY", "Required", "Output of openssl rand -hex 32. Encrypts AI keys and GitHub tokens."],
            ["AUTH_URL", "Leave empty", "On a server, the public https URL."],
            ["APP_URL, NEXTAUTH_URL", "Keep", "http://localhost:3000"],
            ["POSTGRES_PASSWORD", "Not used", "Only for the db container in docker-compose.yml (server)."],
            ["ADMIN_EMAIL", "Optional", "Email of the admin account the seed creates."],
            ["ADMIN_PASSWORD", "Optional", "When set, the seed creates the admin account. Empty = admin account skipped (required in production)."],
            [
              "AUTH_GITHUB_ID, AUTH_GITHUB_SECRET",
              "Optional",
              "GitHub OAuth App with callback <AUTH_URL>/api/auth/callback/github. Empty = sign in with email or the dev account.",
            ],
            [
              "DEFAULT_AI_PROVIDER, DEFAULT_AI_MODEL, DEFAULT_AI_API_KEY",
              "Optional",
              "A built-in AI key. Every user can still add their own key in Settings.",
            ],
            ["RUNNER_MODE", "local-docker", "local-docker turns on Run and Scan (needs Docker); disabled turns both off."],
            [
              "RUNNER_BIND_HOST, RUNNER_MAX_RUNS_PER_USER, RUNNER_MAX_RUNS_TOTAL, RUN_TTL_MINUTES",
              "Keep",
              "Limits for previewing the generated app (Run), not for scans.",
            ],
            ["OMNIROUTE_BASE_URL", "Optional", "Not in the template. The OmniRoute address, applied when the database is seeded: after changing it, run npm run db:seed again. Empty = the default https://router.bullsh.id/v1."],
            [
              "ALLOW_LOCAL_AI_ENDPOINTS",
              "false",
              "true lets the Custom (OpenAI-compatible) provider's base URL reach local or internal network addresses, and http only to those. Link-local (169.254.x, IPv6 fe80) stays refused. Keep false on a shared server. The built-in Ollama and LM Studio are not affected.",
            ],
          ],
        },
        { kind: "p", text: "Provider options for the built-in AI key (Custom (OpenAI-compatible) is not listed: each user enters its base URL in Settings):" },
        { kind: "table", head: providersEn.head, rows: providersEn.rows },
        { kind: "p", text: "Example for Gemini:" },
        { kind: "code", text: CODE.gemini },
      ],
    },
    {
      id: "database",
      part: "setup",
      title: "Run PostgreSQL",
      blocks: [
        { kind: "p", text: "Start Docker Desktop. Check whether the container already exists:" },
        { kind: "code", text: CODE.dbCheck },
        { kind: "p", text: "If it does not exist, create it:" },
        { kind: "code", text: CODE.dbRun },
        { kind: "p", text: "If it exists with status Exited, start it:" },
        { kind: "code", text: CODE.dbStart },
        { kind: "note", text: "The correct status is Up on port 5432." },
      ],
    },
    {
      id: "migrate",
      part: "setup",
      title: "Migrate and seed",
      blocks: [
        {
          kind: "p",
          text: `Migrations create every table. The seed adds ${PROVIDER_COUNT} AI providers, 5 SDLC stages, 42 NIST SSDF tasks with their Annex A mapping, and the admin account when ADMIN_PASSWORD is set.`,
        },
        { kind: "code", text: CODE.migrate },
        { kind: "p", text: "Expected seed output:" },
        { kind: "code", text: CODE.seedOut },
      ],
    },
    {
      id: "run",
      part: "setup",
      title: "Start the dev server",
      blocks: [
        { kind: "code", text: CODE.dev },
        { kind: "p", text: "Open http://localhost:3000 in a browser and continue with part A." },
      ],
    },
    {
      id: "build-vs-dev",
      part: "setup",
      title: "Do not build while dev is running",
      blocks: [
        {
          kind: "p",
          text: "npm run build and npm run dev share the same .next folder. Building while the dev server runs breaks dev routing, so some pages answer 404 even though they exist. Run production builds in another clone or worktree.",
        },
        { kind: "p", text: "If dev pages start returning 404: stop the dev server, delete .next, then start it again:" },
        ...resetNext,
      ],
    },
    {
      id: "setup-problems",
      part: "setup",
      title: "Setup problems",
      blocks: [
        {
          kind: "table",
          head: ["Error", "Cause", "Fix"],
          rows: [
            ["P1001: Can't reach database server", "PostgreSQL is not running", "Start the container: docker start secure-sdlc-db"],
            ["P2002: Unique constraint failed", "The data already exists", "Normal after a previous seed. Nothing to do."],
            ["Stage master data not seeded", "The seed has not run", "Run npm run db:seed."],
            ["AI request failed (500)", "Invalid API key or wrong model", "Check the key and model name in Settings or in .env."],
            ["Invalid or missing CSRF token (403)", "The CSRF cookie is not set yet", "Reload the page (F5), then try again."],
            ["Rate limit exceeded (429)", "Too many requests", "Wait 1–2 minutes and try again."],
            ["ECONNRESET", "The connection to the AI provider dropped", "Check the internet connection. With Ollama, make sure the Ollama server is running."],
            [
              "Port 3000 already in use",
              "Another process holds the port",
              "Find it: netstat -ano | findstr :3000 (Windows) or lsof -i :3000 (macOS/Linux).",
            ],
          ],
        },
      ],
    },
    {
      id: "commands",
      part: "setup",
      title: "Every command in one block",
      blocks: [
        { kind: "p", text: "Replace <url-repo> and <folder-repo> with your own values, then run the commands in order, top to bottom, in the block for your operating system." },
        ...allCommands,
      ],
    },
  ],
};
