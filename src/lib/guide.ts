/**
 * Isi halaman Panduan (dari `panduan-jalankan-app.docx`).
 *
 * Konten ditulis sebagai blok terstruktur, bukan Markdown, supaya halaman tidak
 * butuh parser atau dependensi baru. Setiap locale punya daftar bagian sendiri;
 * `guide.test.ts` menjaga id bagian dan jenis bloknya tetap sama dan memastikan
 * semua blok kode identik di kedua bahasa.
 */
export type GuideBlock =
  | { kind: "p"; text: string }
  | { kind: "code"; text: string }
  | { kind: "steps"; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] }
  | { kind: "note"; text: string };

export interface GuideSection {
  id: string;
  title: string;
  blocks: GuideBlock[];
}

const providersEn: Extract<GuideBlock, { kind: "table" }> = {
  kind: "table",
  head: ["Provider", "DEFAULT_AI_PROVIDER", "DEFAULT_AI_MODEL", "Example API key"],
  rows: [
    ["Google Gemini", "gemini", "gemini-flash-latest", "AIza..."],
    ["OpenAI", "openai", "gpt-4o-mini", "sk-proj-..."],
    ["Anthropic", "anthropic", "claude-sonnet-5-5", "sk-ant-..."],
    ["Ollama (local)", "ollama", "llama3.2", "No API key needed"],
    ["OpenRouter", "openrouter", "openrouter/auto", "sk-or-..."],
  ],
};

const providersId: Extract<GuideBlock, { kind: "table" }> = {
  kind: "table",
  head: ["Provider", "DEFAULT_AI_PROVIDER", "DEFAULT_AI_MODEL", "Contoh API key"],
  rows: [
    ["Google Gemini", "gemini", "gemini-flash-latest", "AIza..."],
    ["OpenAI", "openai", "gpt-4o-mini", "sk-proj-..."],
    ["Anthropic", "anthropic", "claude-sonnet-5-5", "sk-ant-..."],
    ["Ollama (lokal)", "ollama", "llama3.2", "Tanpa API key"],
    ["OpenRouter", "openrouter", "openrouter/auto", "sk-or-..."],
  ],
};

