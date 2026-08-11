# ADR-004: JWT + BFF Cookie Auth

**Status**: Accepted
**Date**: 2026-08-12
**Decision Makers**: Noah (lead developer)

## Context
We need a secure authentication mechanism for the application. The frontend needs to securely store credentials without exposing them to client-side JavaScript.

## Decision
We use JWT access/refresh tokens stored in HttpOnly cookies. The frontend utilizes a Backend-For-Frontend (BFF) pattern, where Next.js API routes proxy authentication requests.

## Consequences
### Positive
- Stateless JWT architecture is easier to scale for the backend.
- BFF pattern hides tokens from client-side JavaScript, mitigating XSS risks.
### Negative
- JWT rotation and invalidation adds complexity.
- Requires syncing the `JWT_SECRET` between the frontend and backend.
### Risks
- Stolen tokens cannot be easily revoked until expiration unless a blocklist is maintained.

## Alternatives Considered
- Session-based authentication with Redis.
- External OAuth providers (Auth0, Clerk).
- NextAuth.js.
