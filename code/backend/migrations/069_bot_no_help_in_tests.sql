-- The robot never helps during a test or a running challenge (owner's decision, 2026-12-04).
-- The rule lives on the server so it holds even if a page forgets it: a student mid-test or mid-challenge gets a
-- fixed line back from the bot, never a model turn. Read-only, so it stays STABLE and PostgREST may run it read-only.
create or replace function app.bot_help_blocked() returns text
language sql stable security definer set search_path='' as $$
  select case
    -- a test session opened and not submitted: the placement test and the unit end test both live here
    when exists (
      select 1 from app.test_sessions s
      where s.user_id = auth.uid() and s.done_at is null and s.created_at > now() - interval '6 hours'
    ) then 'exam'
    -- a challenge that is running right now and this student is on one of its two teams
    when exists (
      select 1 from app.team_challenges c
      join app.team_members m on m.team_id = c.team_a or m.team_id = c.team_b
      where m.user_id = auth.uid() and c.status = 'running'
        and (c.ends_at is null or c.ends_at > now())
    ) then 'challenge'
    else null
  end
$$;
revoke execute on function app.bot_help_blocked() from public;

create or replace function api.bot_help_blocked() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('blocked', b is not null, 'reason', b) from (select app.bot_help_blocked() as b) x
$$;
revoke execute on function api.bot_help_blocked() from public, anon;
grant execute on function api.bot_help_blocked() to authenticated;
