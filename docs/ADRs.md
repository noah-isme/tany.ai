# Architecture Decision Records (ADR)

This document captures the key architectural decisions made during the development of tany.ai, along with their context, rationale, and consequences.

---

## ADR-001: Go + Gin for Backend

- **Status:** Accepted
- **Date:** 2024-11 (v1.0.0)

### Context

The project requires a performant, strongly typed backend capable of serving a REST API and handling background jobs (embedding reindex, external content sync) efficiently.

### Decision

Use Go 1.24 with the Gin web framework, sqlx for database access, and the standard library for concurrency.

### Consequences

- **Positive:** Strong type safety catches bugs at compile time. Goroutines provide excellent concurrency for background jobs. Low memory footprint and fast startup. Single binary deployment.
- **Negative:** Smaller ecosystem than Node.js for web-specific middleware. More boilerplate for JSON handling compared to dynamic languages.

### Alternatives Considered

- **Node.js + Express/NestJS:** Larger ecosystem, but worse concurrency model for background jobs and higher memory usage.
- **Python + FastAPI:** Good AI ecosystem, but slower runtime performance and GIL limitations.

---

## ADR-002: Next.js App Router for Frontend

- **Status:** Accepted
- **Date:** 2024-11 (v1.0.0)

### Context

The frontend needs Server-Side Rendering (SSR) for the public-facing homepage (SEO, knowledge base preloading) while providing a rich client-side experience for the admin panel.

### Decision

Use Next.js 16 with App Router, React 19, and Tailwind CSS v4. Leverage Server Components for public pages and Server Actions for admin form handling.

### Consequences

- **Positive:** Server Components deliver fast initial loads with SEO benefits. Server Actions simplify form handling with built-in revalidation. App Router provides clean routing with layouts.
- **Negative:** Authentication flow complexity increases with the need for BFF proxy routes. Mental model split between server and client components requires discipline.

### Alternatives Considered

- **React SPA with Vite:** Poor SEO for public portfolio pages.
- **Remix:** Different data loading paradigm; Next.js has broader community adoption.

---

## ADR-003: PostgreSQL as Single Database

- **Status:** Accepted
- **Date:** 2024-11 (v1.0.0), extended in v1.3.0

### Context

The application requires relational data (users, CRUD entities), vector similarity search (AI personalization), and flexible semi-structured storage (analytics metadata, external item metadata).

### Decision

Use PostgreSQL as the sole database with `pgvector` for vector operations and `pgcrypto` for UUID generation. Store all data — relational, vector, and JSONB — in one database.

### Consequences

- **Positive:** Single database simplifies operations, backups, and transactions. `pgvector` avoids the cost and complexity of a separate vector database (Pinecone, Milvus). JSONB provides schema flexibility where needed.
- **Negative:** Vertical scaling only. Vector search performance may degrade at very large embedding counts without careful index tuning (IVFFlat `lists` parameter).

### Alternatives Considered

- **PostgreSQL + Pinecone:** Separate vector DB adds operational overhead and network latency for similarity queries.
- **MongoDB:** Lacks mature vector search and strong relational integrity.

---

## ADR-004: JWT with BFF Pattern for Authentication

- **Status:** Accepted
- **Date:** 2024-11 (v1.0.0)

### Context

The admin panel behaves like a Single Page Application and needs secure authentication. Storing JWT tokens in browser `localStorage` is vulnerable to XSS.

### Decision

- Short-lived JWT access tokens (15 minutes) stored in HttpOnly cookies.
- Long-lived refresh tokens (7 days) stored as SHA-256 hashes in the database, delivered via `__Host`-prefixed Secure HttpOnly cookies.
- Next.js BFF (Backend-For-Frontend) proxy routes handle token refresh and login flows, keeping tokens out of client JavaScript.

### Consequences

- **Positive:** Access tokens are never exposed to client-side JavaScript, eliminating XSS token theft. Refresh token rotation prevents replay attacks. `__Host` cookie prefix ensures secure origin binding.
- **Negative:** Adds three BFF proxy routes (`/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout`) to Next.js. Token refresh logic in middleware adds complexity.

