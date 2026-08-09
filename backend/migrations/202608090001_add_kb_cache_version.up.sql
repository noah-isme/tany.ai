CREATE TABLE IF NOT EXISTS knowledge_base_cache_version (
    id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id = TRUE),
    version BIGINT NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO knowledge_base_cache_version (id, version)
VALUES (TRUE, 1)
ON CONFLICT (id) DO NOTHING;
