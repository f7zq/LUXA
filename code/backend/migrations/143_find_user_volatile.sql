-- 143: api.admin_find_user counts its own use through app.rate_limit, which writes; a STABLE function that writes fails inside PostgREST's read-only transaction.
-- 073 redefined it as stable after 066 had made it volatile. t059 caught it.
alter function api.admin_find_user(text) volatile;
