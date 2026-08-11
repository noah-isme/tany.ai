# ADR-007: Knowledge Base Caching

**Status**: Accepted
**Date**: 2026-08-12
**Decision Makers**: Noah (lead developer)

## Context
Knowledge base reads are frequent, but updates are infrequent. We need caching to improve performance and reduce database load, while ensuring cache consistency when content is updated.

## Decision
The knowledge base uses an in-memory cache with distributed version checking via a `knowledge_base_cache_version` table in PostgreSQL. We also utilize ETag-based HTTP caching for clients.

## Consequences
### Positive
- In-process cache is much simpler to deploy and manage for a single-instance setup.
- Very fast read performance.
- The distributed version table ensures cache invalidation works reliably when admin content changes.
### Negative
- Cache is lost on application restart (cold start penalty).
- Difficult to scale beyond a single instance without introducing distributed caching (like Redis).
### Risks
- Memory exhaustion if the cache size grows unbounded.

## Alternatives Considered
- Redis for distributed caching.
- Relying solely on CDN caching.