---

## ADR-005: In-Memory Knowledge Base Cache with Distributed Invalidation

- **Status:** Accepted
- **Date:** 2024-11 (v1.0.0), extended in v1.3.0

### Context

Knowledge Base aggregation queries multiple tables (profile, skills, services, projects, external items) and is called on every chat request and public page load. Caching is essential, but the cache must refresh immediately after admin edits.

### Decision

- In-memory cache with configurable TTL (default 60 seconds) and single-flight lock to prevent thundering herd.
- Distributed invalidation via a `knowledge_base_cache_version` table in PostgreSQL. Each instance polls this version; CRUD operations bump the version, forcing other instances to evict their cache.
- ETag and `X-Cache` headers for HTTP-level caching.

### Consequences

- **Positive:** Sub-millisecond cache reads. No external infrastructure (Redis). Eventual consistency across instances within one poll interval.
- **Negative:** Slight staleness window on non-writing instances. Requires running the `knowledge_base_cache_version` migration before multi-instance deployment.

### Alternatives Considered

- **Redis:** Adds infrastructure dependency and cost. Overkill for current traffic levels.
- **CDN caching only:** Insufficient for dynamic, admin-editable content.

---

## ADR-006: Supabase/S3 Dual Storage Driver

- **Status:** Accepted
- **Date:** 2024-11 (v1.0.0)

### Context

The application needs object storage for avatar images, project screenshots, and media uploads. Different deployment environments may prefer different storage backends.

### Decision

Define an `ObjectStorage` interface with two implementations: Supabase Storage and AWS S3 (compatible with any S3 API). Selection is via the `STORAGE_DRIVER` environment variable.

### Consequences

- **Positive:** Deployment flexibility — Supabase for hobby/staging, S3/R2/MinIO for production. Clean interface abstraction.
- **Negative:** Two implementations to maintain and test. Upload handler must be storage-agnostic.

---

## ADR-007: Monorepo Structure

- **Status:** Accepted
- **Date:** 2024-11 (v1.0.0)

### Context

The frontend and backend share types (via TypeScript types mirroring Go structs), API contracts, and are always deployed together.

### Decision

Single Git repository with `backend/` and `frontend/` directories, orchestrated by a root `Makefile`. Shared CI pipeline in GitHub Actions.

### Consequences

- **Positive:** Atomic PRs across both stacks. Single CI pipeline ensures compatibility. Simpler development setup with `make dev`.
- **Negative:** No independent deployment versioning. CI runs both stacks even for single-stack changes (mitigated by GitHub Actions job dependencies).

### Alternatives Considered

- **Separate repositories:** Harder to keep API contracts in sync. Requires cross-repo PR coordination.

---

## ADR-008: Grounded Prompt with Deterministic Fallback

- **Status:** Accepted
- **Date:** 2024-11 (v1.0.0)

### Context

The AI chat must provide accurate information about the owner's services, pricing, and skills. Hallucination about business details would be harmful.

### Decision

- Build the entire system prompt from database content (knowledge base aggregator output).
- Bound input questions to 2,000 runes and prompt context to 6,000 runes.
- Provide a deterministic fallback (`SummarizeForHuman`) that generates a structured text response from the knowledge base when the AI provider is unavailable.

### Consequences

- **Positive:** Zero hallucination about services, pricing, or skills — all data comes from the database. Graceful degradation when AI APIs are down.
- **Negative:** Limits the AI's conversational freedom. Prompt construction logic grows with each new data type.

---

## ADR-009: External Content Sync via Sitemap + HTML Scraping

- **Status:** Accepted
- **Date:** 2024-12 (v1.1.0)

### Context

The owner's external portfolio (noahis.me) has projects, articles, and services that should be incorporated into the knowledge base automatically.

### Decision

