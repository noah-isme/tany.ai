-- Blank every chat_sessions.ip_hash value. The application no longer stores
-- any IP-derived value for sessions (see models.ChatSession.IPHash).
--
-- Two kinds of values exist on databases that ran the earlier code:
--  * /api/v1/chat and /api/v1/chat/stream computed
--      hex.EncodeToString(sha256.New().Sum([]byte(ip)))
--    Hash.Sum(b) appends the digest of the (empty) input to b; it does not
--    hash b. Those rows hold hex(raw IP) || hex(sha256('')), so the visitor IP
--    can be read straight back out of the column.
--  * POST /api/v1/chats stored a real SHA-256 of the IP. An unsalted hash of an
--    IPv4 address is brute-forceable, so it is still personal data.
--
-- Neither value can identify an owner: behind the edge proxy every visitor
-- shares one client IP (server.go: SetTrustedProxies(nil)). Code that lists
-- sessions by IP hash (removed here; present in older revisions) would show
-- every visitor everyone's chats. Blank values never match any hash, so even
-- old code that listed sessions this way would list nothing.
--
-- Resuming a chat uses the session ID kept in the browser, so nothing
-- user-facing is lost. The statement is idempotent.
--
-- DEPLOY ORDER: run this only after every API instance runs code that leaves
-- ip_hash empty. An old instance still serving would keep writing IP-derived
-- values after this version is recorded. If that happened, re-run this
-- statement by hand; it is safe to repeat.

UPDATE chat_sessions
SET ip_hash = ''
WHERE ip_hash <> '';
