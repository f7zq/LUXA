-- 053: two things the later migrations left open.
--
-- 044 replaced api.admin_payment_confirm with a two-argument version and never revoked the default execute grant on
-- the new signature, so anon could reach it (the body still refuses anyone who is not the owner, but a function anon
-- can call at all is a hole in the surface, not a defence). 051 created app.account_closures without row security, so
-- the one table that records who closed an account was the only app table without it.
--
-- t031 sweeps both rules over every migration, which is how they were found.

alter table app.account_closures enable row level security;

revoke execute on function api.admin_payment_confirm(uuid, text) from public, anon;
grant execute on function api.admin_payment_confirm(uuid, text) to authenticated;
