# ADR-003: Next.js 16 + React 19 Frontend

**Status**: Accepted
**Date**: 2026-08-12
**Decision Makers**: Noah (lead developer)

## Context
The frontend needs to provide a modern, fast user experience with good SEO capabilities and an efficient developer experience.

## Decision
The frontend uses Next.js 16 App Router with React 19 Server Components and Server Actions.

## Consequences
### Positive
- Next.js provides excellent SSR/SSG capabilities out of the box.
- Server actions reduce API boilerplate.
- Easy deployment on Vercel.
- Leverages the massive React ecosystem.
### Negative
- Complex mental model managing server vs. client components.
- Vendor coupling with Vercel for optimal deployment features.
### Risks
- Next.js App Router stability and performance nuances.

## Alternatives Considered
- Vite + React SPA.
- Remix.
- SvelteKit.
