# ADR-001: Monorepo Structure

**Status**: Accepted
**Date**: 2026-08-12
**Decision Makers**: Noah (lead developer)

## Context
The project requires managing both a backend API and a frontend web application. We need a repository structure that supports efficient development, testing, and deployment workflows for a single developer.

## Decision
The project uses a monorepo structure, containing both `backend/` (Go) and `frontend/` (Next.js) directories.

## Consequences
### Positive
- Easier coordination of changes across frontend and backend.
- Simplified deployment coordination.
- Shared CI/CD pipelines.
- Shared documentation in a single place.
- A root Makefile can orchestrate commands for both.
### Negative
- Potential for a messy git history if not managed well.
- CI caching can be slightly more complex.
### Risks
- Scaling the repository with more developers might require more sophisticated tooling later.

## Alternatives Considered
- Separate repositories for frontend and backend.
- Turborepo or Nx for advanced monorepo management.
