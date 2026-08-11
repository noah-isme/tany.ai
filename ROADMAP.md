# tany.ai Project Roadmap

This document outlines the strategic direction, upcoming milestones, and immediate tasks for the **tany.ai** platform. It serves as a living document to track progress from the current state towards future major releases.

## Current State (v1.3.0)
The platform is currently functional with a robust set of features:
- **Full Admin CRUD:** Complete management of profiles, skills, services, and projects.
- **AI Chat Experience:** Conversational AI grounded by knowledge base prompts.
- **Content Synchronization:** External content sync capabilities (e.g., noahis.me).
- **AI Personalization:** Context-aware capabilities powered by `pgvector` embeddings.
- **Analytics Dashboard:** Insights and usage tracking.
- **Core Infrastructure:** JWT authentication, rate limiting, and robust storage uploads.
- **CI/CD & Testing:** Automated pipelines via GitHub Actions and end-to-end testing with Playwright.

## Known Gaps & Technical Debt
Based on recent codebase analysis, the following areas require attention to improve maintainability and scalability:
1. **No Docker/Container Support:** Addressed in the v1.4 worktree with backend/frontend images and a pgvector Compose stack; production rollout still requires environment-specific secrets.
2. **Single-Instance Job Constraint:** Background jobs (e.g., reindexing, syncing) utilize an in-memory mutex without distributed coordination.
3. **No API Versioning Strategy:** All routes fall under `/api/v1` or `/api/admin` without a clear migration or deprecation plan.
4. **Limited AI Provider Flexibility:** Embeddings are tightly coupled to OpenAI, and chat only supports Gemini or Leapcell.
5. **No Internationalization (i18n):** User interface elements and prompts are currently hardcoded in Indonesian (Bahasa).
6. **No WebSocket/SSE for Chat:** The chat interface relies on synchronous request/response cycles rather than streaming.
7. **No Multi-Tenant Support:** The system is constrained to a single admin user and a single knowledge base.
8. **Knowledge Graph Debt:** Approximately 250 isolated nodes exist in the knowledge graph, indicating undocumented or loosely connected components.
9. **Missing Database Backup Automation:** Addressed in the v1.4 worktree with a pg_dump script and cron/systemd scheduling examples.
10. **Lack of API Documentation:** Addressed in the v1.4 worktree with `docs/openapi.yaml` covering the registered HTTP routes.

---

## Roadmap Milestones

### v1.4.0 - Developer Experience & Operations
*Focus: Stabilizing deployments and improving developer ergonomics.*
- [x] Dockerize the application (create `Dockerfile` for backend and `docker-compose.yml` for local development).
- [x] Generate and publish OpenAPI/Swagger documentation for all API endpoints.
- [x] Implement structured, consistent error codes across all endpoints.
- [x] Add automated database backup scripts and scheduling.
- [x] Improve health checks (distinguish between readiness and liveness, add dependency health checks).

### v1.5.0 - Chat Experience Enhancement
*Focus: Creating a more fluid and continuous user conversation experience.*
- [ ] Implement streaming chat responses via Server-Sent Events (SSE) or WebSockets.
- [ ] Add chat conversation persistence and build a history UI.
- [ ] Support multiple concurrent chat sessions.
- [ ] Improve prompt engineering and context window management.

### v1.6.0 - AI Provider Flexibility
*Focus: Reducing vendor lock-in and supporting local execution.*
- [ ] Introduce pluggable embedding providers (Google, Cohere, local models).
- [ ] Support additional LLM providers (Anthropic, OpenAI, Ollama for local execution).
- [ ] Build a model selection UI in the admin settings dashboard.
- [ ] Implement cost tracking per AI provider API call.

### v1.7.0 - Internationalization (i18n)
*Focus: Broadening the platform's reach to global users.*
- [ ] Integrate an i18n framework for all UI strings.
- [ ] Support multi-language prompt templates.
- [ ] Implement locale-aware date, time, and number formatting.

### v2.0.0 - Multi-Tenant & Scale
*Focus: Transitioning to a scalable SaaS architecture.*
- [ ] Redesign architecture for multi-tenancy (support multiple portfolios per instance).
- [ ] Implement distributed job coordination (via Redis or database-backed locks).
- [ ] Ensure full support for horizontal scaling across multiple nodes.
- [ ] Upgrade API rate limiting to utilize Redis for distributed tracking.
- [ ] Integrate a CDN for static asset delivery.

### Ongoing / Cross-Cutting Concerns
- Increase overall test coverage (target: 80%+).
- Integrate performance monitoring and APM tools.
- Conduct accessibility audits (aiming for WCAG 2.1 AA compliance).
- Perform regular security audits and penetration testing.
- Maintain and continuously update project documentation.

---

## Immediate TODOs
*Small, actionable tasks that can be picked up anytime and do not require a major release.*
- [ ] Clean up and document the 250 isolated knowledge graph nodes.
- [ ] Add missing unit tests for critical edge cases.
- [x] Standardize the error response format across the entire application.
- [x] Add request correlation IDs for end-to-end tracing in logs.
- [x] Consolidate and document all required environment variables in a single reference file (`.env.example` or `README.md`).
- [x] Add pre-commit hooks for automated code linting and formatting.
