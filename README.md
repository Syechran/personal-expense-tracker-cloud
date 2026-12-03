# Personal Expense Tracker

Aplikasi pencatat keuangan pribadi multi-user: React + Vite (PWA) di frontend, Express + PostgreSQL di backend, dengan autentikasi email/password dan session cookie.

## Stack

- Frontend: React 19, Vite, `vite-plugin-pwa`
- Backend: Express 5, `express-session`, `connect-pg-simple`
- Database: PostgreSQL (skema dibuat otomatis saat server start)
- Auth: bcrypt + session cookie httpOnly

## Menjalankan dengan Docker (paling cepat)

```bash
docker compose up -d --build
```

Buka `http://localhost:8080`, lalu daftar akun baru. Data PostgreSQL disimpan di volume `pgdata` dan tetap ada setelah container dimatikan. Lihat log dengan `docker compose logs -f app` dan hentikan dengan `docker compose down`.

Port aplikasi dan database di-bind ke `127.0.0.1` secara default agar tidak terbuka ke publik. Untuk mengakses dari perangkat lain di jaringan lokal, set `APP_HOST=0.0.0.0`. Untuk VPS, gunakan Nginx sebagai reverse proxy ke `127.0.0.1:8080`.

Ganti secret dan password sebelum deploy. Cara paling aman: isi nilainya di `.env` (Compose membaca `.env` otomatis).

```dotenv
SESSION_SECRET=string-acak-minimal-32-karakter
POSTGRES_PASSWORD=password-db-yang-kuat
COOKIE_SECURE=true
```

Lalu jalankan:

```bash
docker compose up -d --build
```

Di fish, jangan memakai sintaks `VAR=nilai command`; gunakan `env VAR=nilai command` atau isi `.env` seperti di atas. Gunakan password database yang aman untuk URL (huruf/angka), karena nilainya dirangkai ke `DATABASE_URL`.

## Development lokal

1. Salin environment:

   ```bash
   cp .env.example .env
   ```

2. Jalankan PostgreSQL saja:

   ```bash
   docker compose up -d db
   ```

3. Install dependensi dan jalankan backend + frontend:

   ```bash
   npm install
   npm run dev:api   # http://localhost:5000
   npm run dev       # http://localhost:5173
   ```

   Vite mem-proxy `/api` ke `localhost:5000` (lihat `vite.config.js`).

## Environment

| Variabel | Wajib | Keterangan |
|---|---|---|
| `DATABASE_URL` | ya | Connection string PostgreSQL |
| `SESSION_SECRET` | ya (production) | Minimal 32 karakter |
| `COOKIE_SECURE` | tidak | `true` jika diakses lewat HTTPS; default mengikuti `NODE_ENV` |
| `DATABASE_SSL` | tidak | `true` untuk database terkelola yang mewajibkan SSL |
| `PORT` | tidak | Default `5000` |
| `SESSION_COOKIE_NAME` | tidak | Default `sid` |
| `PG_POOL_MAX` | tidak | Default `10` |
| `APP_HOST` | tidak | Default `127.0.0.1` (Docker Compose) |
| `APP_PORT` | tidak | Default `8080` (Docker Compose) |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | tidak | Default `expense` (Docker Compose) |
| `POSTGRES_PORT` | tidak | Default `5432`, hanya di-bind ke localhost |
| `AI_ENABLED` | tidak | `true` untuk mengaktifkan AI; default `false` |
| `AI_PROVIDER` | tidak | `gemini`, `deepseek`, atau `mock` (mock hanya development) |
| `AI_API_KEY` | jika AI aktif | API key provider; jangan commit |
| `AI_MODEL` | tidak | Kosongkan untuk default provider |
| `AI_DAILY_LIMIT` | tidak | Kuota pesan AI per user per hari; default `20` |
| `AI_MAX_OUTPUT_TOKENS` | tidak | Default `700` |
| `AI_TIMEOUT_MS` | tidak | Timeout provider; default `45000` |

