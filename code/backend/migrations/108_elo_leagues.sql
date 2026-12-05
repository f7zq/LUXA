-- 108: phase 11 — a rating for every game and small weekly leagues that promote and relegate.
insert into app.settings(key,value) values ('elo_par',60),('elo_k',24),('league_promote',3),('league_relegate',3),('league_tiers',5)
  on conflict (key) do nothing;

create table if not exists app.elo(
  user_id uuid not null references auth.users(id) on delete cascade,
  game_id text not null references app.games(id) on delete cascade,
  rating int not null default 1000 check (rating between 100 and 3000),
  played int not null default 0,
  won int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, game_id));
alter table app.elo enable row level security;

create table if not exists app.league_members(
  week date not null,
  game_id text not null references app.games(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  tier int not null default 1 check (tier between 1 and 9),
  points int not null default 0 check (points between 0 and 1000000),
  primary key (week, game_id, user_id));
create index if not exists league_week_idx on app.league_members (week, game_id, tier, points desc);
alter table app.league_members enable row level security;

create table if not exists app.league_settled(
  week date not null,
  game_id text not null references app.games(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (week, game_id));
alter table app.league_settled enable row level security;

create or replace function app.week_start() returns date language sql stable set search_path='' as $$
  select (date_trunc('week', (now() at time zone 'Africa/Cairo')))::date;
$$;

create or replace function app.elo_apply(p_user uuid, p_game text, p_score int) returns int language plpgsql security definer set search_path='' as $$
declare v_par int := app.setting('elo_par',60); v_k int := app.setting('elo_k',24);
        v_rating int; v_expected numeric; v_result int; v_delta int; v_new int;
begin
  if p_user is null or p_score is null then return null; end if;
  select rating into v_rating from app.elo where user_id = p_user and game_id = p_game;
  v_rating := coalesce(v_rating, 1000);
  v_expected := 1.0 / (1.0 + power(10, (v_par - v_rating) / 400.0));
  v_result := case when p_score >= v_par then 1 else 0 end;
  v_delta := round(v_k * (v_result - v_expected));
  v_new := least(3000, greatest(100, v_rating + v_delta));
  insert into app.elo(user_id, game_id, rating, played, won, updated_at)
    values (p_user, p_game, v_new, 1, v_result, now())
    on conflict (user_id, game_id) do update set rating = excluded.rating, played = app.elo.played + 1,
      won = app.elo.won + v_result, updated_at = now();
  return v_new;
end $$;

create or replace function app.league_settle() returns void language plpgsql security definer set search_path='' as $$
declare w record; g record; t int; r record; v_rank int; v_tier int; v_prom int := app.setting('league_promote',3);
        v_rel int := app.setting('league_relegate',3); v_tiers int := app.setting('league_tiers',5); v_n int; v_now date := app.week_start();
begin
  for w in select distinct week from app.league_members where week < v_now loop
    for g in select distinct game_id from app.league_members where week = w.week loop
      if exists (select 1 from app.league_settled where week = w.week and game_id = g.game_id) then continue; end if;
      for t in select distinct tier from app.league_members where week = w.week and game_id = g.game_id loop
        select count(*) into v_n from app.league_members where week = w.week and game_id = g.game_id and tier = t;
        v_rank := 0;
        for r in select user_id, points from app.league_members
                 where week = w.week and game_id = g.game_id and tier = t order by points desc, user_id loop
          v_rank := v_rank + 1;
          v_tier := t;
          if v_n > v_prom + v_rel then
            if v_rank <= v_prom then v_tier := greatest(1, t - 1);
            elsif v_rank > v_n - v_rel then v_tier := least(v_tiers, t + 1); end if;
          end if;
          insert into app.league_members(week, game_id, user_id, tier, points)
            values (v_now, g.game_id, r.user_id, v_tier, 0)
            on conflict (week, game_id, user_id) do update set tier = excluded.tier;
        end loop;
      end loop;
      insert into app.league_settled(week, game_id) values (w.week, g.game_id) on conflict do nothing;
    end loop;
  end loop;
end $$;

-- The arcade's score call also moves the rating and adds the week's league points.
create or replace function api.game_score(p_game text, p_score int, p_dur int default 0)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_min int; v_lv int; v_xp int; v_best int; v_elo int; v_tier int;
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
  v_xp := app.award_xp(me,'game',greatest(1,least(25,round(p_score / 20.0)::int)));
  v_elo := app.elo_apply(me, p_game, p_score);
  select tier into v_tier from app.league_members where week = app.week_start() and game_id = p_game and user_id = me;
  insert into app.league_members(week, game_id, user_id, tier, points)
    values (app.week_start(), p_game, me, coalesce(v_tier,1), greatest(0, p_score / 10))
    on conflict (week, game_id, user_id) do update set points = app.league_members.points + greatest(0, p_score / 10);
  select max(score) into v_best from app.game_scores where game_id = p_game and user_id = me;
  return jsonb_build_object('xp',v_xp,'best',v_best,'elo',v_elo);
end $fn$;

create or replace function api.league_me() returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_week date;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('league_me',60);
  perform app.league_settle();
  v_week := app.week_start();
  return jsonb_build_object('week', v_week, 'items', coalesce((
    select jsonb_agg(jsonb_build_object('game', l.game_id, 'title', g.title, 'tier', l.tier, 'points', l.points,
      'rank', (select count(*) + 1 from app.league_members x where x.week = l.week and x.game_id = l.game_id
               and x.tier = l.tier and (x.points > l.points or (x.points = l.points and x.user_id < l.user_id))),
      'in_group', (select count(*) from app.league_members x where x.week = l.week and x.game_id = l.game_id and x.tier = l.tier),
      'rating', (select e.rating from app.elo e where e.user_id = me and e.game_id = l.game_id),
      'promote', app.setting('league_promote',3), 'relegate', app.setting('league_relegate',3)) order by g.ord)
    from app.league_members l join app.games g on g.id = l.game_id
    where l.week = v_week and l.user_id = me), '[]'::jsonb));
end $fn$;

create or replace function api.league_board(p_game text) returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_week date;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if not exists (select 1 from app.games where id = p_game) then raise exception 'not found' using errcode='P0002'; end if;
  perform app.league_settle();
  v_week := app.week_start();
  return jsonb_build_object('week', v_week, 'tiers', coalesce((
    select jsonb_agg(jsonb_build_object('tier', t.tier, 'rows', t.rows) order by t.tier)
    from (
      select l.tier, jsonb_agg(jsonb_build_object('name', app.display_of(l.user_id), 'points', l.points, 'mine', l.user_id = me)
        order by l.points desc, l.user_id) as rows
      from app.league_members l where l.week = v_week and l.game_id = p_game group by l.tier) t), '[]'::jsonb));
end $fn$;

revoke execute on function api.league_me(), api.league_board(text) from public, anon;
grant execute on function api.league_me(), api.league_board(text) to authenticated;
revoke execute on function app.elo_apply(uuid,text,int), app.league_settle(), app.week_start() from public, anon, authenticated;

notify pgrst, 'reload schema';
