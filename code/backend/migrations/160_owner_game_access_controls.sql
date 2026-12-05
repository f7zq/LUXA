-- 160: owner-controlled game availability. The server is the source of truth; hiding a card is not authorization.
-- Existing games retain their current free/premium setting unless the owner explicitly overrides it.

create table if not exists app.game_access_control (
  game_id text primary key references app.games(id) on delete cascade,
  access_mode text not null check (access_mode in ('free','premium','disabled')),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
alter table app.game_access_control enable row level security;
revoke all on app.game_access_control from public, anon, authenticated;

create or replace function app.game_access_mode(p_game text)
returns text language sql stable security definer set search_path='' as $$
  select coalesce(
    (select c.access_mode from app.game_access_control c where c.game_id=p_game),
    (select case when g.free then 'free' else 'premium' end from app.games g where g.id=p_game)
  )
$$;

create or replace function app.game_access_allowed(p_user uuid, p_game text)
returns boolean language sql stable security definer set search_path='' as $$
  select case app.game_access_mode(p_game)
    when 'free' then exists(select 1 from app.games where id=p_game)
    when 'premium' then app.is_premium(p_user)
    else false
  end
$$;

create or replace function api.admin_game_access()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',g.id,'title',g.title,'title_en',g.title_en,'category',g.category,
      'access_mode',app.game_access_mode(g.id),'default_mode',case when g.free then 'free' else 'premium' end,
      'updated_at',c.updated_at
    ) order by g.ord)
    from app.games g left join app.game_access_control c on c.game_id=g.id
  ),'[]'::jsonb);
end $$;

create or replace function api.admin_game_access_set(p_game text,p_mode text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_game_access_set',30);
  if p_mode not in ('free','premium','disabled') then raise exception 'bad access mode' using errcode='22023'; end if;
  if not exists(select 1 from app.games where id=p_game) then raise exception 'unknown game' using errcode='P0002'; end if;
  insert into app.game_access_control(game_id,access_mode,updated_by,updated_at)
    values(p_game,p_mode,auth.uid(),now())
    on conflict(game_id) do update set access_mode=excluded.access_mode,updated_by=excluded.updated_by,updated_at=now();
  return jsonb_build_object('id',p_game,'access_mode',p_mode);
end $$;

create or replace function api.admin_game_access_set_all(p_mode text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_count int;
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_game_access_set_all',10);
  if p_mode not in ('free','premium','disabled') then raise exception 'bad access mode' using errcode='22023'; end if;
  insert into app.game_access_control(game_id,access_mode,updated_by,updated_at)
    select id,p_mode,auth.uid(),now() from app.games
    on conflict(game_id) do update set access_mode=excluded.access_mode,updated_by=excluded.updated_by,updated_at=now();
  get diagnostics v_count = row_count;
  return jsonb_build_object('mode',p_mode,'updated',v_count);
end $$;

-- Student catalogue: keep the legacy `free` field for existing UI consumers, but return the authoritative mode.
create or replace function api.game_list()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid(); v_lv int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  v_lv := app.level_of(app.xp_total(me));
  return jsonb_build_object('level',v_lv,'items',coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',g.id,'title',g.title,'title_en',g.title_en,'category',g.category,
      'free',app.game_access_mode(g.id)='free','access_mode',app.game_access_mode(g.id),
      'disabled',app.game_access_mode(g.id)='disabled',
      'min_level',g.min_level,'locked',(v_lv < g.min_level) or not app.game_access_allowed(me,g.id),
      'best',(select max(s.score) from app.game_scores s where s.game_id=g.id and s.user_id=me),
      'plays',(select count(*) from app.game_scores s where s.game_id=g.id and s.user_id=me)
    ) order by g.ord) from app.games g
  ),'[]'::jsonb));
end $$;

