# ADR-002: Go + Gin Backend

**Status**: Accepted
**Date**: 2026-08-12
**Decision Makers**: Noah (lead developer)

## Context
The backend API requires a robust, performant framework that is easy to deploy and maintain. It will communicate with a PostgreSQL database.

## Decision
The backend uses Go 1.24 with the Gin framework and sqlx for database operations.

## Consequences
### Positive
- Excellent performance.
- Static typing improves reliability.
- Single binary deployment simplifies operations.
- High-quality standard library.
- Gin provides a rich middleware ecosystem.
### Negative
- Smaller ecosystem for web-specific libraries compared to Node.js.
### Risks
- Learning curve or verbosity in Go compared to dynamic languages.

## Alternatives Considered
- Node.js with Express.
- Python with FastAPI.
- Rust with Axum.
