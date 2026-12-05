-- 105: the arcade. Six launch games the page plays on the device, a score table that only ever keeps the result and the
-- XP, and a temporary lobby for "play with people". Nothing here runs a game: the server keeps the catalogue, the
-- scores, the XP and the room; the play itself is local.
alter table app.xp_log drop constraint if exists xp_log_kind_check;
alter table app.xp_log add constraint xp_log_kind_check check (kind in ('lesson','unit','mastered','treasure','bonus','adjust','invite','game'));

create table if not exists app.games(
  id text primary key check (id ~ '^[a-z_]{3,20}$'),
  title text not null check (char_length(title) between 1 and 40),
  title_en text not null check (char_length(title_en) between 1 and 40),
  category text not null check (category in ('words','numbers','memory','spelling','pattern','quiz')),
  ord int not null,
  free boolean not null default true,
  min_level int not null default 0 check (min_level between 0 and 9));
insert into app.games(id,title,title_en,category,ord) values
  ('word_match','وصّل الكلمة','Word match','words',1),
  ('math_sprint','سرعة الحساب','Math sprint','numbers',2),
  ('memory_grid','لعبة الذاكرة','Memory grid','memory',3),
  ('spelling','الكلمة الناقصة','Missing letters','spelling',4),
  ('pattern','كمّل النمط','Next in the pattern','pattern',5),
  ('quick_quiz','سؤال سريع','Quick quiz','quiz',6)
on conflict(id) do update set title=excluded.title, title_en=excluded.title_en, category=excluded.category, ord=excluded.ord;

