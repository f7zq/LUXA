-- 037_teams.sql — phase 11, first slice: the team itself.
-- A team is three to eight members, one team per member, a logo picked from a fixed gallery, a captain rank, and a
-- public list ordered by how close a team's level is to the reader's. Private teams never appear in that list; they
-- are joined with a six-character code that only the captain sees and can rotate.
-- Every rule here is enforced in the database: the browser only sends a name, a logo and a team id.
-- Idempotent.

insert into app.settings(key,value) values ('team_size_max',8),('team_ready_min',3),('team_code_len',6)
  on conflict (key) do nothing;

create table if not exists app.teams(
  id bigserial primary key,
  name text not null check (char_length(name) between 3 and 40),
  logo text not null check (logo in ('shield','lion','falcon','crown','star','flame','wave','leaf')),
  level int not null default 1 check (level between 1 and 99),
  private boolean not null default false,
  join_code text unique,
  captain uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create unique index if not exists teams_name_uniq on app.teams (lower(name)) where closed_at is null;
create index if not exists teams_open_idx on app.teams (closed_at, private);

create table if not exists app.team_members(
  team_id bigint not null references app.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('captain','member')),
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id),
  unique (user_id)
);
create index if not exists team_members_team_idx on app.team_members (team_id);
alter table app.teams enable row level security;
alter table app.team_members enable row level security;
revoke all on app.teams from anon, authenticated;
revoke all on app.team_members from anon, authenticated;

-- ---------------------------------------------------------------- small helpers

create or replace function app.team_logos() returns text[] language sql immutable set search_path='' as $$
  select array['shield','lion','falcon','crown','star','flame','wave','leaf']::text[]
$$;

-- A team name: trimmed, single spaces, letters and digits in either script, a space, a hyphen or an underscore.
create or replace function app.team_name_clean(p_name text) returns text language plpgsql immutable set search_path='' as $$
declare v text;
begin
  v := btrim(regexp_replace(coalesce(p_name,''), '\s+', ' ', 'g'));
  if v !~ '^[A-Za-z0-9\u0600-\u06FF][A-Za-z0-9\u0600-\u06FF _-]*$' then return null; end if;
  if char_length(v) < 3 or char_length(v) > 40 then return null; end if;
  return v;
end $$;

-- A join code the captain can read out loud: no 0/O or 1/I.
create or replace function app.team_new_code() returns text language plpgsql volatile set search_path='' as $$
declare alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v text := ''; i int;
begin
  for i in 1..greatest(app.setting('team_code_len',6),4) loop
    v := v || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return v;
end $$;

create or replace function app.team_size(p_team bigint) returns int language sql stable security definer set search_path='' as $$
  select count(*)::int from app.team_members where team_id = p_team
$$;

-- The team's level is the average level of its members, so the public list can put a reader next to teams like his.
create or replace function app.team_relevel(p_team bigint) returns int language plpgsql security definer set search_path='' as $$
declare v int;
begin
  select coalesce(round(avg(app.level_of(app.xp_total(m.user_id))))::int, 1) into v
    from app.team_members m where m.team_id = p_team;
  update app.teams set level = greatest(v,1) where id = p_team;
  return greatest(v,1);
end $$;

create or replace function app.team_of(p_user uuid) returns bigint language sql stable security definer set search_path='' as $$
  select team_id from app.team_members where user_id = p_user
$$;

create or replace function app.is_captain(p_team bigint) returns boolean language sql stable security definer set search_path='' as $$
  select exists (select 1 from app.teams t where t.id = p_team and t.captain = auth.uid() and t.closed_at is null)
$$;

-- The team as the reader sees it. The join code goes to the captain only.
create or replace function app.team_json(p_team bigint, p_me uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t app.teams; v_members int; v_ready int; v_cap int; v_captain boolean;
begin
  select * into t from app.teams where id = p_team and closed_at is null;
  if t.id is null then return null; end if;
  v_members := app.team_size(t.id);
  v_ready := app.setting('team_ready_min',3);
  v_cap := app.setting('team_size_max',8);
  v_captain := (p_me is not null and t.captain = p_me);
  return jsonb_build_object(
    'id', t.id, 'name', t.name, 'logo', t.logo, 'level', t.level, 'private', t.private,
    'members', v_members, 'cap', v_cap, 'ready', v_members >= v_ready,
    'mine', (p_me is not null and exists (select 1 from app.team_members m where m.team_id = t.id and m.user_id = p_me)),
    'captain', v_captain,
    'code', case when v_captain and t.private then t.join_code else null end,
    'roster', (select jsonb_agg(jsonb_build_object(
        'username', p.username, 'name', p.display_name, 'avatar', p.avatar_key, 'role', m.role,
        'level', app.level_of(app.xp_total(m.user_id)))
        order by (m.role = 'captain') desc, m.joined_at)
      from app.team_members m join app.profiles p on p.id = m.user_id
      where m.team_id = t.id and not p.kids_mode));
end $$;

-- ---------------------------------------------------------------- member calls

-- One line about every open team, ordered by how close it is to the reader's own level.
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
    'logos', app.team_logos(),
    'items', (select coalesce(jsonb_agg(x.team order by x.gap, x.members desc, x.id), '[]'::jsonb) from (
        select app.team_json(t.id, me) as team, abs(t.level - v_level) as gap, app.team_size(t.id) as members, t.id
          from app.teams t
          where t.closed_at is null and not t.private
            and not exists (select 1 from app.team_members m where m.team_id = t.id and m.user_id = me)
          order by gap, members desc, t.id
          limit greatest(least(coalesce(p_limit,30),60),1)) x));
