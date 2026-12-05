-- 162: do not create or join rooms for catalogue games that do not yet have a real multiplayer engine.
-- Bus Complete is the only room engine currently implemented end-to-end. This is an authorization guard,
-- not just a disabled button: direct RPC calls cannot create phantom rooms for solo-only games.

create or replace function api.lobby_create(p_game text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_code text; v_id bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('lobby',10);
  if p_game <> 'bus_complete' then raise exception 'multiplayer engine unavailable' using errcode='55000'; end if;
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
  if l.game_id <> 'bus_complete' then raise exception 'multiplayer engine unavailable' using errcode='55000'; end if;
  if not app.game_access_allowed(me,l.game_id) then raise exception 'game unavailable' using errcode='42501'; end if;
  if l.status='done' then raise exception 'room closed' using errcode='54000'; end if;
  select count(*) into v_n from app.game_lobby_members where lobby_id=l.id;
  if v_n>=8 and not exists(select 1 from app.game_lobby_members where lobby_id=l.id and user_id=me) then raise exception 'room full' using errcode='54000'; end if;
  if l.status='playing' and not exists(select 1 from app.game_lobby_members where lobby_id=l.id and user_id=me) then raise exception 'already started' using errcode='54000'; end if;
  insert into app.game_lobby_members(lobby_id,user_id) values(l.id,me) on conflict do nothing;
  return jsonb_build_object('code',l.code,'id',l.id);
end $$;

-- Hide stale legacy rooms for unsupported games from the discoverable room list.
create or replace function api.lobby_list(p_game text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.lobby_sweep();
  return jsonb_build_object('items',coalesce((
    select jsonb_agg(jsonb_build_object('code',l.code,'game',l.game_id,'title',g.title,
      'host',app.display_of(l.host),'mine',l.host=me,'status',l.status,
      'players',(select count(*) from app.game_lobby_members m where m.lobby_id=l.id),
      'in',exists(select 1 from app.game_lobby_members m where m.lobby_id=l.id and m.user_id=me)) order by l.created_at desc)
    from app.game_lobbies l join app.games g on g.id=l.game_id
    where l.status<>'done' and l.game_id='bus_complete' and (p_game is null or l.game_id=p_game) limit 20
  ),'[]'::jsonb));
end $$;

-- Defensive checks for stale/forged room calls. Bus Complete uses its own round RPCs and never calls these.
create or replace function api.lobby_start(p_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); l app.game_lobbies;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('lobby_start',10);
  select * into l from app.game_lobbies where code=upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if l.game_id <> 'bus_complete' then raise exception 'multiplayer engine unavailable' using errcode='55000'; end if;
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
  if l.game_id <> 'bus_complete' then raise exception 'multiplayer engine unavailable' using errcode='55000'; end if;
  if not app.game_access_allowed(me,l.game_id) then raise exception 'game unavailable' using errcode='42501'; end if;
  if l.status<>'playing' then raise exception 'not playing' using errcode='54000'; end if;
  if l.ends_at is not null and now()>l.ends_at then raise exception 'room closed' using errcode='54000'; end if;
  if p_score is null or p_score<0 or p_score>1000 then raise exception 'bad score' using errcode='22023'; end if;
  update app.game_lobby_members set score=greatest(score,p_score) where lobby_id=l.id and user_id=me;
  if not found then raise exception 'forbidden' using errcode='42501'; end if;
  v_xp := app.award_xp(me,'game',greatest(1,least(25,round(p_score/20.0)::int)));
  return jsonb_build_object('xp',v_xp);
end $$;

revoke execute on function api.lobby_create(text),api.lobby_join(text),api.lobby_list(text),api.lobby_start(text),api.lobby_score(text,int) from public,anon;
grant execute on function api.lobby_create(text),api.lobby_join(text),api.lobby_list(text),api.lobby_start(text),api.lobby_score(text,int) to authenticated;
notify pgrst,'reload schema';
