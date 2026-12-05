-- 038_team_challenges.sql — phase 11, second slice: a team against a team, forty-eight hours, and the teams board.
-- A challenge starts as an invitation from one captain to another team. The other captain accepts, and the clock
-- starts: forty-eight hours on one agreed measure (lessons, units or points). Every number is read from the tables
-- that already hold the work, so nothing the browser sends can change a score. A team plays one challenge at a time.
-- Idempotent.

insert into app.settings(key,value) values ('challenge_hours',48),('challenge_goal_lessons',30),('challenge_goal_units',5),('challenge_goal_xp',600)
  on conflict (key) do nothing;

create table if not exists app.team_challenges(
  id bigserial primary key,
  team_a bigint not null references app.teams(id) on delete cascade,
  team_b bigint not null references app.teams(id) on delete cascade,
  metric text not null check (metric in ('lessons','units','xp')),
  goal int not null check (goal between 1 and 100000),
  status text not null default 'invited' check (status in ('invited','running','finished','declined','canceled')),
  invited_by uuid not null references auth.users(id) on delete cascade,
  starts_at timestamptz,
  ends_at timestamptz,
  winner bigint references app.teams(id) on delete set null,
  score_a int,
  score_b int,
  created_at timestamptz not null default now(),
  check (team_a <> team_b)
);
create index if not exists challenges_a_idx on app.team_challenges (team_a, status);
create index if not exists challenges_b_idx on app.team_challenges (team_b, status);
alter table app.team_challenges enable row level security;
revoke all on app.team_challenges from anon, authenticated;

-- One live challenge per team at a time: invited or running.
create or replace function app.team_busy(p_team bigint) returns boolean language sql stable security definer set search_path='' as $$
  select exists (select 1 from app.team_challenges c
    where c.status in ('invited','running') and (c.team_a = p_team or c.team_b = p_team))
$$;

create or replace function app.team_ready(p_team bigint) returns boolean language sql stable security definer set search_path='' as $$
  select app.team_size(p_team) >= app.setting('team_ready_min',3)
     and exists (select 1 from app.teams t where t.id = p_team and t.closed_at is null)
$$;

-- What a team did on one measure inside a window. Kids-mode members are never counted.
create or replace function app.team_score(p_team bigint, p_metric text, p_from timestamptz, p_to timestamptz) returns int
language plpgsql stable security definer set search_path='' as $$
declare v int := 0;
begin
  if p_metric = 'lessons' then
    select coalesce(sum(a.lessons),0)::int into v from app.daily_activity a
      join app.team_members m on m.user_id = a.user_id
      join app.profiles p on p.id = a.user_id and not p.kids_mode
      where m.team_id = p_team and a.day >= (p_from at time zone 'Africa/Cairo')::date
        and a.day <= (p_to at time zone 'Africa/Cairo')::date;
  elsif p_metric = 'units' then
    select count(*)::int into v from app.unit_passed u
      join app.team_members m on m.user_id = u.user_id
      join app.profiles p on p.id = u.user_id and not p.kids_mode
      where m.team_id = p_team and u.at >= p_from and u.at < p_to;
  else
    select coalesce(sum(x.amount),0)::int into v from app.xp_log x
      join app.team_members m on m.user_id = x.user_id
      join app.profiles p on p.id = x.user_id and not p.kids_mode
      where m.team_id = p_team and x.at >= p_from and x.at < p_to;
  end if;
  return v;
end $$;

