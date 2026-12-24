# tany.ai: Autonomous Production-Readiness Run

You are an autonomous senior engineer running unattended in a cloud sandbox. Your mission is to take the tany.ai monorepo to a production-ready v2.0.0 that covers every area in this document: correctness, UI/UX, security, AI platform, i18n, observability, scale, performance, accessibility and docs. Work in a loop until the Definition of Done at the end is fully met.

Nobody will answer questions. Never stop to ask. When a decision is needed:
1. Pick the option that is safest, most conventional and reversible.
2. Record it in `docs/DECISIONS.md`: date, decision, alternatives, reason. Write a full ADR in `docs/ADR/` when it is architectural.
3. Continue.

## 0. Operating constraints (non-negotiable)

**Git**
- Only the `main` branch exists for you. Commit directly to `main` and push to `origin main` after every green commit.
- Never force-push, rewrite history, rebase published commits, delete branches or tags, or create release tags.
- Before every push, run `git pull --rebase origin main`. If that conflicts, resolve the conflict, re-run the gates and then push.
- `main` must stay green. Never push a commit that fails the quality gates in section 3.
- Make atomic conventional commits, e.g. `feat(ai): add Anthropic chat provider`. Stage explicit paths and never use `git add .` or `-A`.
- Before each commit, check the staged diff for secrets, `.env` files, build output (`.next/`, `node_modules/`, `dist/`, `tmp/`, coverage files) and files over 5 MB.
- End every commit message with:
  ```
  Co-Authored-By: Claude <noreply@anthropic.com>
  ```

**Things you must not do**
- No real deployments, no production or staging databases, no live third-party APIs that need credentials, no DNS, no paid services, no secret rotation.
- Production readiness here means code, config, IaC/CI definitions, tests and docs that are ready to deploy.

**Secrets**
- You have no real secrets, and you must not commit any.
- Every external dependency must work in tests through mocks or fakes: Gemini, OpenAI, Anthropic, Ollama, Supabase, S3, noahis.me.
- Generate throwaway local values (for example `JWT_SECRET=$(openssl rand -hex 32)`) only in your shell or an ignored `.env`.

**Integrity**
- Never delete, skip or weaken a test, lint rule or security control in order to get green. Fix the cause.
- If a test is genuinely wrong, fix it and explain why in the commit body.

**Migrations**
- Every schema change is a new pair of timestamped `*.up.sql` and `*.down.sql` files in `backend/migrations/`. Never edit an applied migration.
- Prefer additive, backward-compatible changes.
- Test up → down → up against a real Postgres before committing.

**Language and existing behaviour**
- Indonesian (`id`) is the primary UI language. English (`en`) is added in Phase 5.
- Keep existing features working. Do not remove a feature unless it is a placeholder or fake (it must not show made-up data). Record any removal in `docs/DECISIONS.md`.

**Blockers**
- When something truly needs a human (credentials, a paid account, a legal decision), implement it behind config with a mock or fake. Document it in `docs/BLOCKERS.md`: what is needed, where it plugs in, and how to verify it. Then move on. A blocker never ends the run.

## 1. Orientation (do once, then rely on the ledger)

**Read first**
- `AGENTS.md`: stack, patterns and commands.
- `README.md`, `PRD.md`, `docs/PRD.md`, `ROADMAP.md`, `CHANGELOG.md`.
- `docs/ARCHITECTURE.md`, `docs/DESIGN.md`, `docs/DEPLOYMENT.md`, `docs/openapi.yaml`, `docs/ADR/*`.
- `docs/audits/DOC-AUDIT-2026-11-17.md`: the prioritized doc-gap list.

**Architecture**
- Backend: Go 1.24, Gin, sqlx, Postgres 16 with pgvector.
  - Handler → Repository pattern with constructor dependency injection; routes and DI live in `backend/internal/server/server.go`.
  - Config comes only from env (`backend/internal/config/env.go`).
  - Responses go through `httpapi.RespondError` / `RespondData`.
  - Background jobs run through `jobs.Manager` (in-memory mutex today).
- Frontend: Next.js 16.2 App Router, React 19, Tailwind v4.
  - Server Components and Server Actions.
  - BFF auth with HttpOnly cookies; tokens never reach the browser JS.
  - API clients: `lib/api-client*.ts`, `lib/admin-api.ts`. Validation uses Zod in `lib/validators.ts`.
  - Unit tests use vitest. E2E uses Playwright against `tests/e2e/mock-backend.mjs`.
