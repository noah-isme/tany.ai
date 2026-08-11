# ADR-005: pgvector Embeddings

**Status**: Accepted
**Date**: 2026-08-12
**Decision Makers**: Noah (lead developer)

## Context
The application requires semantic search capabilities over its knowledge base. We need a vector store to store and query embeddings.

## Decision
We use the PostgreSQL pgvector extension with an IVFFLAT index for semantic search. Embeddings are generated using OpenAI's `text-embedding-3-large` model (1536 dimensions).

## Consequences
### Positive
- Keeps all data in PostgreSQL, avoiding the need for additional infrastructure or external services.
- Simplifies backups and transactions across relational and vector data.
### Negative
- Potential scaling limits compared to dedicated vector databases for very large corpora.
### Risks
- Index tuning required as the dataset grows.

## Alternatives Considered
- Pinecone.
- Weaviate.
- Qdrant.
- Chroma.
