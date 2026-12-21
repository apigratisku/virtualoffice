# VirtualOffice — 3D Isometric Multi-Agent Office

Kantor virtual 3D isometrik (Three.js) dengan 3 bot agen: **NOC Draven**, **CS Ahri**, dan **NOC Darius**. Bot menjawab perintah yang di-mention (`@draven`, `@ahri`, `@darius`) dan menampilkan animasi kerja di kantor.

Yang baru: **tidak lagi bergantung pada Hermes.** Setiap user yang login mengisi **API Key, Base URL, dan Model** miliknya sendiri lewat halaman **Admin** (`/admin`). Server memanggil API yang kompatibel dengan OpenAI secara langsung.

## Fitur

- 🏢 Kantor 3D isometrik Three.js + animasi jadwal kerja WITA, rapat, pantry, manager, dll.
- 🤖 3 bot agen dengan peran berbeda (NOC, Customer Service, DevOps).
- 🔑 **Halaman Admin `/admin`**:
  - API Key + Base URL + Model **per user** (setiap akun menyimpan miliknya sendiri).
  - Tombol **Tes Koneksi** untuk memastikan key & model valid.
  - API key **dienkripsi AES-256-GCM** di server dan tidak pernah dikirim balik ke browser.
  - Manajemen user (tambah user, ganti password, hapus) untuk role admin.
- 🌐 Kompatibel dengan provider OpenAI-compatible: OpenAI, OpenRouter, DeepSeek, Groq, Together, Ollama, LM Studio, vLLM, dsb.
- 👁️ Role `viewer` (lihat saja) dan `admin` (kontrol penuh).
- 💬 Chat realtime (SSE) dengan mention bot dan riwayat di memori.
- 🧩 Integrasi Hermes/Telegram **opsional** — kalau Hermes tidak terpasang, fitur ini otomatis nonaktif tanpa error.

## Prasyarat

- Node.js **18+** (butuh `fetch` global; disarankan Node 20/22)
- `npm`
- (Opsional) Python 3 + Hermes kalau ingin memuat riwayat Telegram lama

## Cara Menjalankan (clone baru)

```bash
git clone https://github.com/apigratisku/virtualoffice.git
cd virtualoffice
npm install
cp .env.example .env    # opsional, bisa langsung jalan tanpa .env
npm start
```

Buka `http://localhost:3400`.

### Login pertama

Kalau `users.json` belum ada, aplikasi otomatis membuat akun admin pertama:

| Username | Password | Role |
|---|---|---|
| `admin` | `admin123` | admin |

Atau set `ADMIN_USERNAME` / `ADMIN_PASSWORD` di `.env` **sebelum** menjalankan pertama kali.

> Segera ganti password di halaman Admin → Manajemen User setelah login pertama.

## Mengatur API Key & Model

1. Login, lalu klik tombol **⚙️ Admin** di header (atau buka `/admin`).
2. Di bagian **API Key & Model AI**:
   - Pilih preset provider (OpenAI / OpenRouter / DeepSeek / Groq / Together / Ollama) atau isi **Base URL** manual.
   - Tempel **API Key**.
   - Isi **Model** (nama model persis seperti di provider, contoh `gpt-4o-mini`, `openai/gpt-4o-mini`, `deepseek-chat`).
   - Klik **💾 Simpan Pengaturan**, lalu **🔌 Tes Koneksi**.
3. Kembali ke kantor (`← Kembali ke Kantor`). Mention bot, misalnya:
   `@draven cek status gateway dan routing`

Pengaturan disimpan per akun di `data/ai-settings.json` (tidak ikut Git). User lain yang login di aplikasi yang sama punya API key & model sendiri.

### Contoh Base URL

| Provider | Base URL | Contoh model |
|---|---|---|
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| OpenRouter | `https://openrouter.ai/api/v1` | `openai/gpt-4o-mini` |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` |
| Groq | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` |
| Together AI | `https://api.together.xyz/v1` | `meta-llama/Llama-3.3-70B-Instruct-Turbo` |
| Ollama (lokal) | `http://127.0.0.1:11434/v1` | `llama3.1` |