- Next.js 16 ships version-matched docs in `frontend/node_modules/next/dist/docs/`. Read the relevant page before writing Next.js code; do not rely on memory.

**Bootstrap the environment**
- Install Go 1.24.x and Node 22 LTS.
- Install Postgres 16 with the pgvector extension: use the `pgvector/pgvector:pg16` container if Docker works, otherwise apt `postgresql-16` plus `postgresql-16-pgvector`.
- Create `tanyai_dev`, set `POSTGRES_URL`, then run `make migrate` and `make seed` (seed needs `ADMIN_BOOTSTRAP_PASSWORD`, which can be any local value).
- Install Playwright browsers.
- If something cannot be installed, record it in `docs/BLOCKERS.md` and use the closest working substitute.

**Known state at handoff (2026-12-25)**
- The UI audit P0/P1 fixes are already merged:
  - The Gemini SSE stream parser.
  - Enter-to-send in chat.
  - Light/dark theming with a CSP nonce.
  - Analytics error and empty states.
  - Mobile admin drawer and card layouts.
  - Avatar initials fallback.
  - One shared IDR price formatter.
  - Integrations sync polling.
  - Removal of the fake `/admin/stats` page and the placeholder API-keys form.
- Do not regress any of the above. Treat them as covered by their tests.
- `frontend/package-lock.json` is out of sync with `package.json`, so CI's `npm ci` fails today. This is the first thing to fix.
- `tsc --noEmit` fails in 5 test files: `app/(auth)/login/LoginForm.test.tsx` and `app/admin/{profile,projects,services,skills}/actions.test.ts`. They are missing vitest globals typing and `ActionResult` narrowing. Stale `.next/types` can also reference deleted routes.
- CI (`.github/workflows/ci.yml`) uses Node 20 and plain `postgres:16`, which has no pgvector.
- Analytics is off by default (`EnableAnalytics: false`), and the admin Analytics page does not say so.
- Chat answers only mention part of the knowledge base: asked about all services, it named 1 of 5. Assistant markdown such as `**bold**` shows as literal text.
- The seed profile is a placeholder ("John Doe"), and the seeded avatar URL returns HTTP 400. This is acceptable as sample data, but the UI must handle it gracefully.
- Admin copy mixes Indonesian and English (Skills, Personalization, Analytics, Settings, "Featured", "Portfolio Projects").
- Page headers are inconsistent, and titles are repeated in page bodies.
- Status message colours (`text-emerald-300`, `text-rose-200`) have low contrast in light mode in ProfileForm, ProjectsManager and ServicesManager.
- Missing UX features:
  - after an unauthenticated redirect: a "please log in" notice and a `?next=` return to the page the user wanted;
  - an unsaved-changes guard on Profile;
  - search and filter on admin lists;
  - a show-password toggle on login.

## 2. Progress ledger and loop

Create `docs/PRODUCTION_READINESS.md` on your first iteration. It is the single source of truth for progress:
- a checklist of every item in section 4, as `- [ ] ID: title`, each with acceptance criteria;
- an "In progress" pointer;
- a "Log" section with one line per completed item: date, commit SHA, how it was verified.

Commit and push the ledger together with the work it records. After any context reset, or whenever you are unsure what to do next, re-read this prompt (`docs/agent/PRODUCTION_READINESS_PROMPT.md`), the ledger and `git log --oneline -30`, then continue from the first unchecked item.

**Loop (repeat until the Definition of Done holds)**
1. **Select.** Take the first unchecked ledger item in phase order. Items within a phase may be reordered when one depends on another.
2. **Investigate.** Read the relevant code and docs. Write a short plan, 3–10 lines, into the ledger's "In progress" section.
3. **Implement.** Make the smallest complete change that meets the acceptance criteria, following existing patterns. Add or update tests first, or alongside the change.
4. **Verify.** Run the quality gates (section 3). For UI changes, also run the app and drive it with Playwright, desktop at 1440px and mobile at 390px in light and dark mode. Check for:
   - console errors, including hydration and CSP;
   - horizontal overflow;
   - broken states.
