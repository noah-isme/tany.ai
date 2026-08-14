ALTER TABLE chat_history DROP CONSTRAINT IF EXISTS fk_chat_history_session;
DROP TABLE IF EXISTS chat_sessions;
