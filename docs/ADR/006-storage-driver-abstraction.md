# ADR-006: Storage Driver Abstraction

**Status**: Accepted
**Date**: 2026-08-12
**Decision Makers**: Noah (lead developer)

## Context
The application needs to store files, such as images or documents. We may need to switch storage providers in the future or use different ones for development vs. production.

## Decision
The backend implements a `storage.Storage` interface providing a storage abstraction layer, with concrete implementations for Supabase and S3. The provider is configurable via a `STORAGE_DRIVER` environment variable.

## Consequences
### Positive
- Operational flexibility to swap providers without rewriting business logic.
- Easier to mock storage for testing.
### Negative
- Added code complexity to maintain the abstraction layer.
- May miss out on provider-specific advanced features by using a common denominator interface.
### Risks
- Ensuring all implementations behave identically for edge cases.

## Alternatives Considered
- Direct integration with Supabase only.
- Local filesystem storage only.
- Cloudflare R2 direct integration.