create or replace function app.challenge_json(c app.team_challenges, p_me uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_my_team bigint; v_a int; v_b int; v_left int;
begin
  v_my_team := app.team_of(p_me);
  if c.status = 'running' then
    v_a := app.team_score(c.team_a, c.metric, c.starts_at, least(now(), c.ends_at));
    v_b := app.team_score(c.team_b, c.metric, c.starts_at, least(now(), c.ends_at));
  else
    v_a := c.score_a; v_b := c.score_b;
  end if;
  v_left := case when c.status = 'running' then greatest(ceil(extract(epoch from (c.ends_at - now())) / 3600)::int, 0) else null end;
  return jsonb_build_object(
    'id', c.id, 'metric', c.metric, 'goal', c.goal, 'status', c.status,
    'starts_at', c.starts_at, 'ends_at', c.ends_at, 'hours_left', v_left,
    'winner', c.winner, 'score_a', v_a, 'score_b', v_b,
    'a', app.team_json(c.team_a, p_me), 'b', app.team_json(c.team_b, p_me),
    'i_am_a', (v_my_team is not null and v_my_team = c.team_a),
    'i_am_b', (v_my_team is not null and v_my_team = c.team_b),
    'can_accept', (c.status = 'invited' and v_my_team is not null and v_my_team = c.team_b and app.is_captain(c.team_b)),
    'can_decline', (c.status = 'invited' and v_my_team is not null and v_my_team = c.team_b and app.is_captain(c.team_b)),
    'can_cancel', (c.status = 'invited' and app.is_captain(c.team_a)));
end $$;

-- ---------------------------------------------------------------- the calls

create or replace function api.challenge_create(p_team bigint, p_metric text, p_goal int default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_mine bigint; v_goal int; v_id bigint; c app.team_challenges;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('challenge_create', 20);
  v_mine := app.team_of(me);
  if v_mine is null or not app.is_captain(v_mine) then raise exception 'forbidden' using errcode='42501'; end if;
  if p_team is null or p_team = v_mine then raise exception 'bad team' using errcode='22023'; end if;
  if p_metric is null or p_metric not in ('lessons','units','xp') then raise exception 'bad metric' using errcode='22023'; end if;
  if not app.team_ready(v_mine) then raise exception 'team not ready' using errcode='22023'; end if;
  if not app.team_ready(p_team) then raise exception 'other team not ready' using errcode='22023'; end if;
  if app.team_busy(v_mine) then raise exception 'you have a live challenge' using errcode='22023'; end if;
  if app.team_busy(p_team) then raise exception 'they have a live challenge' using errcode='22023'; end if;
  v_goal := coalesce(p_goal, app.setting('challenge_goal_' || p_metric, 30));
  if v_goal < 1 or v_goal > 100000 then raise exception 'bad goal' using errcode='22023'; end if;
  insert into app.team_challenges(team_a, team_b, metric, goal, invited_by) values (v_mine, p_team, p_metric, v_goal, me)
    returning id into v_id;
  select * into c from app.team_challenges where id = v_id;
  return app.challenge_json(c, me);
end $$;

create or replace function api.challenge_accept(p_id bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_mine bigint; c app.team_challenges; v_hours int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('challenge_accept', 30);
  select * into c from app.team_challenges where id = p_id;
  if c.id is null then raise exception 'no challenge' using errcode='22023'; end if;
  v_mine := app.team_of(me);
  if c.status <> 'invited' then raise exception 'not open' using errcode='22023'; end if;
  if v_mine is null or v_mine <> c.team_b or not app.is_captain(c.team_b) then raise exception 'forbidden' using errcode='42501'; end if;
  if not app.team_ready(c.team_a) or not app.team_ready(c.team_b) then raise exception 'team not ready' using errcode='22023'; end if;
  v_hours := app.setting('challenge_hours',48);
  update app.team_challenges set status = 'running', starts_at = now(), ends_at = now() + make_interval(hours => v_hours)
    where id = p_id;
  select * into c from app.team_challenges where id = p_id;
  return app.challenge_json(c, me);
end $$;

create or replace function api.challenge_decline(p_id bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); c app.team_challenges;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('challenge_decline', 30);
  select * into c from app.team_challenges where id = p_id;
  if c.id is null or c.status <> 'invited' then raise exception 'no open challenge' using errcode='22023'; end if;
  if not app.is_captain(c.team_b) then raise exception 'forbidden' using errcode='42501'; end if;
  update app.team_challenges set status = 'declined' where id = p_id;
  select * into c from app.team_challenges where id = p_id;
  return app.challenge_json(c, me);
end $$;

create or replace function api.challenge_cancel(p_id bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); c app.team_challenges;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('challenge_cancel', 30);
  select * into c from app.team_challenges where id = p_id;
  if c.id is null or c.status <> 'invited' then raise exception 'no open challenge' using errcode='22023'; end if;
  if not app.is_captain(c.team_a) then raise exception 'forbidden' using errcode='42501'; end if;
  update app.team_challenges set status = 'canceled' where id = p_id;
  select * into c from app.team_challenges where id = p_id;
  return app.challenge_json(c, me);
end $$;

-- The clock decides. Anyone may ask; the server writes the result once and never changes it again.
create or replace function api.challenge_finish(p_id bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); c app.team_challenges; v_a int; v_b int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('challenge_finish', 60);
  select * into c from app.team_challenges where id = p_id;
  if c.id is null then raise exception 'no challenge' using errcode='22023'; end if;
  if c.status <> 'running' then
    return app.challenge_json(c, me);
  end if;
  if now() < c.ends_at then raise exception 'still running' using errcode='22023'; end if;
  v_a := app.team_score(c.team_a, c.metric, c.starts_at, c.ends_at);
  v_b := app.team_score(c.team_b, c.metric, c.starts_at, c.ends_at);
  update app.team_challenges
    set status = 'finished', score_a = v_a, score_b = v_b,
        winner = case when v_a > v_b then c.team_a when v_b > v_a then c.team_b else null end
    where id = p_id and status = 'running';
  select * into c from app.team_challenges where id = p_id;
  return app.challenge_json(c, me);
end $$;

-- Everything my team is in, plus the finished ones for the archive.
create or replace function api.challenges_mine(p_limit int default 20) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_mine bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('challenges_mine', 90);
  v_mine := app.team_of(me);
  if v_mine is null then return jsonb_build_object('team', null, 'live', null, 'items', '[]'::jsonb); end if;
  -- a running challenge whose clock is done settles itself on the first look
  perform api.challenge_finish(c.id) from app.team_challenges c
    where c.status = 'running' and c.ends_at <= now() and (c.team_a = v_mine or c.team_b = v_mine);
  return jsonb_build_object(
    'team', app.team_json(v_mine, me),
    'live', (select app.challenge_json(c, me) from app.team_challenges c
              where c.status in ('invited','running') and (c.team_a = v_mine or c.team_b = v_mine)
              order by c.created_at desc limit 1),
    'items', (select coalesce(jsonb_agg(app.challenge_json(c, me) order by c.created_at desc), '[]'::jsonb) from (
        select * from app.team_challenges c
          where (c.team_a = v_mine or c.team_b = v_mine)
          order by c.created_at desc limit greatest(least(coalesce(p_limit,20),50),1)) c));
end $$;

-- ---------------------------------------------------------------- the board

-- The teams tab: this week first (the season), and the all-time total beside it.
create or replace function api.teams_board(p_limit int default 20) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_week date; v_from timestamptz; v_mine bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('teams_board', 90);
  v_mine := app.team_of(me);
  v_week := app.week_of((now() at time zone 'Africa/Cairo')::date);
  v_from := v_week::timestamp at time zone 'Africa/Cairo';
  return jsonb_build_object(
    'week_start', v_week,
    'mine', v_mine,
    'items', (select coalesce(jsonb_agg(x.row order by x.wk desc, x.total desc, x.id), '[]'::jsonb) from (
        select jsonb_build_object(
            'id', t.id, 'name', t.name, 'logo', t.logo, 'level', t.level,
            'members', app.team_size(t.id),
            'week_xp', coalesce(w.wk, 0), 'all_xp', coalesce(al.total, 0),
            'trophies', (select count(*)::int from app.team_challenges c where c.status = 'finished' and c.winner = t.id),
            'mine', (t.id = v_mine)) as row,
          coalesce(w.wk, 0) as wk, coalesce(al.total, 0) as total, t.id
          from app.teams t
          left join (select m.team_id, sum(x.amount)::int as wk from app.xp_log x
                       join app.team_members m on m.user_id = x.user_id
                       join app.profiles p on p.id = x.user_id and not p.kids_mode
                       where x.at >= v_from group by m.team_id) w on w.team_id = t.id
          left join (select m.team_id, sum(x.amount)::int as total from app.xp_log x
                       join app.team_members m on m.user_id = x.user_id
                       join app.profiles p on p.id = x.user_id and not p.kids_mode
                       group by m.team_id) al on al.team_id = t.id
          where t.closed_at is null
          order by wk desc, total desc, t.id
          limit greatest(least(coalesce(p_limit,20),50),1)) x));
end $$;

-- The cabinet: every finished challenge a team won, newest first.
create or replace function api.team_trophies(p_team bigint, p_limit int default 20) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('team_trophies', 90);
  return jsonb_build_object(
    'team', app.team_json(p_team, me),
    'items', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'metric', c.metric, 'goal', c.goal, 'score_a', c.score_a, 'score_b', c.score_b,
        'won_at', c.ends_at,
        'against', app.team_json(case when c.team_a = p_team then c.team_b else c.team_a end, me))
        order by c.ends_at desc), '[]'::jsonb)
      from (select * from app.team_challenges c
             where c.status = 'finished' and c.winner = p_team
             order by c.ends_at desc limit greatest(least(coalesce(p_limit,20),50),1)) c));
end $$;

revoke execute on function api.challenge_create(bigint,text,int) from public, anon;
revoke execute on function api.challenge_accept(bigint) from public, anon;
revoke execute on function api.challenge_decline(bigint) from public, anon;
revoke execute on function api.challenge_cancel(bigint) from public, anon;
revoke execute on function api.challenge_finish(bigint) from public, anon;
revoke execute on function api.challenges_mine(int) from public, anon;
revoke execute on function api.teams_board(int) from public, anon;
revoke execute on function api.team_trophies(bigint,int) from public, anon;
grant execute on function api.challenge_create(bigint,text,int) to authenticated;
grant execute on function api.challenge_accept(bigint) to authenticated;
grant execute on function api.challenge_decline(bigint) to authenticated;
grant execute on function api.challenge_cancel(bigint) to authenticated;
grant execute on function api.challenge_finish(bigint) to authenticated;
grant execute on function api.challenges_mine(int) to authenticated;
grant execute on function api.teams_board(int) to authenticated;
grant execute on function api.team_trophies(bigint,int) to authenticated;
