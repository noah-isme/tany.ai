# tany.ai AI Coding Assistant Configuration (AGENTS.md)

Welcome, AI Coding Assistant! This document provides crucial context and guidelines for working on the tany.ai project. Please read this carefully before making modifications.

## 1. Project Overview

**tany.ai** is a monorepo containing a Go backend and a Next.js frontend.

**Repository Structure:**
- `backend/` — Go 1.24 API server and background workers
- `frontend/` — Next.js 16 frontend application
- `docs/` — Architecture, guides, and ADRs (Architecture Decision Records)
- `graphify-out/` — Knowledge graph data

## 2. Tech Stack

- **Backend:** Go 1.24, Gin framework, sqlx
- **Database:** PostgreSQL with `pgvector`
- **Frontend:** Next.js 16, React 19, Tailwind CSS v4, framer-motion
- **Language:** TypeScript (for frontend)

## 3. Development Commands

Use the following `make` targets to run the project locally:

- `make dev` — start both backend and frontend
- `make api` — start backend only
- `make web` — start frontend only
- `make migrate` — database setup (migrations)
- `make seed` — database setup (seed data)
- `make backend-test` — run backend tests
- `make frontend-test` — run frontend tests
- `make backend-build` — build the backend
- `make frontend-build` — build the frontend
- `make frontend-lint` — lint frontend
- `make external-sync` — sync external content

## 4. Backend Patterns

- **Architecture:** Handler → Repository pattern with dependency injection.
- **Dependency Injection:** All handlers receive dependencies via their constructor (e.g., `NewXxxHandler`).
- **Cache Invalidation:** Knowledge base cache invalidation is handled via the `invalidateKnowledge` callback.
- **Background Jobs:** Handled via `jobs.Manager` with mutual exclusion guarantees.
- **Configuration:** Loaded exclusively from environment variables (`internal/config/env.go`).
- **Responses:** Standardized error and data responses via `httpapi.RespondError()` and `httpapi.RespondData()`.
- **Middleware Stack:** RequestID → RequestLogger → RecoverWithLog → SecurityHeaders → CORS.
- **Security:** Admin routes are guarded by `Authn` + `AuthzAdmin` middleware.

## 5. Frontend Patterns

- **App Router:** Utilizes Server Components (for data fetching) and Server Actions (for mutations).
- **Authentication:** BFF auth pattern — tokens are stored in HttpOnly cookies and never exposed to JS.
- **API Clients:**
  - Standard client in `lib/api-client.ts` with automatic token refresh.
  - Server-side API client in `lib/api-client-server.ts`.
  - Admin API functions in `lib/admin-api.ts`.
- **Validation:** Forms and payloads are validated using Zod schemas in `lib/validators.ts`.
- **Notifications:** Toast notifications are triggered via the `ToastProvider` context.
- **Interactivity:** Drag-and-drop functionality implemented with `@dnd-kit`.

## 6. Testing

- **Backend:** `go test ./...` (Includes unit tests + integration tests running with a Postgres service container in CI).
- **Frontend:** `npm test` (vitest for unit tests), `npm run test:e2e` (Playwright for E2E tests).
- **Mock Backend:** A mock backend for testing is available at `frontend/tests/e2e/mock-backend.mjs`.

## 7. Key Files

- `backend/internal/server/server.go` — all route registration and DI
- `backend/internal/config/env.go` — all configuration
- `frontend/middleware.ts` — auth enforcement and security headers
- `frontend/app/page.tsx` — public landing page
- `frontend/app/admin/layout.tsx` — admin shell

## 8. graphify Integration

- The project maintains a knowledge graph at `graphify-out/`.
- For questions regarding the codebase, utilize the commands: `graphify query`, `graphify path`, `graphify explain`.
- **Crucial:** After modifying code, run `graphify update .` to keep the graph in sync.
- If `graphify-out/wiki/index.md` exists, use it for navigating the codebase structure.