create or replace function api.game_score(p_game text,p_score int,p_dur int default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_min int; v_lv int; v_xp int; v_best int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('game_score',40);
  select min_level into v_min from app.games where id=p_game;
  if v_min is null then raise exception 'not found' using errcode='P0002'; end if;
  if p_score is null or p_score < 0 or p_score > 1000 then raise exception 'bad score' using errcode='22023'; end if;
  if coalesce(p_dur,0) < 0 or coalesce(p_dur,0) > 1800000 then raise exception 'bad duration' using errcode='22023'; end if;
  if not app.game_access_allowed(me,p_game) then raise exception 'game unavailable' using errcode='42501'; end if;
  v_lv := app.level_of(app.xp_total(me));
  if v_lv < v_min then raise exception 'locked' using errcode='42501'; end if;
  insert into app.game_scores(game_id,user_id,score,dur_ms) values(p_game,me,p_score,coalesce(p_dur,0));
  v_xp := app.award_xp(me,'game',greatest(1,least(25,round(p_score / 20.0)::int)));
  select max(score) into v_best from app.game_scores where game_id=p_game and user_id=me;
  return jsonb_build_object('xp',v_xp,'best',v_best);
end $$;

create or replace function api.lobby_create(p_game text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_code text; v_id bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('lobby',10);
  if not app.game_access_allowed(me,p_game) then raise exception 'game unavailable' using errcode='42501'; end if;
  if (select count(*) from app.game_lobby_members m join app.game_lobbies l on l.id=m.lobby_id where m.user_id=me and l.status<>'done') >= 3
    then raise exception 'too many rooms' using errcode='54000'; end if;
  perform app.lobby_sweep();
  v_code := app.lobby_code();
  insert into app.game_lobbies(game_id,host,code) values(p_game,me,v_code) returning id into v_id;
  insert into app.game_lobby_members(lobby_id,user_id) values(v_id,me);
  return jsonb_build_object('code',v_code,'id',v_id);
end $$;

create or replace function api.lobby_join(p_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); l app.game_lobbies; v_n int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('lobby_join',30);
  select * into l from app.game_lobbies where code=upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if not app.game_access_allowed(me,l.game_id) then raise exception 'game unavailable' using errcode='42501'; end if;
  if l.status='done' then raise exception 'room closed' using errcode='54000'; end if;
  select count(*) into v_n from app.game_lobby_members where lobby_id=l.id;
  if v_n>=8 and not exists(select 1 from app.game_lobby_members where lobby_id=l.id and user_id=me) then raise exception 'room full' using errcode='54000'; end if;
  if l.status='playing' and not exists(select 1 from app.game_lobby_members where lobby_id=l.id and user_id=me) then raise exception 'already started' using errcode='54000'; end if;
  insert into app.game_lobby_members(lobby_id,user_id) values(l.id,me) on conflict do nothing;
  return jsonb_build_object('code',l.code,'id',l.id);
end $$;

create or replace function api.lobby_start(p_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); l app.game_lobbies;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('lobby_start',10);
  select * into l from app.game_lobbies where code=upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if l.host<>me then raise exception 'forbidden' using errcode='42501'; end if;
  if not app.game_access_allowed(me,l.game_id) then raise exception 'game unavailable' using errcode='42501'; end if;
  if l.status<>'open' then raise exception 'already started' using errcode='54000'; end if;
  update app.game_lobbies set status='playing',ends_at=now()+interval '20 minutes' where id=l.id;
  return jsonb_build_object('code',l.code,'ends_at',now()+interval '20 minutes');
end $$;

create or replace function api.lobby_score(p_code text,p_score int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); l app.game_lobbies; v_xp int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('lobby_score',20);
  select * into l from app.game_lobbies where code=upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if not app.game_access_allowed(me,l.game_id) then raise exception 'game unavailable' using errcode='42501'; end if;
  if l.status<>'playing' then raise exception 'not playing' using errcode='54000'; end if;
  if l.ends_at is not null and now()>l.ends_at then raise exception 'room closed' using errcode='54000'; end if;
  if p_score is null or p_score<0 or p_score>1000 then raise exception 'bad score' using errcode='22023'; end if;
  update app.game_lobby_members set score=greatest(score,p_score) where lobby_id=l.id and user_id=me;
  if not found then raise exception 'forbidden' using errcode='42501'; end if;
  v_xp := app.award_xp(me,'game',greatest(1,least(25,round(p_score/20.0)::int)));
  return jsonb_build_object('xp',v_xp);
end $$;

revoke all on function app.game_access_mode(text),app.game_access_allowed(uuid,text) from public,anon,authenticated;
revoke all on function api.admin_game_access(),api.admin_game_access_set(text,text),api.admin_game_access_set_all(text) from public,anon;
grant execute on function api.admin_game_access(),api.admin_game_access_set(text,text),api.admin_game_access_set_all(text) to authenticated;
revoke execute on function api.game_list(),api.game_score(text,int,int),api.lobby_create(text),api.lobby_join(text),api.lobby_start(text),api.lobby_score(text,int) from public,anon;
grant execute on function api.game_list(),api.game_score(text,int,int),api.lobby_create(text),api.lobby_join(text),api.lobby_start(text),api.lobby_score(text,int) to authenticated;

notify pgrst,'reload schema';
