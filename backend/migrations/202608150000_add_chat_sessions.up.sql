CREATE TABLE IF NOT EXISTS chat_sessions (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title      TEXT NOT NULL DEFAULT '',
    ip_hash    TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_chat_sessions_ip_hash ON chat_sessions (ip_hash, updated_at DESC);

-- Add foreign key from chat_history to chat_sessions.
-- Use a partial approach: don't enforce FK for existing rows.
ALTER TABLE chat_history
    ADD CONSTRAINT fk_chat_history_session
    FOREIGN KEY (chat_id) REFERENCES chat_sessions(id)
    ON DELETE CASCADE
    NOT VALID;
