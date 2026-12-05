-- 040_rls_gaps.sql — phase 12 review finding: seven app tables were created without row level security.
-- Nothing could reach them (no grant for anon or authenticated, and every reader goes through a security definer
-- api function), but the house rule is that every app table is closed by default, so that a future grant or a new
-- policy cannot open a table that was never protected. Turning the switch on with no policy is exactly that default.
-- Idempotent.

alter table app.mod_actions enable row level security;
alter table app.user_standing enable row level security;
alter table app.ban_approvals enable row level security;
alter table app.cert_secret enable row level security;
alter table app.cert_verify_hits enable row level security;
alter table app.public_hits enable row level security;
alter table app.reports enable row level security;
