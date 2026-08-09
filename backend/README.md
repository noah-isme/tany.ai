# tany.ai Backend (Golang + Gin)

Layanan API awal untuk prototipe tany.ai. Server ini menyiapkan endpoint dasar dan knowledge base statis yang akan digunakan
sebagai konteks bagi AI assistant.

## 🚀 Fitur
- Endpoint `GET /healthz` untuk pemeriksaan kesehatan database.
- Endpoint `GET /api/v1/knowledge-base` yang mengagregasi profil, skills, layanan aktif, dan proyek dari PostgreSQL lengkap dengan cache in-memory single-flight, invalidasi versi lintas instance, dan header `ETag`.
- Endpoint `POST /api/v1/chat` yang menyusun prompt grounded dari knowledge base internal, meneruskan ke provider AI (Gemini atau mock), serta menyimpan riwayat percakapan ke tabel `chat_history`.
- Invalidasi cache otomatis ketika data admin (profil/skills/services/projects) berubah.
- Analytics admin dengan rentang tanggal half-open, metrik session/user yang terpisah, dan cleanup retensi harian.
- Reindex embedding dan external sync berjalan sebagai background job dengan status dan guard concurrency.
- Rate limit dan logging terstruktur untuk endpoint publik (`/knowledge-base`, `/chat`).

## 🤖 AI Provider

- Set `AI_PROVIDER=gemini` untuk menggunakan Google Gemini melalui endpoint server-side. Jika variabel ini tidak di-set atau key kosong, backend otomatis menggunakan provider mock deterministik.
- Simpan credential pada `GOOGLE_GENAI_API_KEY` dan pilih model via `GEMINI_MODEL` (default `gemini-1.5-pro`).
- Prompt builder baru (`internal/services/prompt`) memastikan konteks ringkas (top layanan & proyek) agar cocok dengan karakteristik Gemini.

## 🧱 Struktur Direktori
```
cmd/api/main.go          # Entry point server
internal/server/         # Konfigurasi Gin dan routing
internal/handlers/       # Handler HTTP (chat, admin, health)
internal/services/kb     # Aggregator knowledge base + cache
internal/services/prompt # Builder prompt yang aman
internal/jobs/           # Coordinator job reindex/sync dan endpoint status
internal/repos/          # Repository database (profil, skills, services, projects, chat history)
```

## 🧪 Testing
```
go test ./...
```

Unit test mencakup:
- Aggregator knowledge base (memastikan filter layanan aktif, featured project diurutkan, cache hit/miss).
- Prompt builder menghasilkan struktur teks konsisten.
- Handler chat menyimpan riwayat dan men-set header/metadata.
- Repository `chat_history` untuk memastikan SQL dijalankan benar.
- Job manager menolak reindex dan sync yang berjalan bersamaan.
- Analytics menghitung session terpisah dari user teridentifikasi dan menghapus data melewati retensi.

## 🌱 Seeder & Test Notes
- Seeder kini menggunakan `go:embed` untuk memaketkan data JSON dalam `internal/seed/data`. Tidak ada lagi ketergantungan pada working directory saat membaca file.
- Override lokasi data dapat dilakukan dengan environment variable `SEED_DATA_PATH`. Set nilai ini ke direktori berisi berkas JSON jika ingin menggunakan seed eksternal (misal di CI/CD atau staging).
- Test unit seeder berjalan deterministik menggunakan data embedded. Tidak diperlukan setup file tambahan ketika menjalankan `go test ./...`.

## ▶️ Menjalankan Server
```
PORT=8080 go run ./cmd/api
```

Server akan berjalan di `http://localhost:8080`.
Endpoint publik dibatasi `KB_RATE_LIMIT_PER_5MIN` / `CHAT_RATE_LIMIT_PER_5MIN` per IP dengan burst sesuai konfigurasi.

## 🗄️ Database Tooling

Backend kini menggunakan PostgreSQL (Supabase kompatibel) sebagai sumber knowledge base. Workflow dasar:

```bash
cp .env.example .env        # konfigurasi kredensial DB
make migrate                # jalankan migrasi SQL
make seed                   # isi contoh data profil/skills/services/projects
```

Endpoint `GET /healthz` akan mengembalikan status koneksi database melalui field `database`.

Migrasi harus dijalankan sebelum server start, termasuk migrasi untuk kolom
session analytics dan tabel `knowledge_base_cache_version`. Pada deployment
multi-instance, semua API harus berbagi database yang sama agar invalidasi cache
terdistribusi bekerja.

## 🛠️ Admin API (Preview)

Backend menyediakan sekumpulan endpoint `REST` di bawah `/api/admin/*` untuk mengelola knowledge base. Semua response sukses menggunakan bentuk `{ "data": ... }` (atau `{items, page, limit, total}` untuk list) dan format error tunggal `{ "error": { code, message, details } }`.

> **Catatan**
>
> * Seluruh endpoint admin kini wajib menggunakan JWT access token. Lakukan autentikasi melalui `POST /api/auth/login`, kirim header `Authorization: Bearer <token>` saat mengakses `/api/admin/**`, dan gunakan cookie refresh untuk memperbarui sesi.
> * Operasi `DELETE` pada skills/services/projects bersifat hard delete.
> * Reorder dilakukan dalam transaksi untuk menjaga konsistensi urutan.

### Profil
- `GET /api/admin/profile`
- `PUT /api/admin/profile`

`avatar_url` harus berupa URL HTTPS dengan host exact yang diizinkan oleh
`AVATAR_ALLOWED_HOSTS` atau host storage publik yang dikonfigurasi. Endpoint
storage internal tidak boleh dipakai sebagai avatar.

