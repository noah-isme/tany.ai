# ADR-008: External Content Ingestion

**Status**: Accepted
**Date**: 2026-08-12
**Decision Makers**: Noah (lead developer)

## Context
We need to ingest and synchronize external content (from noahis.me) into our system reliably and securely.

## Decision
External content is synced via a dedicated CLI tool (`cmd/external-sync`) orchestrated by a scheduled GitHub Actions cron job. It uses a pull-based model with idempotent upserts utilizing content hashing, ETag, and Last-Modified headers. A domain allowlist is enforced to prevent SSRF.

## Consequences
### Positive
- Reliable and safe automated sync process.
- Idempotent operations prevent duplicate entries and unnecessary updates.
- Pull-based model avoids exposing webhooks to the public internet.
### Negative
- Data may be slightly stale since syncs occur on a schedule (e.g., daily).
### Risks
- Upstream changes to external content formats could break the ingestion process.

## Alternatives Considered
- Push-based model via webhooks.
- RSS feed polling.
- Manual import processes.
