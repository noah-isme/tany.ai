# Panduan Deployment tany.ai

Panduan ini merangkum konfigurasi environment, proses build, dan pipeline deployment untuk staging & production v1.0.0.

## 1. Konfigurasi Environment
Siapkan variabel berikut sebelum build:

| Kategori | Variabel | Keterangan |
| --- | --- | --- |
| Aplikasi | `APP_ENV` | `staging` atau `production` untuk menandai lingkungan.【F:backend/internal/config/env.go†L37-L72】 |
| Database | `POSTGRES_URL` | URL koneksi Postgres (wajib).【F:backend/internal/config/env.go†L65-L72】 |
| Database (opsional) | `DB_MAX_OPEN_CONNS`, `DB_MAX_IDLE_CONNS`, `DB_CONN_MAX_LIFETIME` | Tuning koneksi sesuai kebutuhan produksi.【F:backend/internal/config/env.go†L92-L123】 |
| Autentikasi | `JWT_SECRET` | Panjang minimal 32 karakter (wajib).【F:backend/internal/config/env.go†L73-L85】 |
| Token TTL | `ACCESS_TOKEN_TTL_MIN`, `REFRESH_TOKEN_TTL_DAY`, `REFRESH_COOKIE_NAME` | Menyesuaikan masa berlaku token & nama cookie refresh.【F:backend/internal/config/env.go†L107-L165】 |
| Rate Limit | `LOGIN_RATE_LIMIT_PER_MIN`, `LOGIN_RATE_LIMIT_BURST`, `KB_RATE_LIMIT_PER_5MIN`, `CHAT_RATE_LIMIT_PER_5MIN`, `UPLOAD_RATE_LIMIT_PER_MIN`, `UPLOAD_RATE_LIMIT_BURST` | Sesuaikan kapasitas trafik untuk login, knowledge base, chat, dan upload.【F:backend/internal/config/env.go†L125-L214】 |
| Knowledge Base | `KB_CACHE_TTL_SECONDS` | TTL cache knowledge base (detik).【F:backend/internal/config/env.go†L189-L206】 |
| Analytics | `ENABLE_ANALYTICS`, `ANALYTICS_RETENTION_DAYS` | Mengaktifkan analytics dan menghapus event/ringkasan yang melewati retensi harian.【F:backend/internal/config/env.go†L239-L266】【F:backend/internal/analytics/service.go†L90-L147】 |
| Storage | `STORAGE_DRIVER` (`supabase`/`s3`), `SUPABASE_URL`, `SUPABASE_BUCKET`, `SUPABASE_SERVICE_ROLE`, `SUPABASE_PUBLIC_URL` | Wajib bila memakai Supabase Storage.【F:backend/internal/config/env.go†L215-L254】 |
| Storage (S3) | `S3_REGION`, `S3_BUCKET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `S3_ENDPOINT`, `S3_PUBLIC_BASE_URL`, `S3_FORCE_PATH_STYLE` | Wajib bila memakai penyimpanan kompatibel S3.【F:backend/internal/config/env.go†L254-L314】 |
| Avatar policy | `AVATAR_ALLOWED_HOSTS` | Host HTTPS exact yang boleh dipakai sebagai URL avatar; gunakan host CDN/storage publik, bukan endpoint internal.【F:backend/internal/handlers/admin/profile.go†L70-L123】【F:backend/internal/dto/avatar.go†L1-L86】 |
| Upload Policy | `UPLOAD_MAX_MB`, `UPLOAD_ALLOWED_MIME`, `ALLOW_SVG` | Atur kebijakan upload sesuai kebutuhan brand.【F:backend/internal/config/env.go†L147-L206】 |
| AI Model | `AI_MODEL` | Nama model yang dicatat di log & respons chat.【F:backend/internal/config/env.go†L206-L214】 |
| Frontend → API | `NEXT_PUBLIC_API_URL` | URL API yang digunakan Next.js (produk & staging). `API_BASE_URL` dan `NEXT_PUBLIC_API_BASE_URL` masih dibaca sebagai alias lama, tetapi `NEXT_PUBLIC_API_URL` selalu diprioritaskan. Daftar lengkap variabel frontend: `frontend/.env.example`. |
| Frontend Origin | `FRONTEND_ORIGIN` | (Opsional) domain publik frontend untuk konfigurasi reverse proxy & CSP tambahan. |

**Catatan:** simpan kredensial rahasia (JWT, Supabase, AWS) di secret manager platform Anda (GitHub Actions, Vercel, Railway, Fly.io, dsb.).

## 2. Database Migration & Seed
1. Pastikan database siap pakai.
2. Jalankan migrasi: `make migrate` (meneruskan ke `backend/cmd/migrate`). Migrasi terbaru membuat kolom sesi analytics dan tabel versi cache knowledge base; jalankan sebelum instance API baru menerima traffic.【F:backend/Makefile†L7-L9】【F:backend/migrations/202608090000_add_analytics_sessions.up.sql†L1-L20】【F:backend/migrations/202608090001_add_kb_cache_version.up.sql†L1-L15】
   **Pengecualian, urutan terbalik:** `202611170000_fix_chat_sessions_ip_hash` mengosongkan semua nilai `chat_sessions.ip_hash`, yang berisi IP pengunjung atau hash IP. Kode baru tidak lagi menyimpan nilai turunan IP apa pun. Jalankan migrasi ini **setelah** semua instance API memakai kode baru dan tidak ada instance lama yang masih melayani. Kalau tidak, instance lama akan terus menulis nilai berisi IP setelah versi migrasi tercatat. Di database baru (production saat ini belum punya fitur sesi), urutan ini tidak berpengaruh.
   - Docker Compose: service `migrate` selalu jalan sebelum backend dibuat ulang. Jadi update backend dulu dengan `docker compose up -d --no-deps --build backend`, lalu `docker compose build migrate && docker compose run --rm migrate`. Image `migrate` terpisah dari image backend; tanpa build ulang, migrasi ini terlewat diam-diam (exit 0).
   - Pengaman: menjalankan `make migrate` / `/app/migrate` lagi **tidak** mengulang migrasi ini, karena versinya sudah tercatat. Kalau ada instance lama yang sempat menulis setelah migrasi, jalankan statement `UPDATE` dari file `.up.sql` secara manual lewat `psql`. Statement-nya idempoten.
   - Hindari rollback staging ke commit sebelum perbaikan ini. Kode lama kembali menulis nilai turunan IP, dan `GET /api/v1/chats` versi lama akan menampilkan sesi buatan `POST /api/v1/chats` milik semua pengunjung. Kalau terpaksa rollback, jalankan `UPDATE chat_sessions SET ip_hash = '';` lagi setelah kembali ke kode baru.
3. Jalankan seed dasar dengan password bootstrap dari secret manager hanya pada database baru: `ADMIN_BOOTSTRAP_PASSWORD='<password-kuat-sekali-pakai>' make seed`. Seeder tidak menimpa password akun admin yang sudah ada.【F:backend/cmd/seed/main.go†L22-L115】

## 3. Build & Jalankan Backend
1. Install dependency Go: `go mod download` di folder `backend`.
2. Build binary: `go build -o bin/api ./cmd/api` (gunakan flag tambahan bila perlu).【F:backend/cmd/api/main.go†L16-L55】
3. Jalankan dengan konfigurasi production:
   ```bash
   ./bin/api --env=production
   ```
   Proses ini memuat config environment, membuka koneksi database, dan menjalankan server Gin pada port `PORT` (default 8080).【F:backend/cmd/api/main.go†L16-L55】【F:backend/internal/server/server.go†L104-L134】
4. Pastikan log JSON menampilkan `method`, `path`, `status`, `latency_ms`, `ip` untuk memudahkan monitoring.【F:backend/internal/middleware/logger.go†L1-L23】

Operasi reindex embedding dan sinkronisasi sumber eksternal tidak menunggu
selesainya pekerjaan di request HTTP. Keduanya mengembalikan `202 Accepted`
beserta `jobId`; pantau `GET /api/admin/jobs/{id}` sampai status `succeeded` atau
`failed`. Jangan menjalankan sync dan reindex bersamaan.

Probe operasional yang tersedia:

- `GET /livez` hanya memeriksa bahwa proses API hidup dan tidak bergantung pada database.
- `GET /readyz` memeriksa koneksi database dengan timeout dan mengembalikan `503` bila belum siap.
- `GET /healthz` mempertahankan respons agregat untuk kompatibilitas deployment lama.

### Opsi Docker Compose lokal

Untuk menjalankan stack terkontainer secara lokal, buat root `.env` dari
`backend/.env.example` dengan nilai yang aman untuk container. Pastikan
`POSTGRES_URL` menunjuk ke host service `postgres`, lalu isi
`POSTGRES_PASSWORD`, `JWT_SECRET`, dan kredensial storage yang digunakan.
Jalankan:

```bash
docker compose up --build
```

Compose menjalankan PostgreSQL dengan pgvector, menerapkan migrasi sebelum API,
dan menunggu health check backend/frontend sebelum menandai stack siap.

Spesifikasi endpoint tersedia di [`docs/openapi.yaml`](openapi.yaml).

### Backup database

Gunakan [`scripts/README.md`](../scripts/README.md) untuk memasang backup
`pg_dump` dengan retensi file dan jadwal cron atau systemd. Simpan
`POSTGRES_URL` hanya pada environment file yang dilindungi; jangan menaruh
kredensial database di repository.

## 4. Build & Jalankan Frontend
1. Masuk ke `frontend/`, install dependency: `npm install` atau `npm ci` di CI.
2. Build produksi: `npm run build` (Next.js).【F:frontend/package.json†L6-L18】
3. Jalankan server produksi: `npm run start` dengan variabel `PORT` sesuai kebutuhan (default 3000). Middleware akan memaksa HTTPS dan memvalidasi token admin di produksi.【F:frontend/middleware.ts†L1-L60】
4. Pastikan header keamanan (CSP, HSTS, Referrer-Policy) aktif di semua response.【F:frontend/next.config.ts†L15-L52】

Konfigurasi image host Next.js dibaca saat build. Jika memakai CDN avatar
khusus, set `AVATAR_ALLOWED_HOSTS` pada backend dan `AVATAR_ALLOWED_HOSTS` atau
`NEXT_PUBLIC_AVATAR_ALLOWED_HOSTS` pada environment build frontend. Nilainya
harus berupa host HTTPS yang sama persis; wildcard dan host internal tidak
didukung.【F:frontend/next.config.ts†L3-L34】

## 5. Integrasi CI/CD
- Workflow GitHub Actions `CI` otomatis menjalankan lint, test, build, dan Playwright e2e. Gunakan badge CI di README untuk memantau status setiap branch.【F:.github/workflows/ci.yml†L9-L88】
- Tambahkan deploy job terpisah yang terpicu setelah pipeline `CI` sukses untuk mendorong artefak ke Vercel (frontend) dan Railway/Fly.io (backend). Pastikan rahasia deployment tersimpan di repository secrets.

## 6. Monitoring & Logging
- Gunakan log JSON backend untuk menganalisis latensi & status request. Tambahkan shipping log (misal ke Grafana Loki atau ELK) sesuai infrastruktur Anda.【F:backend/internal/middleware/logger.go†L1-L23】
- Backend menerbitkan header `X-Request-ID` dan memasukkannya ke log untuk korelasi error lintas layanan; reverse proxy boleh meneruskan ID yang sudah tervalidasi.
- Backend tidak mempercayai `X-Forwarded-For` secara default. Terapkan rate limit tambahan di edge/reverse proxy dan hanya aktifkan trusted-proxy CIDR yang benar-benar dikelola jika deployment memerlukannya.
- Pantau storage upload melalui log handler uploads (menyertakan mime, size, key, latency).【F:backend/internal/handlers/admin/uploads.go†L130-L206】
- Pada deployment multi-instance, semua instance harus memakai database yang sama agar invalidasi versi cache knowledge base terlihat lintas instance. Migrasi `knowledge_base_cache_version` harus selesai sebelum rollout.

## 7. Security Checklist
| ✅ | Item | Sumber |
| --- | --- | --- |
| ✅ | Content Security Policy & header keamanan aktif | Next.js headers & middleware security pada backend.【F:frontend/next.config.ts†L15-L52】【F:backend/internal/middleware/security.go†L1-L15】 |
| ✅ | HTTPS redirect di frontend production | Middleware Next.js memaksa protokol `https`.【F:frontend/middleware.ts†L7-L34】 |
| ✅ | JWT tervalidasi & role guard admin | Middleware backend `Authn` + `AuthzAdmin` serta middleware Next.js.|【F:backend/internal/server/server.go†L58-L116】【F:frontend/middleware.ts†L16-L60】 |
| ✅ | Rate limit global untuk login/chat/knowledge/upload | Rate limiter dibangun via `auth.NewRateLimiter`.【F:backend/internal/auth/ratelimit.go†L12-L68】【F:backend/internal/server/server.go†L58-L116】 |
| ✅ | Panic recovery & logging untuk API | Middleware `RecoverWithLog` menangani panic dan mencatat stack trace.【F:backend/internal/middleware/recover.go†L1-L19】 |
| ✅ | URL avatar dibatasi ke host storage/CDN yang disetujui | Backend dan `next/image` memakai allowlist host HTTPS exact.【F:backend/internal/dto/avatar.go†L1-L86】【F:frontend/next.config.ts†L3-L34】 |
| ✅ | Rate limit tidak dapat dibypass dengan forwarded header arbitrer | Trusted proxy Gin dinonaktifkan sampai CIDR proxy dikonfigurasi eksplisit; tetap batasi traffic di edge.【F:backend/internal/server/server.go†L40-L48】 |
| ✅ | CORS membandingkan origin secara exact | `FRONTEND_ORIGIN` dinormalisasi sebagai scheme/host/port; prefix host dan origin dengan path/query tidak diterima.【F:backend/internal/middleware/cors.go†L42-L118】 |
| ✅ | Refresh token tidak diekspos ke JavaScript klien | BFF same-origin meneruskan cookie HttpOnly, merotasi sesi saat refresh, dan logout memanggil endpoint revoke backend.【F:frontend/app/api/auth/refresh/route.ts†L1-L53】【F:frontend/app/api/auth/logout/route.ts†L1-L38】 |
| ✅ | Prompt knowledge base dan credential provider tidak masuk log/response publik | Chat hanya mengembalikan jawaban, menyimpan hash/ukuran prompt, dan Gemini mengirim key melalui `x-goog-api-key` serta log metadata/token saja.【F:backend/internal/handlers/chat_handler.go†L115-L204】【F:backend/internal/ai/gemini.go†L95-L189】 |

## 8. Deploy Checklist Singkat
1. Pastikan pipeline `CI` hijau.
2. Verifikasi `.env.production` berisi seluruh variabel di atas.
3. Jalankan `go vet ./... && go test ./... && go build ./...` di backend sebelum tagging.
4. Jalankan `npm run lint && npm test && CI=1 npm run build && npm run test:e2e` di frontend.
5. Buat tag `v1.0.0` dan release notes setelah staging disetujui.