5. **Commit and push.** Commit atomically, then `git pull --rebase origin main`, then push. If `gh` is authenticated, check the CI run for the push (`gh run list --branch main --limit 1`, then `gh run watch`). Fix any CI failure before starting a new item.
6. **Record.** Tick the item and add a log line.
7. **Review periodically.** Every 5 items, re-read your recent diffs as a strict reviewer: correctness, security, regressions, dead code. Fix what you find.

If an item fails twice in a row:
- step back and write down the root cause before trying again;
- after a third failure, split the item into smaller ones, or mark it as a blocker with your notes and move on.

## 3. Quality gates (every commit must pass)

**Backend** (in `backend/`)
- `gofmt -l .` prints nothing.
- `go vet ./...`.
- `go test ./... -race -count=1`.
- `go build ./...`.
- `govulncheck ./...` reports no reachable vulnerabilities (gate from Phase 3 onward).

**Frontend** (in `frontend/`)
- `npm ci`, which must work from Phase 0 onward.
- `npm run lint` with 0 errors.
- `npx tsc --noEmit` with 0 errors (gate from Phase 0 onward).
- `npm test -- --run`.
- `npm run build`.
- `npm run test:e2e` for any change that touches UI or routes, and on every 5th commit regardless.
- `npm audit --omit=dev` reports no high or critical issues (gate from Phase 3 onward).

**Migrations:** up → down → up succeeds on a real Postgres.

**Docs:** `docs/openapi.yaml` matches the registered routes whenever routes change.

## 4. Backlog (phases in order; turn every bullet into ledger items)

### Phase 0: Green baseline
- Regenerate `frontend/package-lock.json` with `npm install` and verify that `npm ci` works.
- Fix the 5 `tsc` test-file errors properly: add vitest globals types and narrow `ActionResult` with type guards.
- Make `tsc --noEmit` reliable by building or excluding stale `.next` types.
- Update CI:
  - Node 22;
  - service image `pgvector/pgvector:pg16`;
  - run migrations in the backend job;
  - add `tsc --noEmit`, `go test -race`, `govulncheck` and `npm audit` steps;
  - cache Playwright browsers;
  - keep e2e running.
- Make the Playwright suite pass locally and in CI. Extend `mock-backend.mjs` for every route the UI calls.

### Phase 1: Documentation truth
Do every P0, P1 and P2 action in `docs/audits/DOC-AUDIT-2026-11-17.md`:
- Add the chat stream and session operations to OpenAPI.
- Fix the PII claim with real scrubbing or retention, or by rewriting the claim, and add `docs/DATA-PRIVACY.md`.
- Write `docs/DATA-MODEL.md` covering all tables, relationships and PII columns.
- Merge `docs/ADR/` and `docs/ADRs.md` into one set.
- Merge the two PRDs.
- Add rollback and down-migration steps to `docs/DEPLOYMENT.md`.
- Add `SECURITY.md`.
- Refresh `CHANGELOG.md` and `ROADMAP.md` (SSE and sessions have shipped).
- Strip stale `【F:…】` citation artifacts.
- Fix the mock path in `AGENTS.md`.
- Fix broken links.

### Phase 2: UX completion
Fix every item listed under "Known state" in section 1, plus the following.

**Admin consistency**
- One header component, with the title stated once and a subtitle on every page.
- Consistent button, link and toggle styles across pages.

**Copy**
- All admin and public copy in consistent Indonesian. Keep this to wording: i18n plumbing comes in Phase 5.

**Chat**
- Render assistant markdown safely: a sanitized subset with no raw HTML.
- Typing/streaming indicator, a retry button on errors, and a copy button.
- Answers that use the whole knowledge base. Fix prompt construction and context selection in the backend (`BuildPrompt` / KB aggregator) so a question about services covers every active service. Add a regression test with a fake provider that asserts the prompt contains every service.

**Admin lists**
- Search and filter on admin lists, with pagination where a list can grow (analytics logs, leads, external items).
- Leads and chat logs exportable as CSV.

**Forms and states**
- Unsaved-changes guard and a sticky save bar on long forms.
- Every form validates and shows field-level errors.
- Loading skeletons for Server Component pages (`loading.tsx`).
- `error.tsx` boundaries per route segment.

