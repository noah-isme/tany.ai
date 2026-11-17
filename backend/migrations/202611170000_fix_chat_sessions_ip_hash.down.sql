-- Intentionally irreversible: no-op.
--
-- The up migration blanks ip_hash values that were derived from visitor IPs.
-- The original values are gone, and restoring them would re-expose personal
-- data anyway. Blank values are valid for every code revision (the column
-- defaults to ''), so leaving them in place after rolling back this migration
-- is safe.
SELECT 1;