end $$;

create or replace function api.team_create(p_name text, p_logo text, p_private boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_name text; v_code text; v_id bigint; v_kid boolean;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('team_create', 10);
  select kids_mode into v_kid from app.profiles where id = me;
  if coalesce(v_kid,false) then raise exception 'kids' using errcode='42501'; end if;
  if app.team_of(me) is not null then raise exception 'in_team' using errcode='22023'; end if;
  v_name := app.team_name_clean(p_name);
  if v_name is null then raise exception 'bad name' using errcode='22023'; end if;
  if p_logo is null or not (p_logo = any (app.team_logos())) then raise exception 'bad logo' using errcode='22023'; end if;
  if exists (select 1 from app.teams where lower(name) = lower(v_name) and closed_at is null) then
    raise exception 'name_taken' using errcode='23505';
  end if;
  v_code := case when coalesce(p_private,false) then app.team_new_code() else null end;
  insert into app.teams(name, logo, private, join_code, captain) values (v_name, p_logo, coalesce(p_private,false), v_code, me)
    returning id into v_id;
  insert into app.team_members(team_id, user_id, role) values (v_id, me, 'captain');
  perform app.team_relevel(v_id);
  return app.team_json(v_id, me);
end $$;

create or replace function api.team_join(p_team bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); t app.teams; v_kid boolean;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('team_join', 30);
  select kids_mode into v_kid from app.profiles where id = me;
  if coalesce(v_kid,false) then raise exception 'kids' using errcode='42501'; end if;
  select * into t from app.teams where id = p_team and closed_at is null;
  if t.id is null then raise exception 'no team' using errcode='22023'; end if;
  if t.private then raise exception 'needs code' using errcode='42501'; end if;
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
  select kids_mode into v_kid from app.profiles where id = me;
  if coalesce(v_kid,false) then raise exception 'kids' using errcode='42501'; end if;
  if app.team_of(me) is not null then raise exception 'in_team' using errcode='22023'; end if;
  select * into t from app.teams where join_code = upper(btrim(coalesce(p_code,''))) and closed_at is null;
  if t.id is null then raise exception 'bad code' using errcode='22023'; end if;
  if app.team_size(t.id) >= app.setting('team_size_max',8) then raise exception 'full' using errcode='22023'; end if;
  insert into app.team_members(team_id, user_id, role) values (t.id, me, 'member');
  perform app.team_relevel(t.id);
  return app.team_json(t.id, me);
end $$;

-- Leaving: the team keeps going. The captain's rank goes to the member who joined first, and the last member out
-- closes the team so no empty shell stays in the list.
create or replace function api.team_leave() returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_team bigint; v_next uuid; v_left int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('team_leave', 30);
  v_team := app.team_of(me);
  if v_team is null then raise exception 'no team' using errcode='22023'; end if;
  delete from app.team_members where team_id = v_team and user_id = me;
  select count(*)::int into v_left from app.team_members where team_id = v_team;
  if v_left = 0 then
    update app.teams set closed_at = now() where id = v_team;
    return jsonb_build_object('left', true, 'team_closed', true);
  end if;
  if not exists (select 1 from app.team_members where team_id = v_team and role = 'captain') then
    select user_id into v_next from app.team_members where team_id = v_team order by joined_at limit 1;
    update app.team_members set role = 'captain' where team_id = v_team and user_id = v_next;
    update app.teams set captain = v_next where id = v_team;
  end if;
  perform app.team_relevel(v_team);
  return jsonb_build_object('left', true, 'team_closed', false);
end $$;

create or replace function api.team_kick(p_user uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_team bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('team_kick', 40);
  v_team := app.team_of(me);
  if v_team is null or not app.is_captain(v_team) then raise exception 'forbidden' using errcode='42501'; end if;
  if p_user = me then raise exception 'captain cannot kick himself' using errcode='22023'; end if;
  if not exists (select 1 from app.team_members where team_id = v_team and user_id = p_user) then
    raise exception 'not a member' using errcode='22023';
  end if;
  delete from app.team_members where team_id = v_team and user_id = p_user;
  perform app.team_relevel(v_team);
  return app.team_json(v_team, me);
end $$;

-- The captain's own tools: rename, change the logo, open or close the team, rotate the code.
create or replace function api.team_update(p_name text default null, p_logo text default null, p_private boolean default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_team bigint; v_name text; t app.teams;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('team_update', 40);
  v_team := app.team_of(me);
  if v_team is null or not app.is_captain(v_team) then raise exception 'forbidden' using errcode='42501'; end if;
  select * into t from app.teams where id = v_team;
  if p_name is not null then
    v_name := app.team_name_clean(p_name);
    if v_name is null then raise exception 'bad name' using errcode='22023'; end if;
    if exists (select 1 from app.teams where lower(name) = lower(v_name) and id <> v_team and closed_at is null) then
      raise exception 'name_taken' using errcode='23505';
    end if;
    update app.teams set name = v_name where id = v_team;
  end if;
  if p_logo is not null then
    if not (p_logo = any (app.team_logos())) then raise exception 'bad logo' using errcode='22023'; end if;
    update app.teams set logo = p_logo where id = v_team;
  end if;
  if p_private is not null then
    if p_private and t.join_code is null then
      update app.teams set private = true, join_code = app.team_new_code() where id = v_team;
    elsif not p_private then
      update app.teams set private = false, join_code = null where id = v_team;
    end if;
  end if;
  return app.team_json(v_team, me);
end $$;

create or replace function api.team_code_rotate() returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_team bigint; t app.teams;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('team_code_rotate', 20);
  v_team := app.team_of(me);
  if v_team is null or not app.is_captain(v_team) then raise exception 'forbidden' using errcode='42501'; end if;
  select * into t from app.teams where id = v_team;
  if not t.private then raise exception 'not private' using errcode='22023'; end if;
  update app.teams set join_code = app.team_new_code() where id = v_team;
  return app.team_json(v_team, me);
end $$;

-- ---------------------------------------------------------------- the panel

create or replace function api.admin_teams(p_query text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_teams', 60);
  return jsonb_build_object('items', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', t.id, 'name', t.name, 'logo', t.logo, 'level', t.level, 'private', t.private,
      'members', app.team_size(t.id), 'ready', app.team_size(t.id) >= app.setting('team_ready_min',3),
      'captain', (select coalesce(nullif(p.display_name,''), p.username) from app.profiles p where p.id = t.captain),
      'created_at', t.created_at, 'closed_at', t.closed_at) order by t.created_at desc), '[]'::jsonb)
    from app.teams t
    where (p_query is null or p_query = '' or t.name ilike '%' || btrim(p_query) || '%')));
