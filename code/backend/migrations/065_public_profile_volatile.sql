-- 065: the public profile and its style both write on every call (app.public_rate deletes the old hits and inserts one),
-- so they cannot be STABLE. PostgREST runs a stable function in a read-only transaction, so the real API answered
-- "cannot execute DELETE in a read-only transaction" (25006) and the profile page showed its not-found card to
-- everyone, including the owner. Found on the preview with a plain member account; same cause as 055.
-- Only the volatility changes; both bodies stay exactly as 014, 028 and 043 left them.
alter function api.public_profile(text) volatile;
alter function api.profile_style(text) volatile;
