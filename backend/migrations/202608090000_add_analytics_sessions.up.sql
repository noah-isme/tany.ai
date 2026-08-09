ALTER TABLE analytics_summary
    ADD COLUMN IF NOT EXISTS unique_sessions INT NOT NULL DEFAULT 0;

-- Before this column existed, unique_users was actually a distinct chat/session
-- count. Preserve that historical volume as sessions and do not present it as
-- identified users.
UPDATE analytics_summary
SET unique_sessions = unique_users,
    unique_users = 0
WHERE unique_sessions = 0
  AND unique_users <> 0;