end $$;

create or replace function api.admin_team_close(p_team bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_team_close', 30);
  if not exists (select 1 from app.teams where id = p_team) then raise exception 'no team' using errcode='22023'; end if;
  update app.teams set closed_at = coalesce(closed_at, now()), join_code = null where id = p_team;
  delete from app.team_members where team_id = p_team;
  return jsonb_build_object('closed', true);
end $$;

revoke execute on function api.teams_list(int) from public, anon;
revoke execute on function api.team_create(text,text,boolean) from public, anon;
revoke execute on function api.team_join(bigint) from public, anon;
revoke execute on function api.team_join_code(text) from public, anon;
revoke execute on function api.team_leave() from public, anon;
revoke execute on function api.team_kick(uuid) from public, anon;
revoke execute on function api.team_update(text,text,boolean) from public, anon;
revoke execute on function api.team_code_rotate() from public, anon;
revoke execute on function api.admin_teams(text) from public, anon;
revoke execute on function api.admin_team_close(bigint) from public, anon;
grant execute on function api.teams_list(int) to authenticated;
grant execute on function api.team_create(text,text,boolean) to authenticated;
grant execute on function api.team_join(bigint) to authenticated;
grant execute on function api.team_join_code(text) to authenticated;
grant execute on function api.team_leave() to authenticated;
grant execute on function api.team_kick(uuid) to authenticated;
grant execute on function api.team_update(text,text,boolean) to authenticated;
grant execute on function api.team_code_rotate() to authenticated;
grant execute on function api.admin_teams(text) to authenticated;
grant execute on function api.admin_team_close(bigint) to authenticated;