export const GUIDE: Record<"en" | "id", GuideSection[]> = {
  id: [
    {
      id: "prerequisites",
      title: "Prasyarat",
      blocks: [
        { kind: "p", text: "Sebelum menjalankan aplikasi, pastikan komputer Anda memiliki:" },
        {
          kind: "table",
          head: ["Software", "Versi minimum", "Keterangan"],
          rows: [
            ["Node.js", "22.x atau lebih baru", "Runtime JavaScript. Cek: node --version"],
            ["npm", "10.x atau lebih baru", "Package manager. Cek: npm --version"],
            [
              "Docker Desktop",
              "Versi terbaru",
              "Untuk menjalankan PostgreSQL, serta Scan dan Run proyek hasil (image semgrep/semgrep dan aquasec/trivy). Unduh di docker.com/products/docker-desktop",
            ],
            ["Git", "Versi terbaru", "Version control. Cek: git --version"],
            [
              "API key AI",
              "-",
              "12 provider termasuk Gemini, OpenAI, Anthropic, OpenRouter, atau Ollama (opsional untuk demo)",
            ],
          ],
        },
      ],
    },
    {
      id: "open-project",
      title: "Langkah 1: Buka proyek",
      blocks: [
        { kind: "p", text: "Buka terminal (Command Prompt, PowerShell, atau Terminal) lalu masuk ke direktori proyek:" },
        { kind: "code", text: "cd path/to/project" },
        {
          kind: "note",
          text: "Ganti path/to/project dengan folder proyek Anda. Jika belum punya salinan, jalankan: git clone <url-repo>, lalu cd ke folder hasil clone.",
        },
      ],
    },
    {
      id: "install",
      title: "Langkah 2: Pasang dependensi",
      blocks: [
        { kind: "p", text: "Pasang semua package yang dibutuhkan:" },
        { kind: "code", text: "npm install" },
        {
          kind: "p",
          text: "Proses ini membutuhkan waktu 1–3 menit tergantung kecepatan internet. Tunggu sampai selesai tanpa error.",
        },
      ],
    },
    {
      id: "environment",
      title: "Langkah 3: Siapkan berkas .env",
      blocks: [
        { kind: "p", text: "Buat berkas .env dari template yang sudah ada (pilih sesuai sistem operasi):" },
        { kind: "code", text: "# Windows\ncopy .env.example .env\n# macOS / Linux\ncp .env.example .env" },
        { kind: "p", text: "Lalu buka .env dan isi bagian-bagian berikut." },
        { kind: "p", text: "3.1 Database URL" },
        { kind: "code", text: 'DATABASE_URL="postgresql://postgres:postgres@localhost:5432/secure_sdlc?schema=public"' },
        { kind: "p", text: "3.2 Auth secret" },
        { kind: "p", text: "Buat AUTH_SECRET dengan perintah:" },
        { kind: "code", text: "openssl rand -base64 32" },
        { kind: "code", text: 'AUTH_SECRET="<value-from-the-command-above>"' },
        { kind: "p", text: "3.3 Encryption master key" },
        { kind: "p", text: "Buat ENCRYPTION_MASTER_KEY dengan perintah:" },
        { kind: "code", text: "openssl rand -hex 32" },
        { kind: "code", text: 'ENCRYPTION_MASTER_KEY="<value-from-the-command-above>"' },
        { kind: "p", text: "3.4 API key AI" },
        { kind: "p", text: "Isi API key dari provider AI yang ingin digunakan. Model default juga bisa diganti lewat Pengaturan setelah aplikasi berjalan." },
        {
          kind: "table",
          head: providersId.head,
          rows: providersId.rows,
        },
        { kind: "p", text: "Contoh isi .env untuk Gemini:" },
        {
          kind: "code",
          text: 'DEFAULT_AI_PROVIDER="gemini"\nDEFAULT_AI_MODEL="gemini-flash-latest"\nDEFAULT_AI_API_KEY="your-api-key-here"',
        },
        {
          kind: "note",
          text: "Tanpa API key, aplikasi tetap bisa dijalankan, tetapi fitur chat AI tidak akan berfungsi.",
        },
      ],
    },
    {
      id: "database",
      title: "Langkah 4: Jalankan PostgreSQL",
      blocks: [
        { kind: "p", text: "Buka Docker Desktop terlebih dahulu, lalu jalankan perintah berikut di terminal." },
        { kind: "p", text: "Cek apakah container sudah ada:" },
        { kind: "code", text: 'docker ps -a --filter "name=secure-sdlc"' },
        { kind: "p", text: "Jika belum ada, buat container baru:" },
        {
          kind: "code",
          text: "docker run --name secure-sdlc-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=secure_sdlc -p 5432:5432 -d postgres:16-alpine",
        },
        { kind: "p", text: "Jika sudah ada dengan status Exited, jalankan:" },
        { kind: "code", text: "docker start secure-sdlc-db" },
        { kind: "p", text: "Pastikan container berjalan:" },
        { kind: "code", text: 'docker ps --filter "name=secure-sdlc-db"' },
        { kind: "note", text: "Status yang benar adalah Up (running) di port 5432." },
      ],
    },
    {
      id: "migrate",
      title: "Langkah 5: Jalankan migrations",
      blocks: [
        { kind: "p", text: "Buat Prisma Client, lalu jalankan migrations untuk membuat semua tabel database sesuai schema Prisma:" },
        { kind: "code", text: "npm run db:generate\nnpm run db:migrate" },
        {
          kind: "note",
          text: "Jika muncul error P1001: Can't reach database server, pastikan container PostgreSQL dari Langkah 4 sudah berjalan.",
        },
      ],
    },
    {
      id: "seed",
      title: "Langkah 6: Seed data awal",
      blocks: [
        {
          kind: "p",
          text: "Seed mengisi database dengan data awal: 12 provider AI, 5 tahap SDLC, 42 tugas NIST SSDF, dan pemetaannya ke kontrol Annex A.",
        },
        { kind: "code", text: "npm run db:seed" },
        { kind: "p", text: "Keluaran yang diharapkan:" },
        { kind: "code", text: "Seeded 12 providers, 5 stages, 42 NIST SSDF controls." },
      ],
    },
    {
      id: "run",
      title: "Langkah 7: Jalankan aplikasi",
      blocks: [
        { kind: "p", text: "Jalankan aplikasi dalam mode development:" },
        { kind: "code", text: "npm run dev" },
        { kind: "p", text: "Tunggu hingga muncul tulisan:" },
        { kind: "code", text: "Ready in http://localhost:3000" },
      ],
    },
    {
      id: "open",
      title: "Langkah 8: Buka aplikasi di browser",
      blocks: [
        { kind: "p", text: "Buka browser (Chrome, Edge, atau Firefox) dan akses:" },
        { kind: "code", text: "http://localhost:3000" },
        {
          kind: "p",
          text: "localhost:3000 membuka halaman landing. Masuk dari halaman itu: daftar dan masuk dengan email dan kata sandi, atau dengan GitHub bila OAuth sudah diisi. Tombol “Masuk dengan Akun Dev (lokal)” hanya muncul di luar mode production.",
        },
      ],
    },
    {
      id: "new-project",
      title: "Langkah 9: Membuat proyek baru",
      blocks: [
        { kind: "p", text: "Setelah masuk, ikuti langkah berikut:" },
        {
          kind: "steps",
          items: [
            "Klik tombol “Proyek Baru” di dasbor.",
            "Isi nama proyek (contoh: Toko Online Sederhana).",
            "Pilih template: Kustom, Toko Online / E-Commerce, Dasbor SaaS, Backend REST API, atau Portal Pembelajaran / LMS.",
            "Pilih bahasa konten website (en atau id).",
            "Klik tombol “Proyek Baru” di dalam dialog untuk membuat proyek.",
          ],
        },
        {
          kind: "p",
          text: "Proyek dibuat dengan lima tahap SDLC. Anda langsung masuk ke studio Tahap 1, dan analisis Tahap 1 dibuat otomatis di latar belakang.",
        },
      ],
    },
    {
      id: "chat",
      title: "Langkah 10: Chat dengan AI di studio",
      blocks: [
        { kind: "p", text: "Setelah proyek dibuat, ikuti langkah berikut:" },
        {
          kind: "steps",
          items: [
            "Setelah proyek dibuat, Anda berada di Tahap 1: Analisis & Kebutuhan. Analisis awal dibuat otomatis; tunggu hingga selesai.",
            "Klik “Mulai Tahap” bila tahap belum dimulai.",
            "Gunakan panel chat untuk menyempurnakan hasil (contoh: “Tambahkan kebutuhan pembayaran dan ringkasan risikonya”).",
            "Pilih mode chat: Rencana untuk menyusun dan menyetujui rencana, Bangun untuk menjalankan rencana yang sudah disetujui.",
            "Klik “Kirim” atau tekan Ctrl/⌘ + Enter. Enter saja membuat baris baru.",
            "Tunggu AI merespons.",
          ],
        },
        { kind: "p", text: "AI akan memberi analisis scope, rekomendasi stack, persyaratan keamanan (NIST/ISO), klasifikasi data, dan rekomendasi keamanan dengan tingkat keparahan." },
      ],
    },
    {
      id: "complete-stage",
      title: "Langkah 11: Menyelesaikan tahap",
      blocks: [
        { kind: "p", text: "Setelah semua sub-langkah tahap terpenuhi:" },
        {
          kind: "steps",
          items: [
            "Klik “Selesaikan Tahap” (pada tahap terakhir: “Selesaikan Proyek”).",
            "Sistem memvalidasi apakah semua sub-langkah sudah terjawab.",
            "Jika valid, status tahap berubah menjadi Selesai.",
            "Lanjut ke tahap berikutnya.",
          ],
        },
      ],
    },
    {
      id: "troubleshooting",
      title: "Pemecahan masalah",
      blocks: [
        {
          kind: "table",
          head: ["Error", "Penyebab", "Solusi"],
          rows: [
            [
              "P1001: Can't reach database server",
              "PostgreSQL tidak berjalan",
              "Pastikan container berjalan: docker start secure-sdlc-db",
            ],
            [
              "P2002: Unique constraint failed",
              "Data sudah ada di database",
              "Normal bila sudah pernah seed. Tidak perlu dilakukan apa-apa.",
            ],
            [
              "AI request failed (500)",
              "API key tidak valid atau model salah",
              "Periksa DEFAULT_AI_API_KEY dan DEFAULT_AI_MODEL di .env",
            ],
            [
              "NO_MODEL_CONFIGURED (400)",
              "Belum ada API key yang diisi",
              "Isi DEFAULT_AI_API_KEY di .env atau tambahkan model di Pengaturan.",
            ],
            [
              "Invalid or missing CSRF token (403)",
              "Cookie CSRF belum terbentuk",
              "Muat ulang halaman (F5), lalu coba lagi.",
            ],
            ["Rate limit exceeded (429)", "Terlalu banyak permintaan", "Tunggu 1–2 menit lalu coba lagi."],
            [
              "ECONNRESET",
              "Koneksi ke provider AI terputus",
              "Periksa koneksi internet. Jika memakai Ollama, pastikan server Ollama berjalan.",
            ],
            [
              "Port 3000 sudah dipakai",
              "Port dipakai proses lain",
              "Hentikan prosesnya: netstat -ano | findstr :3000 (Windows) atau lsof -i :3000 (macOS/Linux).",
            ],
          ],
        },
      ],
    },
    {
      id: "commands",
      title: "Perintah penting lainnya",
      blocks: [
        {
          kind: "table",
          head: ["Perintah", "Fungsi"],
          rows: [
            ["npm run dev", "Jalankan aplikasi mode development"],
            ["npm run build", "Build aplikasi untuk production"],
            ["npm run start", "Jalankan aplikasi mode production"],
            ["npm run db:generate", "Buat Prisma Client dari schema"],
            ["npm run db:migrate", "Jalankan migrations database"],
            ["npm run db:seed", "Seed data awal (provider, tahap, NIST)"],
            ["npm run db:studio", "Buka Prisma Studio (GUI database)"],
            ["npx tsc --noEmit", "Periksa error TypeScript"],
            ["npm run lint", "Periksa gaya kode"],
            ["docker ps", "Lihat container yang berjalan"],
            ["docker start secure-sdlc-db", "Nyalakan container database"],
            ["docker stop secure-sdlc-db", "Matikan container database"],
          ],
        },
      ],
    },
    {
      id: "summary",
      title: "Ringkasan semua perintah",
      blocks: [
        { kind: "p", text: "Jalankan berurutan:" },
        {
          kind: "code",
          text: String.raw`# 1. Enter the project directory
cd path/to/project
# 2. Install dependencies
npm install
# 3. Prepare .env: run only the line for your OS
# Windows
copy .env.example .env
# macOS / Linux
cp .env.example .env
# -> Edit .env: AUTH_SECRET, ENCRYPTION_MASTER_KEY, DEFAULT_AI_API_KEY
# 4. Start the database
docker run --name secure-sdlc-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=secure_sdlc -p 5432:5432 -d postgres:16-alpine
# 5. Prisma Client and migrations
npm run db:generate
npm run db:migrate
# 6. Seed initial data
npm run db:seed
# 7. Run the app
npm run dev
# 8. Open http://localhost:3000`,
        },
      ],
    },
  ],
  en: [
    {
      id: "prerequisites",
      title: "Prerequisites",
      blocks: [
        { kind: "p", text: "Before running the application, make sure the machine has:" },
        {
          kind: "table",
          head: ["Software", "Minimum version", "Notes"],
          rows: [
            ["Node.js", "22.x or newer", "JavaScript runtime. Check: node --version"],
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
              "12 providers including Gemini, OpenAI, Anthropic, OpenRouter, or Ollama (optional for a demo)",
            ],
          ],
        },
      ],
    },
    {
      id: "open-project",
      title: "Step 1: Open the project",
      blocks: [
        { kind: "p", text: "Open a terminal (Command Prompt, PowerShell, or Terminal) and enter the project directory:" },
        { kind: "code", text: "cd path/to/project" },
        { kind: "note", text: "Replace path/to/project with your project folder. If you do not have a copy yet, run: git clone <repo-url>, then cd into the cloned folder." },
      ],
    },
    {
      id: "install",
      title: "Step 2: Install dependencies",
      blocks: [
        { kind: "p", text: "Install every required package:" },
        { kind: "code", text: "npm install" },
        {
          kind: "p",
          text: "This takes about 1–3 minutes depending on the connection. Wait until it finishes without errors.",
        },
      ],
    },
    {
      id: "environment",
      title: "Step 3: Prepare the .env file",
      blocks: [
        { kind: "p", text: "Create .env from the existing template (pick the one for your operating system):" },
        { kind: "code", text: "# Windows\ncopy .env.example .env\n# macOS / Linux\ncp .env.example .env" },
        { kind: "p", text: "Then open .env and fill in the following parts." },
        { kind: "p", text: "3.1 Database URL" },
        { kind: "code", text: 'DATABASE_URL="postgresql://postgres:postgres@localhost:5432/secure_sdlc?schema=public"' },
        { kind: "p", text: "3.2 Auth secret" },
        { kind: "p", text: "Generate AUTH_SECRET with:" },
        { kind: "code", text: "openssl rand -base64 32" },
        { kind: "code", text: 'AUTH_SECRET="<value-from-the-command-above>"' },
        { kind: "p", text: "3.3 Encryption master key" },
        { kind: "p", text: "Generate ENCRYPTION_MASTER_KEY with:" },
        { kind: "code", text: "openssl rand -hex 32" },
        { kind: "code", text: 'ENCRYPTION_MASTER_KEY="<value-from-the-command-above>"' },
        { kind: "p", text: "3.4 AI API key" },
        { kind: "p", text: "Fill in the API key of the AI provider you want to use. The default model can also be changed in Settings once the app is running." },
        {
          kind: "table",
          head: providersEn.head,
          rows: providersEn.rows,
        },
        { kind: "p", text: "Example .env for Gemini:" },
        {
          kind: "code",
          text: 'DEFAULT_AI_PROVIDER="gemini"\nDEFAULT_AI_MODEL="gemini-flash-latest"\nDEFAULT_AI_API_KEY="your-api-key-here"',
        },
        {
          kind: "note",
          text: "Without an API key the app still runs, but the AI chat features will not work.",
        },
      ],
    },
    {
      id: "database",
      title: "Step 4: Run PostgreSQL",
      blocks: [
        { kind: "p", text: "Open Docker Desktop first, then run the following commands in the terminal." },
        { kind: "p", text: "Check whether the container already exists:" },
        { kind: "code", text: 'docker ps -a --filter "name=secure-sdlc"' },
        { kind: "p", text: "If it does not exist, create it:" },
        {
          kind: "code",
          text: "docker run --name secure-sdlc-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=secure_sdlc -p 5432:5432 -d postgres:16-alpine",
        },
        { kind: "p", text: "If it exists with status Exited, start it:" },
        { kind: "code", text: "docker start secure-sdlc-db" },
        { kind: "p", text: "Make sure the container is running:" },
        { kind: "code", text: 'docker ps --filter "name=secure-sdlc-db"' },
        { kind: "note", text: "The correct status is Up (running) on port 5432." },
      ],
    },
    {
      id: "migrate",
      title: "Step 5: Run migrations",
      blocks: [
        { kind: "p", text: "Generate the Prisma Client, then run the migrations to create every database table from the Prisma schema:" },
        { kind: "code", text: "npm run db:generate\nnpm run db:migrate" },
        {
          kind: "note",
          text: "If you see P1001: Can't reach database server, make sure the PostgreSQL container from Step 4 is running.",
        },
      ],
    },
    {
      id: "seed",
      title: "Step 6: Seed initial data",
      blocks: [
        {
          kind: "p",
          text: "The seed fills the database with initial data: 12 AI providers, 5 SDLC stages, 42 NIST SSDF tasks, and their Annex A control mapping.",
        },
        { kind: "code", text: "npm run db:seed" },
        { kind: "p", text: "Expected output:" },
        { kind: "code", text: "Seeded 12 providers, 5 stages, 42 NIST SSDF controls." },
      ],
    },
    {
      id: "run",
      title: "Step 7: Run the application",
      blocks: [
        { kind: "p", text: "Start the app in development mode:" },
        { kind: "code", text: "npm run dev" },
        { kind: "p", text: "Wait until it prints:" },
        { kind: "code", text: "Ready in http://localhost:3000" },
      ],
    },
    {
      id: "open",
      title: "Step 8: Open the app in a browser",
      blocks: [
        { kind: "p", text: "Open a browser (Chrome, Edge, or Firefox) and go to:" },
        { kind: "code", text: "http://localhost:3000" },
        {
          kind: "p",
          text: "localhost:3000 opens the landing page. Sign in from there: sign up and sign in with email and password, or with GitHub once OAuth is configured. The “Sign in with Dev Account (local)” button only appears outside production mode.",
        },
      ],
    },
    {
      id: "new-project",
      title: "Step 9: Create a new project",
      blocks: [
        { kind: "p", text: "Once signed in, follow these steps:" },
        {
          kind: "steps",
          items: [
            "Click “New Project” on the dashboard.",
            "Enter a project name (for example: Simple Online Store).",
            "Pick a template: Custom, E-Commerce Storefront, SaaS Dashboard, REST API Backend, or LMS / Learning Portal.",
            "Pick the website content language (en or id).",
            "Click the “New Project” button inside the dialog to create the project.",
          ],
        },
        {
          kind: "p",
          text: "The project is created with five SDLC stages. You land straight in the Stage 1 studio, and the Stage 1 analysis is generated automatically in the background.",
        },
      ],
    },
    {
      id: "chat",
      title: "Step 10: Chat with the AI in the studio",
      blocks: [
        { kind: "p", text: "Once the project exists, follow these steps:" },
        {
          kind: "steps",
          items: [
            "Once the project is created you are in Stage 1: Analysis & Requirements. The first analysis is generated automatically; wait until it finishes.",
            "Click “Start Stage” if the stage has not started.",
            "Use the chat panel to refine the result (for example: “Add payment requirements and a risk summary”).",
            "Pick a chat mode: Plan to draft and approve a plan, Build to execute the approved plan.",
            "Click “Send” or press Ctrl/⌘ + Enter. Enter alone inserts a new line.",
            "Wait for the AI response.",
          ],
        },
        { kind: "p", text: "The AI returns scope analysis, stack recommendations, security requirements (NIST/ISO), data classification, and security recommendations with severity levels." },
      ],
    },
    {
      id: "complete-stage",
      title: "Step 11: Complete a stage",
      blocks: [
        { kind: "p", text: "Once every sub-step of the stage is met:" },
        {
          kind: "steps",
          items: [
            "Click “Complete Stage” (on the last stage: “Finish Project”).",
            "The system validates that every sub-step is answered.",
            "If valid, the stage status becomes Completed.",
            "Continue to the next stage.",
          ],
        },
      ],
    },
    {
      id: "troubleshooting",
      title: "Troubleshooting",
      blocks: [
        {
          kind: "table",
          head: ["Error", "Cause", "Fix"],
          rows: [
            [
              "P1001: Can't reach database server",
              "PostgreSQL is not running",
              "Make sure the container runs: docker start secure-sdlc-db",
            ],
            [
              "P2002: Unique constraint failed",
              "The data already exists",
              "Normal after a previous seed. Nothing to do.",
            ],
            [
              "AI request failed (500)",
              "Invalid API key or wrong model",
              "Check DEFAULT_AI_API_KEY and DEFAULT_AI_MODEL in .env",
            ],
            [
              "NO_MODEL_CONFIGURED (400)",
              "No API key is set",
              "Set DEFAULT_AI_API_KEY in .env or add a model in Settings.",
            ],
            [
              "Invalid or missing CSRF token (403)",
              "The CSRF cookie is not set yet",
              "Reload the page (F5), then try again.",
            ],
            ["Rate limit exceeded (429)", "Too many requests", "Wait 1–2 minutes and try again."],
            [
              "ECONNRESET",
              "The connection to the AI provider dropped",
              "Check the internet connection. With Ollama, make sure the Ollama server is running.",
            ],
            [
              "Port 3000 already in use",
              "Another process holds the port",
              "Stop it: netstat -ano | findstr :3000 (Windows) or lsof -i :3000 (macOS/Linux).",
            ],
          ],
        },
      ],
    },
    {
      id: "commands",
      title: "Other useful commands",
      blocks: [
        {
          kind: "table",
          head: ["Command", "Purpose"],
          rows: [
            ["npm run dev", "Run the app in development mode"],
            ["npm run build", "Build the app for production"],
            ["npm run start", "Run the app in production mode"],
            ["npm run db:generate", "Generate the Prisma Client from the schema"],
            ["npm run db:migrate", "Run database migrations"],
            ["npm run db:seed", "Seed initial data (providers, stages, NIST)"],
            ["npm run db:studio", "Open Prisma Studio (database GUI)"],
            ["npx tsc --noEmit", "Check TypeScript errors"],
            ["npm run lint", "Check code style"],
            ["docker ps", "List running containers"],
            ["docker start secure-sdlc-db", "Start the database container"],
            ["docker stop secure-sdlc-db", "Stop the database container"],
          ],
        },
      ],
    },
    {
      id: "summary",
      title: "All commands in order",
      blocks: [
        { kind: "p", text: "Run them in sequence:" },
        {
          kind: "code",
          text: String.raw`# 1. Enter the project directory
cd path/to/project
# 2. Install dependencies
npm install
# 3. Prepare .env: run only the line for your OS
# Windows
copy .env.example .env
# macOS / Linux
cp .env.example .env
# -> Edit .env: AUTH_SECRET, ENCRYPTION_MASTER_KEY, DEFAULT_AI_API_KEY
# 4. Start the database
docker run --name secure-sdlc-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=secure_sdlc -p 5432:5432 -d postgres:16-alpine
# 5. Prisma Client and migrations
npm run db:generate
npm run db:migrate
# 6. Seed initial data
npm run db:seed
# 7. Run the app
npm run dev
# 8. Open http://localhost:3000`,
        },
      ],
    },
  ],
};