- Crawl XML sitemaps to discover pages.
- Parse JSON-LD structured data and HTML content via `goquery`.
- Store normalized items with SHA-256 content hash for deduplication.
- Respect `robots.txt`, ETag, and `Last-Modified` headers.
- Enforce SSRF protections (HTTPS-only, public IP validation, domain allowlist).

### Consequences

- **Positive:** Works with any website that has a standard sitemap. Hash-based deduplication prevents duplicate entries. Scheduled via GitHub Actions cron.
- **Negative:** Fragile when target sites change HTML structure. Requires domain allowlist maintenance.

### Alternatives Considered

- **API-based integrations:** Too restrictive; requires custom integration per platform.
- **RSS feeds:** Limited metadata compared to HTML/JSON-LD parsing.

---

## ADR-010: OpenAI Embeddings for Personalization

- **Status:** Accepted
- **Date:** 2025-03 (v1.3.0)

### Context

The AI chat should match the owner's writing style and tone, providing a personalized experience that goes beyond factual responses.

### Decision

- Use OpenAI `text-embedding-3-large` (1536 dimensions) to generate embeddings for profile, services, projects, and external content.
- Store embeddings in PostgreSQL via `pgvector` with IVFFlat index for cosine similarity search.
- Augment the chat prompt with personalization instructions derived from vector search results, weighted by a configurable `PERSONALIZATION_WEIGHT` (0.0–1.0).

### Consequences

- **Positive:** High-quality semantic embeddings capture nuanced writing style. Configurable weight allows tuning persona intensity. Atomic reindex prevents data loss on failure.
- **Negative:** Requires OpenAI API key with per-token costs during reindexing. Fixed 1536 dimensions means schema migration if switching to a different model.

### Alternatives Considered

- **Local models (BGE, MiniLM):** Cheaper and private, but lower semantic quality and requires GPU/compute resources.
- **Google Gemini Embeddings:** Would reduce vendor dependency but was not available at the time of implementation.

---

## ADR-011: Rate Limiting at Application Level

- **Status:** Accepted
- **Date:** 2024-11 (v1.0.0)

### Context

Login, chat, knowledge base, and upload endpoints need protection against abuse and brute-force attacks.

### Decision

Implement token bucket rate limiting per client IP using Go's `golang.org/x/time/rate` package. Apply different limits to different endpoint groups (login: 5/min, chat: 30/5min, upload: 10/min).

### Consequences

- **Positive:** Simple, zero-dependency implementation. Effective per-IP protection. Configurable via environment variables.
- **Negative:** Does not trust `X-Forwarded-For` by default — Gin trusted proxies are disabled to prevent header spoofing. Production deployments behind a reverse proxy need explicit trusted proxy CIDR configuration. In-memory state means rate limits reset on server restart.

### Alternatives Considered

- **Redis-based rate limiting:** Persistent across restarts and instances, but adds infrastructure dependency.
- **API Gateway rate limiting:** Offloads to infrastructure layer but adds deployment complexity.

---

## ADR-012: Background Jobs with Single-Instance Constraint

- **Status:** Accepted
- **Date:** 2025-01 (v1.2.0)

### Context

Embedding reindex and external content sync are long-running operations (seconds to minutes). They must not block API responses or run concurrently (mutual exclusion).

### Decision

- Async job manager using Go's concurrency primitives (goroutines, mutex).
- API returns `202 Accepted` with a `jobId`; clients poll `GET /api/admin/jobs/:id` for status.
- Only one reindex or sync job can run at a time per instance.

### Consequences

- **Positive:** Non-blocking API. Simple implementation without external job queue. Mutual exclusion prevents data corruption.
- **Negative:** No distributed job coordination — multi-instance deployments must route admin operations to a single instance or add a distributed coordinator. Jobs are lost on server crash (no persistence or retry queue).

### Alternatives Considered

- **RabbitMQ/Redis-based job queue (Asynq):** Persistent and distributable, but significant infrastructure overhead for infrequent operations.
- **Database-based job queue:** Simpler than external queue but adds polling complexity.