create table if not exists app.game_scores(
  id bigserial primary key,
  game_id text not null references app.games(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  score int not null check (score between 0 and 1000),
  dur_ms int not null default 0 check (dur_ms between 0 and 1800000),
  at timestamptz not null default now());
create index if not exists game_scores_idx on app.game_scores(game_id, score desc);
create index if not exists game_scores_user_idx on app.game_scores(user_id, at desc);

create table if not exists app.game_lobbies(
  id bigserial primary key,
  game_id text not null references app.games(id) on delete cascade,
  host uuid not null references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  status text not null default 'open' check (status in ('open','playing','done')),
  created_at timestamptz not null default now(),
  ends_at timestamptz);
create table if not exists app.game_lobby_members(
  lobby_id bigint not null references app.game_lobbies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  score int not null default 0 check (score between 0 and 1000),
  primary key (lobby_id, user_id));
alter table app.games enable row level security;
alter table app.game_scores enable row level security;
alter table app.game_lobbies enable row level security;
alter table app.game_lobby_members enable row level security;

-- The arcade as the member sees it: every game, his best score, how many times he played, and whether he may open it.
create or replace function api.game_list() returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_lv int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  v_lv := app.level_of(app.xp_total(me));
  return jsonb_build_object('level',v_lv,'items',coalesce((
    select jsonb_agg(jsonb_build_object('id',g.id,'title',g.title,'title_en',g.title_en,'category',g.category,
      'free',g.free,'min_level',g.min_level,'locked',v_lv < g.min_level,
      'best',(select max(s.score) from app.game_scores s where s.game_id=g.id and s.user_id=me),
      'plays',(select count(*) from app.game_scores s where s.game_id=g.id and s.user_id=me)) order by g.ord)
    from app.games g),'[]'::jsonb));
end $fn$;

-- A finished game reports its score; the server keeps the result and mints a small amount of XP inside the daily cap.
create or replace function api.game_score(p_game text, p_score int, p_dur int default 0)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_min int; v_lv int; v_xp int; v_best int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('game_score',40);
  select min_level into v_min from app.games where id = p_game;
  if v_min is null then raise exception 'not found' using errcode='P0002'; end if;
  if p_score is null or p_score < 0 or p_score > 1000 then raise exception 'bad score' using errcode='22023'; end if;
  if coalesce(p_dur,0) < 0 or coalesce(p_dur,0) > 1800000 then raise exception 'bad duration' using errcode='22023'; end if;
  v_lv := app.level_of(app.xp_total(me));
  if v_lv < v_min then raise exception 'locked' using errcode='42501'; end if;
  insert into app.game_scores(game_id,user_id,score,dur_ms) values(p_game,me,p_score,coalesce(p_dur,0));
  -- 100 points of a game is 5 XP, so a good run is worth a lesson's worth only after several games, and the daily cap holds.
  v_xp := app.award_xp(me,'game',greatest(1,least(25,round(p_score / 20.0)::int)));
  select max(score) into v_best from app.game_scores where game_id = p_game and user_id = me;
  return jsonb_build_object('xp',v_xp,'best',v_best);
end $fn$;

-- The board for one game: the ten best runs, with names, and where the reader stands.
create or replace function api.game_board(p_game text) returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if not exists (select 1 from app.games where id = p_game) then raise exception 'not found' using errcode='P0002'; end if;
  return jsonb_build_object('mine',(select max(score) from app.game_scores where game_id=p_game and user_id=me),
    'top',coalesce((select jsonb_agg(jsonb_build_object('name',t.nm,'score',t.score,'mine',t.uid=me) order by t.score desc, t.at)
      from (select d.uid, d.nm, d.score, d.at from (
          select distinct on (s.user_id) s.user_id uid, s.score, s.at, app.display_of(s.user_id) nm
          from app.game_scores s where s.game_id = p_game
          order by s.user_id, s.score desc, s.at) d
        order by d.score desc, d.at limit 10) t),'[]'::jsonb));
end $fn$;

create or replace function app.lobby_code() returns text language plpgsql volatile security definer set search_path='' as $fn$
declare v text; i int := 0;
begin
  loop
    v := upper(substr(md5(random()::text || clock_timestamp()::text || i::text), 1, 6));
    v := translate(v, 'OIL', 'XYZ');
    exit when not exists (select 1 from app.game_lobbies where code = v);
    i := i + 1;
    exit when i > 20;
  end loop;
  return v;
end $fn$;

create or replace function app.lobby_sweep() returns void language plpgsql security definer set search_path='' as $fn$
begin
  delete from app.game_lobbies where created_at < now() - interval '2 hours';
end $fn$;

create or replace function api.lobby_create(p_game text) returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_code text; v_id bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('lobby',10);
  if not exists (select 1 from app.games where id = p_game) then raise exception 'not found' using errcode='P0002'; end if;
  if (select count(*) from app.game_lobby_members m join app.game_lobbies l on l.id=m.lobby_id
      where m.user_id = me and l.status <> 'done') >= 3 then raise exception 'too many rooms' using errcode='54000'; end if;
  perform app.lobby_sweep();
  v_code := app.lobby_code();
  insert into app.game_lobbies(game_id,host,code) values(p_game,me,v_code) returning id into v_id;
  insert into app.game_lobby_members(lobby_id,user_id) values(v_id,me);
  return jsonb_build_object('code',v_code,'id',v_id);
end $fn$;

create or replace function api.lobby_join(p_code text) returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); l app.game_lobbies; v_n int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('lobby_join',30);
  select * into l from app.game_lobbies where code = upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if l.status = 'done' then raise exception 'room closed' using errcode='54000'; end if;
  select count(*) into v_n from app.game_lobby_members where lobby_id = l.id;
  if v_n >= 8 and not exists (select 1 from app.game_lobby_members where lobby_id=l.id and user_id=me) then
    raise exception 'room full' using errcode='54000';
  end if;
  if l.status = 'playing' and not exists (select 1 from app.game_lobby_members where lobby_id=l.id and user_id=me) then
    raise exception 'already started' using errcode='54000';
  end if;
  insert into app.game_lobby_members(lobby_id,user_id) values(l.id,me) on conflict do nothing;
  return jsonb_build_object('code',l.code,'id',l.id);
end $fn$;