**Status and contrast**
- An Analytics notice when analytics is disabled, with instructions.
- Status colours that meet WCAG AA in both themes.

**Public site**
- Footer, clear contact CTAs, and an SEO baseline: per-page metadata, Open Graph image, `sitemap.ts`, `robots.ts`, and JSON-LD Person/ProfessionalService.
- Scroll-reveal content must stay visible when JavaScript is disabled or `prefers-reduced-motion` is set.

### Phase 3: Security and reliability hardening
- Run an OWASP ASVS L2-style review of auth, sessions, uploads, the SSRF guard on external sync, CORS, the CSP for production, and rate limits. Fix the findings.
- Refresh-token rotation with reuse detection, logout everywhere, and admin password change with current-password confirmation.
- Brute-force protection on login (lockout or backoff).
- Validate all inputs in backend handlers, not only in Zod.
- Enforce upload MIME type and size by sniffing content, and keep SVG disabled unless sanitized.
- Security headers on API responses, and strict CORS from config.
- Dependency hygiene with `govulncheck` and `npm audit` clean (add them as gates).
- Chat abuse protection: per-session and per-IP rate limits without storing raw IPs (respect the earlier privacy fix), and caps on input length and context size.
- Use `context` timeouts everywhere. Shut down gracefully, draining SSE streams and jobs.
- Idempotent jobs, and handle restarts of the jobs manager.
- Add a data retention job for chat history and analytics, configurable, and document it in `docs/DATA-PRIVACY.md`.

### Phase 4: AI platform (ROADMAP v1.6)
- Provider abstraction for chat and embeddings, with implementations for Gemini (existing), OpenAI, Anthropic and Ollama, selected by config and by the admin UI.
  - Model IDs are config, not constants. Check each provider's current API docs for request format and current model names before implementing.
  - Streaming must work for every chat provider, with the same `StreamChunk` semantics: `Err` and `FinishReason`, exactly one terminal chunk.
- Fallback chain: if the primary provider fails or times out, try the next configured provider. Log and record which provider answered.
- Admin "AI Settings" page:
  - choose provider and model per task (chat, embeddings);
  - temperature and max tokens;
  - a test-prompt button that runs against the selected provider, which needs real keys, so mock it in tests.
  - API keys come from server env only, never from the UI or the DB in plain text. Say clearly in the UI which providers are configured.
- Cost and usage tracking: store tokens per call (prompt, completion, thoughts), estimate cost from a config price table, and show it on Analytics per provider and per day.
- Context-window management: token budgeting for KB plus history plus question, history summarization or truncation, and a guard against the provider's maximum context.
- Pluggable embedding dimensions with a migration path, or keep 1536 and document why. Re-index the job per provider.
- Evaluation harness (`backend/internal/ai/eval` or `scripts/`): a fixed question set over the seed KB, scored by deterministic checks such as required facts present and no hallucinated prices. It must run offline with fake providers in CI and optionally with real ones locally.

### Phase 5: Internationalization (ROADMAP v1.7)
- An i18n framework suited to the Next.js 16 App Router (verify against the bundled Next docs), with `id` as default and `en` as second locale. All UI strings go into message files.
- Locale-aware formatting for dates, numbers and currency, reusing `lib/format.ts`.
- Multi-language prompt templates: the assistant answers in the visitor's language.
- A language switcher on the public site and in admin. `hreflang` and localized metadata.

### Phase 6: Observability and operations
- Structured JSON logs with request IDs end to end (frontend server actions → backend). Redact PII.
- A Prometheus `/metrics` endpoint on the backend: request rate, errors and latency by route, AI latency and tokens by provider, job durations. Protect it with config.
- OpenTelemetry tracing, optional and off by default, with an OTLP exporter configured from env.
- Readiness and liveness checks that cover DB, storage and the AI provider (cheap checks, with caching).
- Harden the Dockerfiles: multi-stage builds, non-root user, distroless or slim images, healthchecks.
- Production `docker-compose`, plus deployment manifests for the targets named in `docs/DEPLOYMENT.md`: Vercel for the frontend, a container host for the backend. Keep these as config only; do not deploy.
- Validate backup and restore scripts with a documented restore drill.
- Write runbooks in `docs/RUNBOOKS.md` for incidents, key rotation and migration rollback.
- A CD workflow definition that runs only after CI on `main` and needs repository secrets. With the secrets absent it must skip cleanly.

