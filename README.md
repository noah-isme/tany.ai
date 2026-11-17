# tany.ai 🤖

[![CI Status](https://img.shields.io/github/actions/workflow/status/tanydotai/tanyai/ci.yml?branch=main&label=CI&logo=github)](https://github.com/tanydotai/tanyai/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Version](https://img.shields.io/badge/version-v1.3.0-success.svg)](#)

**tany.ai** is an AI-powered personal representative platform (v1.3.0). It creates a contextual AI chat assistant grounded in the owner's knowledge base, encompassing their profile, skills, services, projects, and external articles (e.g., from noahis.me).

---

## 🛠 Tech Stack

- **Backend**: Go 1.24, Gin, sqlx, PostgreSQL (with `pgvector`), deployed on [Leapcell](https://leapcell.io)
- **Frontend**: Next.js 16, React 19, Tailwind CSS v4, framer-motion, deployed on [Vercel](https://vercel.com)
- **AI**: Google Gemini (chat), OpenAI `text-embedding-3-large` (embeddings)
- **Storage**: Supabase Storage or AWS S3
- **CI/CD**: GitHub Actions

## ✨ Key Features

1. **Public AI Chat**: A GPT-style conversational interface grounded in your personal knowledge base. The prompt builder seamlessly assembles context from your profile, services, projects, and external articles. Supports Gemini and Leapcell AI providers.
2. **Admin CMS**: Full CRUD operations for your profile, skills, services, and projects. Features include drag-and-drop reordering, visibility toggles, featured flags, and image uploading.
3. **AI Personalization**: Leverages `pgvector` embeddings (1536-dim) for semantic memory and contextual understanding. Features configurable personalization weights and an admin panel for reindexing/resetting vectors.
4. **External Content Sync**: Automatically syncs content from external sources (e.g., noahis.me) via GitHub Actions cron jobs. Respects `robots.txt`, `ETag`, and `Last-Modified`. A domain allowlist is in place to prevent SSRF.
5. **Analytics Dashboard**: Real-time insights into chat metrics, latency tracking, and lead conversions, visualized with Recharts. Includes automated retention cleanup.
6. **Security**: Hardened with JWT access/refresh tokens, HttpOnly cookies, Backend-for-Frontend (BFF) pattern, CSP headers, rate limiting, and strict CORS enforcement.

## 📂 Monorepo Structure

```text
tany.ai/
├── backend/          # Go API server (Gin, sqlx, PostgreSQL)
│   ├── cmd/api/      # Main API entry point
│   ├── cmd/migrate/  # Database migration runner
│   ├── cmd/seed/     # Initial data seeder
│   ├── cmd/external-sync/ # External content sync CLI
│   ├── internal/     # Core business logic packages
│   └── migrations/   # SQL migration files
├── frontend/         # Next.js application
│   ├── app/          # App Router pages and API routes
│   ├── components/   # Reusable React components
│   └── lib/          # Utilities, API clients, and TypeScript types
└── docs/             # Architecture, guides, and ADRs
```

## 📋 Prerequisites

Before you begin, ensure you have the following installed:
- [Go](https://go.dev/) ≥ 1.24
- [Node.js](https://nodejs.org/) ≥ 20
- [PostgreSQL](https://www.postgresql.org/) 16+ (must include the `pgvector` extension for personalization)
- `npm`

## 🚀 Quickstart

1. **Clone and Install**
   ```bash
   git clone https://github.com/tanydotai/tanyai.git
   cd tanyai
   npm install --prefix frontend
   ```

2. **Configure Environment**
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env.local
   ```
   *Edit `backend/.env` to configure your PostgreSQL URL, `JWT_SECRET` (32+ chars), storage credentials (Supabase/S3), and `GOOGLE_GENAI_API_KEY`. In `frontend/.env.local`, set the same `JWT_SECRET` and `NEXT_PUBLIC_API_URL`.*

3. **Set up the Database**
   ```bash
   make migrate
   ADMIN_BOOTSTRAP_PASSWORD='<strong-password>' make seed
   ```

4. **Start Development Servers**
   ```bash
   make dev
   ```
   - **Frontend**: [http://localhost:3000](http://localhost:3000)
   - **Backend**: [http://localhost:8080](http://localhost:8080)

5. **Access the Admin Panel**
   Log in at [http://localhost:3000/login](http://localhost:3000/login) using the admin email and your chosen bootstrap password.

## 🧰 Available Commands

Run these commands from the root directory using the `Makefile`:

| Command | Description |
|---|---|
| `make dev` | Start both backend and frontend development servers |
| `make api` | Start backend server only |
| `make web` | Start frontend server only |
| `make migrate` | Run database migrations |
| `make seed` | Seed sample data to the database |
| `make backend-test` | Run Go backend tests |
| `make frontend-test` | Run frontend tests |
| `make frontend-lint` | Lint the frontend code |
| `make backend-build` | Build the backend binary |
| `make frontend-build` | Build the frontend application |
| `make external-sync` | Run the external content sync CLI |

For a containerized local stack, create a root `.env` from
`backend/.env.example` with container-safe values, including
`POSTGRES_PASSWORD`, a 32-character `JWT_SECRET`, and the configured storage
credentials, then run `docker compose up --build`. The compose file starts
pgvector, applies migrations, and waits for backend/frontend health checks.

## 🌐 Deployment

- **Backend**: Designed for [Leapcell](https://leapcell.io) or any Go-compatible PaaS. Set all environment variables defined in `backend/.env.example`.
- **Frontend**: Optimized for [Vercel](https://vercel.com). Ensure `NEXT_PUBLIC_API_URL` and `JWT_SECRET` are configured.
- *For detailed deployment instructions, refer to [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) and [`DEPLOYMENT_CHECKLIST.md`](DEPLOYMENT_CHECKLIST.md).*

## 🔒 Environment Variables

- **Backend Requires**: `POSTGRES_URL`, `JWT_SECRET`, `STORAGE_DRIVER` + storage credentials, `AI_PROVIDER` + API key.
- **Frontend Requires**: `NEXT_PUBLIC_API_URL`, `JWT_SECRET`.
- *`backend/.env.example` and `frontend/.env.example` are the canonical references for every variable each app reads.*

## ⚙️ CI/CD

- **Core CI (`ci.yml`)**: Triggered on push/PR to `main`/`master`/`develop`. 
  - Backend: Go `fmt`/`vet`/`test`/`build` with Postgres. 
  - Frontend: `lint`/`test`/`build` + Playwright end-to-end testing.
- **External Sync (`external-sync.yml`)**: Daily cron job (3 AM UTC) to synchronize external content sources.

## 📚 Documentation

Dive deeper into the platform's architecture and usage:

| Document | Description |
|---|---|
| [PRD.md](PRD.md) | Product requirements and vision |
| [ROADMAP.md](ROADMAP.md) | Project roadmap and TODO items |
| [AGENTS.md](AGENTS.md) | AI coding assistant configuration |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System architecture and data flow |
| [docs/ADRs.md](docs/ADRs.md) | Architecture Decision Records |
| [docs/DESIGN.md](docs/DESIGN.md) | UI/UX design document |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Deployment and environment guide |
| [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md) | Admin panel operations guide |
| [docs/AI_PERSONALIZATION_GUIDE.md](docs/AI_PERSONALIZATION_GUIDE.md) | AI personalization guide |
| [docs/ANALYTICS_GUIDE.md](docs/ANALYTICS_GUIDE.md) | Analytics and metrics guide |
| [docs/openapi.yaml](docs/openapi.yaml) | OpenAPI 3.0 API specification |
| [scripts/README.md](scripts/README.md) | Database backup and scheduling guide |
| [docs/INTEGRATIONS_NOAHISME.md](docs/INTEGRATIONS_NOAHISME.md) | External content integration |

## 📄 License

This project is licensed under the [MIT License](LICENSE).