Contoh request:
```http
PUT /api/admin/profile
Content-Type: application/json

{
  "name": "Jane Doe",
  "title": "Product Designer",
  "bio": "Desainer dengan fokus pada SaaS dan AI products.",
  "email": "jane@example.com",
  "location": "Jakarta, Indonesia",
  "avatar_url": "https://cdn.example.com/avatar.png"
}
```

Contoh response:
```json
{
  "data": {
    "id": "11111111-1111-1111-1111-111111111111",
    "name": "Jane Doe",
    "title": "Product Designer",
    "email": "jane@example.com",
    "updated_at": "2024-10-10T09:30:00Z"
  }
}
```

### Skills
- `GET /api/admin/skills?page=1&limit=20&sort=order&dir=asc`
- `POST /api/admin/skills`
- `PUT /api/admin/skills/:id`
- `DELETE /api/admin/skills/:id`
- `PATCH /api/admin/skills/reorder`

Contoh reorder:
```http
PATCH /api/admin/skills/reorder
Content-Type: application/json

[
  {"id": "22222222-1111-1111-1111-111111111111", "order": 1},
  {"id": "22222222-3333-1111-1111-111111111111", "order": 2}
]
```

### Services
- `GET /api/admin/services`
- `POST /api/admin/services`
- `PUT /api/admin/services/:id`
- `DELETE /api/admin/services/:id`
- `PATCH /api/admin/services/reorder`
- `PATCH /api/admin/services/:id/toggle`

Contoh create:
```http
POST /api/admin/services
Content-Type: application/json

{
  "name": "Website Development",
  "description": "Pembuatan website custom dengan stack modern.",
  "price_min": 5000000,
  "price_max": 20000000,
  "currency": "IDR",
  "duration_label": "3-6 minggu",
  "is_active": true,
  "order": 1
}
```

### Projects
- `GET /api/admin/projects`
- `POST /api/admin/projects`
- `PUT /api/admin/projects/:id`
- `DELETE /api/admin/projects/:id`
- `PATCH /api/admin/projects/reorder`
- `PATCH /api/admin/projects/:id/feature`

Contoh set featured:
```http
PATCH /api/admin/projects/44444444-1111-1111-1111-111111111111/feature
Content-Type: application/json

{ "is_featured": true }
```

### Background jobs
- `GET /api/admin/jobs/:id`
- `POST /api/admin/external/sources/:id/sync` mengembalikan `202` dengan `jobId`.
- `POST /api/admin/personalization/reindex` mengembalikan `202` dengan `jobId`.

Polling status sampai `succeeded` atau `failed`. Jika sync atau reindex lain
sedang berjalan, API mengembalikan `409`; jangan menjalankan dua operasi ini
bersamaan.

### Uploads
- `POST /api/admin/uploads`

Response sukses:
```json
{
  "data": {
    "url": "https://cdn.example.com/uploads/2026/08/09/file.png",
    "key": "uploads/2026/08/09/file.png",
    "contentType": "image/png",
    "size": 12345
  }
}
```

## 🔁 Workflow Pengembangan

```
make migrate   # jalankan migrasi database
make seed      # isi data contoh
go fmt ./...
go vet ./...
go test ./...
go build ./...
```

## 🔐 Authentication Setup

1. Salin konfigurasi lingkungan dan isi secret JWT minimal 32 karakter.

   ```bash
   cp .env.example .env
   # edit .env dan set JWT_SECRET, ACCESS_TOKEN_TTL_MIN, REFRESH_TOKEN_TTL_DAY, dsb.
   ```

2. Jalankan migrasi dan seed. Akun admin pertama dibuat hanya jika `ADMIN_BOOTSTRAP_PASSWORD` diberikan.

   ```bash
   make migrate
   ADMIN_BOOTSTRAP_PASSWORD='<password-kuat-sekali-pakai>' make seed
   ```

   `ADMIN_BOOTSTRAP_PASSWORD` hanya digunakan ketika akun admin belum ada. Seeder
   tidak menyimpan password dan tidak pernah mengganti password akun yang sudah ada.

3. Login melalui endpoint berikut untuk mendapatkan access token dan cookie refresh:

   ```http
   POST /api/auth/login
   Content-Type: application/json

   { "email": "admin@example.com", "password": "<password-yang-dipakai-saat-bootstrap>" }
   ```

   Response akan berisi `accessToken` (Bearer JWT) dan informasi user, serta mengatur cookie `__Host_refresh` (HttpOnly, Secure) untuk keperluan refresh.

4. Gunakan endpoint `POST /api/auth/refresh` untuk memperoleh access token baru ketika mendekati kedaluwarsa, dan `POST /api/auth/logout` untuk mencabut sesi.

> **Catatan**
> - Semua request ke `/api/admin/**` harus menyertakan header `Authorization: Bearer <accessToken>`.
> - Login dibatasi default 5 percobaan per menit per kombinasi IP/email.
> - Password admin dikelola di luar seed melalui mekanisme perubahan password operasional.

### Analytics

Endpoint admin analytics berada di `/api/admin/analytics`. `from` inklusif dan
`to` eksklusif; nilai date-only pada `to` mencakup seluruh hari tersebut.
`unique_sessions` menghitung chat/session berbeda, sedangkan `unique_users`
hanya menghitung user ID terautentikasi. `ANALYTICS_RETENTION_DAYS` menghapus
event dan ringkasan lama secara otomatis setiap hari.

## ✅ Checklist & Catatan

- [x] CRUD Profile/Skills/Services/Projects + reorder/toggle/feature
- [x] JWT access/refresh cookie, logout revoke, dan admin role guard
- [x] Storage Supabase/S3 dengan validasi upload dan allowlist avatar
- [x] Background jobs untuk reindex/sync dengan endpoint status
- [x] Unit test handler (200/400/401/403/404) dan repository