Jika mengubah `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, atau `POSTGRES_PORT`, sesuaikan juga `DATABASE_URL` yang dipakai saat menjalankan API langsung di host (bukan lewat Docker Compose).

## Endpoint API

| Method | Endpoint | Keterangan |
|---|---|---|
| `POST` | `/api/auth/register` | Daftar akun |
| `POST` | `/api/auth/login` | Masuk |
| `POST` | `/api/auth/logout` | Keluar |
| `GET` | `/api/auth/me` | User yang sedang login |
| `PATCH` | `/api/auth/me` | Ubah nama dan/atau foto profil |
| `GET/POST` | `/api/accounts` | Daftar / tambah rekening |
| `DELETE` | `/api/accounts/:id` | Hapus rekening |
| `GET/POST` | `/api/categories` | Daftar / tambah kategori |
| `DELETE` | `/api/categories/:id` | Hapus kategori |
| `GET/POST` | `/api/transactions` | Daftar / tambah transaksi |
| `PUT/DELETE` | `/api/transactions/:id` | Ubah / hapus transaksi |
| `GET` | `/api/transactions/export?days=7\|30` | Unduh transaksi sebagai `.xlsx` |
| `GET` | `/api/ai/status` | Status konfigurasi dan sisa kuota AI |
| `POST` | `/api/ai/chat` | Chat dengan asisten keuangan AI |
| `GET` | `/api/health` | Cek server + database |

Semua endpoint data (accounts, categories, transactions) membutuhkan sesi login. Setiap query dibatasi `user_id` milik sesi.

## Profile

Profile dibuka lewat tombol Profile di navbar (avatar/inisial pengguna). Navbar berisi Home, Overview, Add, AI, dan Profile. Fitur yang tersedia:

- Ubah foto profil (dikompres di browser menjadi 256×256, disimpan di kolom `users.avatar`).
- Ubah nama.
- Export transaksi 7 atau 30 hari terakhir ke file Excel.
- Install aplikasi PWA; jika sudah terpasang, statusnya menjadi "Aplikasi sudah terpasang".
- Logout.

Ukuran foto setelah dikompres dibatasi 512 KB. Format yang diterima: JPEG, PNG, dan WebP.

## Install PWA

Saat pertama kali membuka halaman login atau aplikasi, muncul penawaran install setelah sekitar 1,2 detik.

- Chrome/Edge/Android: tombol **Install Sekarang** memakai `beforeinstallprompt`.
- iOS Safari: ikuti petunjuk **Bagikan → Tambahkan ke Layar Utama**.
- Browser lain: ikuti petunjuk menu browser; Chrome/Edge disarankan.
- Jika ditutup, penawaran tidak muncul selama 7 hari.
- Jika aplikasi sudah dibuka dalam mode standalone/terinstall, penawaran tidak muncul.
- Penawaran juga bisa dibuka kapan saja dari **Profile → Install Aplikasi**.

Browser tidak mengizinkan install prompt otomatis tanpa klik pengguna, jadi modal ini yang menjadi penawaran, lalu tombol Install memicu dialog resmi browser. Untuk production, PWA membutuhkan HTTPS; `localhost` tetap bisa untuk pengujian.

## AI Assistant

Tab **AI** di navbar membuka chat untuk konsultasi keuangan. Backend hanya mengirim **ringkasan** transaksi 30 hari terakhir, saldo total, saldo per rekening, kategori, pengeluaran terbesar, dan transaksi terbaru. Catatan transaksi tidak dikirim. Seluruh data diambil dari database berdasarkan user yang sedang login; client tidak bisa menyisipkan data transaksi palsu.

AI tidak aktif secara default. Isi environment berikut di server:

```dotenv
AI_ENABLED=true
AI_PROVIDER=gemini
AI_API_KEY=isi-api-key
AI_MODEL=gemini-2.5-flash
AI_DAILY_LIMIT=20
```

Untuk DeepSeek:

```dotenv
AI_ENABLED=true
AI_PROVIDER=deepseek
AI_API_KEY=isi-api-key
AI_MODEL=deepseek-chat
```

Catatan:

- API key hanya dibaca backend. Jangan pernah memakai variabel `VITE_` untuk key.
- Kuota harian dan rate limit mencegah pemakaian berlebihan.
- Ringkasan keuangan dikirim ke provider AI. Jelaskan hal ini ke pengguna dan jangan kirim email/password.
- Jawaban AI bersifat saran umum, bukan nasihat keuangan profesional.
- Riwayat chat hanya disimpan di memori selama aplikasi terbuka; tidak masuk database.
- AI dibatasi untuk topik keuangan. Pertanyaan coding/HTML, resep, politik, dan topik umum lain akan diarahkan kembali ke keuangan.
- Jawaban yang tetap mengandung kode/HTML akan diblokir dan diganti dengan arahan ke topik keuangan.
- Jika provider gagal, aplikasi utama tetap berjalan dan tab AI menampilkan pesan error.
- Jika memakai Nginx, set `proxy_read_timeout 90s` agar respons AI yang lambat tidak terputus.
- Untuk menguji UI tanpa API key di development, gunakan `AI_ENABLED=true` dan `AI_PROVIDER=mock`. Mock otomatis ditolak di production.

## Deploy VPS tanpa Docker

1. Install Node.js 22 dan PostgreSQL.
2. Buat database dan user PostgreSQL.
3. `npm ci && npm run build`
4. Jalankan `npm start` dengan `systemd`, lalu reverse-proxy `/api` ke port backend memakai Nginx.
5. Set `NODE_ENV=production`, `SESSION_SECRET`, `DATABASE_URL`, dan `COOKIE_SECURE=true` (HTTPS).
6. Jika memakai AI, set `AI_ENABLED=true`, `AI_PROVIDER`, `AI_API_KEY`, dan `AI_MODEL` di environment service. Pastikan VPS bisa mengakses API provider.
7. Pastikan PostgreSQL hanya listen di localhost/firewall, lalu backup database secara berkala.

Docker untuk produksi tetap bisa dipakai, tetapi tidak wajib. Untuk VPS kecil, build sebaiknya dilakukan di lokal/CI, bukan di VPS.

## Catatan migrasi

- Google Sheets, `googleapis`, service account, dan `credentials.json` tidak dipakai lagi.
- Daftar rekening dan kategori sekarang tersimpan di database, bukan `localStorage`.
- Draft transaksi tetap disimpan di `localStorage` dengan key per user (`txDraft:<userId>`).
- Skema database ada di `api/schema.sql` dan dijalankan otomatis saat startup.