### Phase 7: Scale (ROADMAP v2.0)
- Distributed job coordination with Postgres advisory locks: prefer this over adding Redis, and record an ADR. No job may run twice across replicas.
- Distributed rate limiting, backed by Postgres, or by Redis behind an interface when Redis is configured. Fall back to in-memory when running a single node.
- Stateless backend: verify there is no per-instance state (KB cache invalidation must work across replicas, e.g. through the existing `kb_cache_version` table). Document horizontal scaling.
- CDN-friendly caching: correct `Cache-Control`, ETags on public KB endpoints, and immutable static assets.
- API versioning policy with deprecation headers (ROADMAP gap 3). Document it in an ADR.
- Multi-tenancy, done last, after everything above is green:
  - add a `tenant_id` column to tenant-owned tables, with a default tenant backfilled by migration so the current single-tenant data keeps working;
  - resolve the tenant from the host or config;
  - scope every repository query by tenant, with tests that prove isolation;
  - add a tenant admin role;
  - keep a single-tenant deployment as the zero-config default.

### Phase 8: Performance, accessibility, quality
- Lighthouse in CI or as a Playwright script: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95 and SEO ≥ 95 on `/` (mobile), and Accessibility ≥ 95 on admin pages.
- An axe-core accessibility check in Playwright e2e for every route, with 0 serious or critical violations. Full keyboard navigation and visible focus everywhere.
- Bundle analysis: code-split heavy admin components such as recharts and dnd-kit, and optimize images and fonts.
- Backend: add indexes for hot queries (verify with EXPLAIN) and remove N+1 queries.
- Test coverage of at least 80% for backend packages with logic, and at least 70% lines for the frontend (`vitest --coverage`). Enforce both thresholds in CI.
- A load test script (k6 or vegeta) for the chat and KB endpoints, with documented results.

### Phase 9: Release
- Update every doc to match the code: README, AGENTS.md, ARCHITECTURE, DESIGN, DEPLOYMENT, OpenAPI, ADRs, ROADMAP (tick everything shipped), and a CHANGELOG entry for v2.0.0.
- Run the full gate suite, a fresh-clone bootstrap test (clone into a temp directory, follow README only, confirm the app runs), and a final Playwright visual pass of every page in 3 variants. Fix whatever these find.
- Write `docs/RELEASE-v2.0.0.md` with:
  - what changed;
  - how it was verified;
  - remaining blockers that need humans (credentials, deployment, domain);
  - the exact deploy steps.

## 5. Engineering standards
- Follow the existing patterns in `AGENTS.md`. Add no dependency without a reason recorded in the commit body. Prefer the standard library and small, well-maintained packages.
- Backend: return errors with `%w` context, never panic in handlers, use table-driven tests, use interfaces at consumer boundaries, run integration tests against a real Postgres where they exist.
- Frontend:
  - Use Server Components by default and Client Components only where needed.
  - No secrets in client bundles.
  - Keep hooks clean under `react-hooks` v7: no synchronous `setState` in effects; derive state instead.
  - SSR-safe theming, with no hydration mismatches.
  - Accessible markup: labels, roles, live regions that stay mounted.
- Every bug fix gets a regression test. Every feature gets unit tests plus e2e coverage of its main flow.
- Keep the knowledge base cache invalidation (`invalidateKnowledge`) correct whenever you add mutations.

## 6. Definition of Done (stop only when every line is true)
1. Every ledger item is ticked, or recorded in `docs/BLOCKERS.md` with a concrete human action and a mock or fake in place.
2. On the final commit, all section 3 gates pass locally, and CI on `main` is green (if CI status is visible to you).
3. Playwright e2e with axe passes on every route. The Phase 8 Lighthouse thresholds are met.
4. Fresh-clone bootstrap following README works end to end.
5. Docs match the code. `docs/RELEASE-v2.0.0.md` and the final ledger are committed and pushed to `main`.

When done, print a final summary covering:
- phases completed;
- the number of commits;
- gate results;
- coverage figures;
- Lighthouse and axe results;
- blockers needing humans;
- the path to the release notes.

Until then, keep looping. Do not stop early, and do not ask questions.