Endpoint yang dipanggil: `POST {Base URL}/chat/completions` dengan header `Authorization: Bearer <API Key>`.

## Konfigurasi Environment

Lihat `.env.example`. Variabel penting:

| Variabel | Default | Keterangan |
|---|---|---|
| `PORT` | `3400` | Port aplikasi |
| `HOST` | `127.0.0.1` | Bind address (`0.0.0.0` untuk akses langsung/Docker) |
| `AUTH_SECRET` | acak di `data/.auth-secret` | Secret cookie sesi + enkripsi API key |
| `SETTINGS_SECRET` | ikut `AUTH_SECRET` | Kunci enkripsi khusus API key (opsional) |
| `ADMIN_USERNAME` | `admin` | Username admin saat `users.json` pertama dibuat |
| `ADMIN_PASSWORD` | `admin123` | Password admin saat `users.json` pertama dibuat |
| `USERS_FILE` | `./users.json` | Lokasi file user (opsional) |
| `HERMES_ENABLED` | auto-detect | `1` paksa aktif, `0` paksa nonaktif |
| `TELEGRAM_GROUP_ID` | kosong | Kalau diisi + Hermes ada, balasan bot diteruskan ke Telegram |
| `HERMES_PROFILES_DIR` | `~/.hermes/profiles` | Lokasi profil Hermes |

## Deploy dengan PM2 + Nginx

```bash
npm install --omit=dev
pm2 start server.js --name virtualoffice
pm2 save
```

Contoh Nginx reverse proxy:

```nginx
server {
    server_name virtualoffice.example.com;
    location / {
        proxy_pass http://127.0.0.1:3400;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_buffering off;   # penting untuk SSE /api/events
        proxy_read_timeout 300s;
    }
}
```

## Struktur Proyek

```
.
├── server.js          # Express: auth, API chat, API admin, SSE
├── llm.js             # Klien OpenAI-compatible (chat completions + tes koneksi)
├── ai-store.js        # Penyimpanan & enkripsi API key/model per user
├── hermes-sync.js     # Integrasi opsional Hermes/Telegram (aman jika tidak ada)
├── package.json
├── public/
│   ├── index.html     # Kantor 3D
│   ├── app.js         # Three.js + logika UI kantor
│   ├── style.css
│   ├── login.html     # Halaman login
│   ├── admin.html     # Halaman Admin: API Key, Model AI, Manajemen User
│   └── vendor/        # three.min.js + OrbitControls.js
├── data/              # (runtime, gitignored) ai-settings.json, .auth-secret
└── users.json         # (runtime, gitignored) akun user
```

## Keamanan & Data yang Tidak Ikut Git

- `data/` (API key terenkripsi, secret acak) → gitignored
- `users.json` (akun & password) → gitignored
- `.env` → gitignored

Jangan commit file-file tersebut. Kalau ingin berbagi repo, clone bersih hanya butuh `npm install` lalu isi API key lewat halaman Admin.

Catatan: password user di `users.json` disimpan sebagai teks biasa (plaintext) agar kompatibel dengan data lama; gunakan password unik, batasi akses file server, dan jangan commit `users.json`. Untuk produksi, pasang HTTPS di reverse proxy.

## Kustomisasi Branding

Nama "NTBDev" masih muncul di tekstur 3D (`public/app.js`) dan judul halaman (`public/index.html`, `public/login.html`, `public/admin.html`). Ubah teks tersebut sesuai brand Anda. Handle bot (`@ntbdev_dravenbot`, dst.) bisa diganti di `server.js`, `hermes-sync.js`, dan `public/index.html` / `public/app.js`.

## Lisensi

Bebas dipakai dan dimodifikasi untuk proyek Anda.