create or replace function api.lobby_leave(p_code text) returns void language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); l app.game_lobbies; v_left int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  select * into l from app.game_lobbies where code = upper(btrim(coalesce(p_code,'')));
  if not found then return; end if;
  delete from app.game_lobby_members where lobby_id = l.id and user_id = me;
  select count(*) into v_left from app.game_lobby_members where lobby_id = l.id;
  if v_left = 0 then delete from app.game_lobbies where id = l.id;
  elsif l.host = me then
    update app.game_lobbies set host = (select user_id from app.game_lobby_members where lobby_id = l.id order by joined_at limit 1) where id = l.id;
  end if;
end $fn$;

create or replace function api.lobby_list(p_game text default null) returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.lobby_sweep();
  return jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object('code',l.code,'game',l.game_id,'title',g.title,
      'host',app.display_of(l.host),'mine',l.host=me,'status',l.status,
      'players',(select count(*) from app.game_lobby_members m where m.lobby_id=l.id),
      'in',exists(select 1 from app.game_lobby_members m where m.lobby_id=l.id and m.user_id=me)) order by l.created_at desc)
    from app.game_lobbies l join app.games g on g.id=l.game_id
    where l.status <> 'done' and (p_game is null or l.game_id = p_game) limit 20),'[]'::jsonb));
end $fn$;

create or replace function api.lobby_start(p_code text) returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); l app.game_lobbies;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('lobby_start',10);
  select * into l from app.game_lobbies where code = upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if l.host <> me then raise exception 'forbidden' using errcode='42501'; end if;
  if l.status <> 'open' then raise exception 'already started' using errcode='54000'; end if;
  update app.game_lobbies set status='playing', ends_at = now() + interval '20 minutes' where id = l.id;
  return jsonb_build_object('code',l.code,'ends_at',now() + interval '20 minutes');
end $fn$;

-- The room as every member sees it: who is in it, who hosts, the state, and the scores as they land.
create or replace function api.lobby_state(p_code text) returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); l app.game_lobbies;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  select * into l from app.game_lobbies where code = upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if not exists (select 1 from app.game_lobby_members where lobby_id=l.id and user_id=me) then
    raise exception 'forbidden' using errcode='42501';
  end if;
  return jsonb_build_object('code',l.code,'game',l.game_id,'status',l.status,'host',l.host=me,'ends_at',l.ends_at,
    'players',coalesce((select jsonb_agg(jsonb_build_object('name',app.display_of(m.user_id),'score',m.score,'mine',m.user_id=me,'host',m.user_id=l.host) order by m.score desc, m.joined_at)
      from app.game_lobby_members m where m.lobby_id=l.id),'[]'::jsonb));
end $fn$;

-- A member posts his own result inside the room; only his own row moves, and only while the room is playing.
create or replace function api.lobby_score(p_code text, p_score int) returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); l app.game_lobbies; v_xp int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('lobby_score',20);
  select * into l from app.game_lobbies where code = upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if l.status <> 'playing' then raise exception 'not playing' using errcode='54000'; end if;
  if l.ends_at is not null and now() > l.ends_at then raise exception 'room closed' using errcode='54000'; end if;
  if p_score is null or p_score < 0 or p_score > 1000 then raise exception 'bad score' using errcode='22023'; end if;
  update app.game_lobby_members set score = greatest(score, p_score) where lobby_id = l.id and user_id = me;
  if not found then raise exception 'forbidden' using errcode='42501'; end if;
  v_xp := app.award_xp(me,'game',greatest(1,least(25,round(p_score / 20.0)::int)));
  return jsonb_build_object('xp',v_xp);
end $fn$;

revoke execute on function api.game_list(), api.game_score(text,int,int), api.game_board(text), api.lobby_create(text),
  api.lobby_join(text), api.lobby_leave(text), api.lobby_list(text), api.lobby_start(text), api.lobby_state(text),
  api.lobby_score(text,int) from public, anon;
grant execute on function api.game_list(), api.game_score(text,int,int), api.game_board(text), api.lobby_create(text),
  api.lobby_join(text), api.lobby_leave(text), api.lobby_list(text), api.lobby_start(text), api.lobby_state(text),
  api.lobby_score(text,int) to authenticated;
revoke execute on function app.lobby_code(), app.lobby_sweep() from public, anon, authenticated;

notify pgrst, 'reload schema';
