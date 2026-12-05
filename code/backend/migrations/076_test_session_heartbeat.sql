-- The robot was refusing in the chat long after the student had left the test: the rule looked for any test session
-- opened in the last six hours that was never submitted, so an abandoned placement test closed the robot for the rest
-- of the day. A session now carries a heartbeat: every answer moves last_seen_at, and the robot only stands aside
-- while that heartbeat is fresh. Leaving the test stops the heartbeat, so the robot comes back on its own.
alter table app.test_sessions add column if not exists last_seen_at timestamptz not null default now();

-- the two calls the test makes as the student answers and when the page is left
create or replace function api.test_touch(p_session uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode='42501'; end if;
  update app.test_sessions set last_seen_at = now()
    where id = p_session and user_id = auth.uid() and done_at is null;
end $$;
revoke execute on function api.test_touch(uuid) from public, anon;
grant execute on function api.test_touch(uuid) to authenticated;

create or replace function api.test_leave(p_session uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode='42501'; end if;
  -- leaving is not submitting: the session stays open with its questions, but it stops counting as "in the test".
  update app.test_sessions set last_seen_at = now() - interval '1 hour'
    where id = p_session and user_id = auth.uid() and done_at is null;
end $$;
revoke execute on function api.test_leave(uuid) from public, anon;
grant execute on function api.test_leave(uuid) to authenticated;

create or replace function app.bot_help_blocked() returns text
language sql stable security definer set search_path='' as $$
  select case
    -- a test the student is answering right now: the heartbeat moved in the last 20 minutes
    when exists (
      select 1 from app.test_sessions s
      where s.user_id = auth.uid() and s.done_at is null
        and s.last_seen_at > now() - interval '20 minutes'
    ) then 'exam'
    when exists (
      select 1 from app.team_challenges c
      join app.team_members m on m.team_id = c.team_a or m.team_id = c.team_b
      where m.user_id = auth.uid() and c.status = 'running'
        and (c.ends_at is null or c.ends_at > now())
    ) then 'challenge'
    else null
  end
$$;

create or replace function api.bot_help_blocked() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('blocked', b is not null, 'reason', b) from (select app.bot_help_blocked() as b) x
$$;
revoke execute on function api.bot_help_blocked() from public, anon;
grant execute on function api.bot_help_blocked() to authenticated;

-- the stale sessions that are already open: their heartbeat is set to their creation time, so they stop counting.
update app.test_sessions set last_seen_at = created_at where done_at is null;
