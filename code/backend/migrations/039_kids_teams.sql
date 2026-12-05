-- 039_kids_teams.sql — phase 11: what a kids-mode member may do with teams.
-- The owner's rule (relayed 22:17): a kids-mode member forms and joins teams with other kids only. A kids team never
-- appears in the public team list, its code opens it for kids only, its members never appear in a public list or a
-- public board, and it only ever challenges another kids team. Everything else about a team works the same.
-- Idempotent.

alter table app.teams add column if not exists kids boolean not null default false;
create index if not exists teams_kids_idx on app.teams (kids, closed_at);

create or replace function app.is_kid(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select kids_mode from app.profiles where id = p_user), false)
$$;

-- A team as the reader sees it. A kids team is invisible to anyone outside it, and its roster shows its own members.
create or replace function app.team_json(p_team bigint, p_me uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t app.teams; v_members int; v_ready int; v_cap int; v_captain boolean; v_mine boolean;
begin
  select * into t from app.teams where id = p_team and closed_at is null;
  if t.id is null then return null; end if;
  v_mine := (p_me is not null and exists (select 1 from app.team_members m where m.team_id = t.id and m.user_id = p_me));
  if t.kids and not v_mine then return null; end if;
  v_members := app.team_size(t.id);
  v_ready := app.setting('team_ready_min',3);
  v_cap := app.setting('team_size_max',8);
  v_captain := (p_me is not null and t.captain = p_me);
  return jsonb_build_object(
    'id', t.id, 'name', t.name, 'logo', t.logo, 'level', t.level, 'private', t.private, 'kids', t.kids,
    'members', v_members, 'cap', v_cap, 'ready', v_members >= v_ready,
    'mine', v_mine, 'captain', v_captain,
    'code', case when v_captain and t.private then t.join_code else null end,
    'roster', (select jsonb_agg(jsonb_build_object(
        'id', m.user_id, 'username', p.username, 'name', p.display_name, 'avatar', p.avatar_key, 'role', m.role,
        'level', app.level_of(app.xp_total(m.user_id)))
        order by (m.role = 'captain') desc, m.joined_at)
      from app.team_members m join app.profiles p on p.id = m.user_id
      where m.team_id = t.id and (t.kids or not p.kids_mode)));
end $$;

-- The public list: open teams only, never a kids team, and never the reader's own.
-- A kids-mode reader gets no public list at all: kids teams are joined by a code from a friend, so no adult team is
-- ever put in front of a child.
create or replace function api.teams_list(p_limit int default 30) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid(); v_level int := 1;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('teams_list', 120);
  v_level := app.level_of(app.xp_total(me));
  return jsonb_build_object(
    'mine', (select app.team_json(t.id, me) from app.team_members m join app.teams t on t.id = m.team_id
              where m.user_id = me and t.closed_at is null),
    'cap', app.setting('team_size_max',8), 'ready_min', app.setting('team_ready_min',3),
    'logos', app.team_logos(), 'kids', app.is_kid(me),
    'items', (select coalesce(jsonb_agg(x.team order by x.gap, x.members desc, x.id), '[]'::jsonb) from (
        select app.team_json(t.id, me) as team, abs(t.level - v_level) as gap, app.team_size(t.id) as members, t.id
          from app.teams t
          where t.closed_at is null and not t.private and not t.kids
            and not app.is_kid(me)
            and not exists (select 1 from app.team_members m where m.team_id = t.id and m.user_id = me)
          order by gap, members desc, t.id
          limit greatest(least(coalesce(p_limit,30),60),1)) x));
end $$;

-- Any member may start a team, a kids-mode member included: his team is a kids team from the first day.
create or replace function api.team_create(p_name text, p_logo text, p_private boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_name text; v_code text; v_id bigint; v_kids boolean;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('team_create', 10);
  v_kids := app.is_kid(me);
  if app.team_of(me) is not null then raise exception 'in_team' using errcode='22023'; end if;
  v_name := app.team_name_clean(p_name);
  if v_name is null then raise exception 'bad name' using errcode='22023'; end if;
  if p_logo is null or not (p_logo = any (app.team_logos())) then raise exception 'bad logo' using errcode='22023'; end if;
  if exists (select 1 from app.teams where lower(name) = lower(v_name) and closed_at is null) then
    raise exception 'name_taken' using errcode='23505';
  end if;
  v_code := case when coalesce(p_private,false) then app.team_new_code() else null end;
  insert into app.teams(name, logo, private, join_code, captain, kids)
    values (v_name, p_logo, coalesce(p_private,false), v_code, me, v_kids)
    returning id into v_id;
  insert into app.team_members(team_id, user_id, role) values (v_id, me, 'captain');
  perform app.team_relevel(v_id);
  return app.team_json(v_id, me);
end $$;

-- Joining: a kid only a kids team, and everyone else never a kids team.
create or replace function api.team_join(p_team bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); t app.teams; v_kid boolean;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('team_join', 30);
  v_kid := app.is_kid(me);
  select * into t from app.teams where id = p_team and closed_at is null;
  if t.id is null then raise exception 'no team' using errcode='22023'; end if;
  if t.private then raise exception 'needs code' using errcode='42501'; end if;
  if t.kids <> v_kid then raise exception 'kids team' using errcode='42501'; end if;
  if app.team_of(me) is not null then raise exception 'in_team' using errcode='22023'; end if;
  if app.team_size(t.id) >= app.setting('team_size_max',8) then raise exception 'full' using errcode='22023'; end if;
  insert into app.team_members(team_id, user_id, role) values (t.id, me, 'member');
  perform app.team_relevel(t.id);
  return app.team_json(t.id, me);
end $$;

create or replace function api.team_join_code(p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); t app.teams; v_kid boolean;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('team_join_code', 20);
  v_kid := app.is_kid(me);
  if app.team_of(me) is not null then raise exception 'in_team' using errcode='22023'; end if;
  select * into t from app.teams where join_code = upper(btrim(coalesce(p_code,''))) and closed_at is null;
  if t.id is null then raise exception 'bad code' using errcode='22023'; end if;
  if t.kids <> v_kid then raise exception 'kids team' using errcode='42501'; end if;
  if app.team_size(t.id) >= app.setting('team_size_max',8) then raise exception 'full' using errcode='22023'; end if;
  insert into app.team_members(team_id, user_id, role) values (t.id, me, 'member');
  perform app.team_relevel(t.id);
  return app.team_json(t.id, me);
end $$;

-- A kids team only ever challenges another kids team, and the other way round.
create or replace function api.challenge_create(p_team bigint, p_metric text, p_goal int default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_mine bigint; v_goal int; v_id bigint; c app.team_challenges; v_kids boolean; v_theirs boolean;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('challenge_create', 20);
  v_mine := app.team_of(me);
  if v_mine is null or not app.is_captain(v_mine) then raise exception 'forbidden' using errcode='42501'; end if;
  if p_team is null or p_team = v_mine then raise exception 'bad team' using errcode='22023'; end if;
  if p_metric is null or p_metric not in ('lessons','units','xp') then raise exception 'bad metric' using errcode='22023'; end if;
  if not app.team_ready(v_mine) then raise exception 'team not ready' using errcode='22023'; end if;
  if not app.team_ready(p_team) then raise exception 'other team not ready' using errcode='22023'; end if;
  select kids into v_kids from app.teams where id = v_mine;
  select kids into v_theirs from app.teams where id = p_team;
  if v_kids <> v_theirs then raise exception 'kids teams play kids teams' using errcode='42501'; end if;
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
declare me uuid := auth.uid(); v_mine bigint; c app.team_challenges; v_hours int; v_kids boolean; v_theirs boolean;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('challenge_accept', 30);
  select * into c from app.team_challenges where id = p_id;
  if c.id is null then raise exception 'no challenge' using errcode='22023'; end if;
  v_mine := app.team_of(me);
  if c.status <> 'invited' then raise exception 'not open' using errcode='22023'; end if;
  if v_mine is null or v_mine <> c.team_b or not app.is_captain(c.team_b) then raise exception 'forbidden' using errcode='42501'; end if;
  if not app.team_ready(c.team_a) or not app.team_ready(c.team_b) then raise exception 'team not ready' using errcode='22023'; end if;
  select kids into v_kids from app.teams where id = c.team_a;
  select kids into v_theirs from app.teams where id = c.team_b;
  if v_kids <> v_theirs then raise exception 'kids teams play kids teams' using errcode='42501'; end if;
  v_hours := app.setting('challenge_hours',48);
  update app.team_challenges set status = 'running', starts_at = now(), ends_at = now() + make_interval(hours => v_hours)
    where id = p_id;
  select * into c from app.team_challenges where id = p_id;
  return app.challenge_json(c, me);
end $$;

-- The board never lists a kids team.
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
          where t.closed_at is null and not t.kids
          order by wk desc, total desc, t.id
          limit greatest(least(coalesce(p_limit,20),50),1)) x));
end $$;

-- A kids team's cabinet is for its own members.
create or replace function api.team_trophies(p_team bigint, p_limit int default 20) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid(); v_kids boolean; v_mine boolean;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('team_trophies', 90);
  select kids into v_kids from app.teams where id = p_team;
  v_mine := (app.team_of(me) = p_team);
  if coalesce(v_kids,false) and not v_mine then raise exception 'forbidden' using errcode='42501'; end if;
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

-- The panel sees every team, kids teams included, and the flag tells them apart.
create or replace function api.admin_teams(p_query text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_teams', 60);
  return jsonb_build_object('items', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', t.id, 'name', t.name, 'logo', t.logo, 'level', t.level, 'private', t.private, 'kids', t.kids,
      'members', app.team_size(t.id), 'ready', app.team_size(t.id) >= app.setting('team_ready_min',3),
      'captain', (select coalesce(nullif(p.display_name,''), p.username) from app.profiles p where p.id = t.captain),
      'created_at', t.created_at, 'closed_at', t.closed_at) order by t.created_at desc), '[]'::jsonb)
    from app.teams t
    where (p_query is null or p_query = '' or t.name ilike '%' || btrim(p_query) || '%')));
end $$;
