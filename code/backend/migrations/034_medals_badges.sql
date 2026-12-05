-- 034_medals_badges.sql — the rest of phase 9: weekly medals and the badge families (founders, rare, secret).
-- A medal is decided by the server from the same weekly numbers the leaderboard shows, and it is written once per
-- week: closing a week twice never duplicates it. The badge families are minted by app.check_badges, which already
-- runs after every XP award, so a member earns them by doing the thing, never by asking.
-- Idempotent.

create table if not exists app.medals(
  user_id uuid not null references auth.users(id) on delete cascade,
  week date not null,
  place int not null check (place between 1 and 3),
  xp int not null default 0,
  at timestamptz not null default now(),
  primary key (user_id, week)
);
create index if not exists medals_user_idx on app.medals(user_id, week desc);
alter table app.medals enable row level security;

-- The Monday of the week a date belongs to, in Cairo time, matching date_trunc('week', ...) on the board.
create or replace function app.week_of(p_day date) returns date language sql immutable set search_path='' as $$
  select (p_day - (extract(isodow from p_day)::int - 1))::date
$$;

-- Close one finished week: the top three of that week's board get gold, silver and bronze. Once only.
create or replace function app.close_week(p_week date) returns int language plpgsql security definer set search_path='' as $$
declare v_from timestamptz; v_to timestamptz; v_place int := 0; r record;
begin
  if p_week is null then raise exception 'bad week' using errcode='22023'; end if;
  if p_week <> app.week_of(p_week) then raise exception 'week must be a Monday' using errcode='22023'; end if;
  if p_week >= app.week_of((now() at time zone 'Africa/Cairo')::date) then
    raise exception 'week not finished' using errcode='22023';
  end if;
  v_from := (p_week::timestamp at time zone 'Africa/Cairo');
  v_to := ((p_week + 7)::timestamp at time zone 'Africa/Cairo');
  if exists (select 1 from app.medals where week = p_week) then return 0; end if;
  for r in
    select p.id, sum(x.amount)::int as xp
    from app.xp_log x join app.profiles p on p.id = x.user_id
    where x.at >= v_from and x.at < v_to and not p.kids_mode and p.username is not null
      and not exists (select 1 from app.user_standing s where s.user_id = p.id and s.banned_at is not null)
    group by p.id
    having sum(x.amount) > 0
    order by sum(x.amount) desc, min(p.username)
    limit 3
  loop
    v_place := v_place + 1;
    insert into app.medals(user_id, week, place, xp) values(r.id, p_week, v_place, r.xp)
      on conflict (user_id, week) do nothing;
  end loop;
  return v_place;
end $$;

-- The week that just ended, closed on demand: the first member to look after the week is over settles it.
create or replace function app.close_last_week() returns int language plpgsql security definer set search_path='' as $$
declare v_week date := app.week_of((now() at time zone 'Africa/Cairo')::date) - 7;
begin
  return app.close_week(v_week);
end $$;

-- Badges a member earned by what he actually did: the founding members, the rare hard ones, and the secrets.
create or replace function app.check_badges(p_user uuid) returns void language plpgsql security definer set search_path='' as $$
declare xp int := app.xp_total(p_user); l int; u int; w int; s int; v_perfect int; v_night int; v_rank int;
begin
  select coalesce(sum(lessons),0) into l from app.daily_activity where user_id=p_user;
  select count(*) into u from app.unit_passed where user_id=p_user;
  select count(*) into w from app.word_mastery where user_id=p_user and streak>=5;
  s := app.streak_of(p_user);
  if l>=1 then perform app.give_badge(p_user,'first_lesson'); end if;
  if l>=10 then perform app.give_badge(p_user,'lessons_10'); end if;
  if l>=50 then perform app.give_badge(p_user,'lessons_50'); end if;
  if u>=1 then perform app.give_badge(p_user,'unit_1'); end if;
  if u>=10 then perform app.give_badge(p_user,'unit_10'); end if;
  if w>=20 then perform app.give_badge(p_user,'words_20'); end if;
  if s>=3 then perform app.give_badge(p_user,'streak_3'); end if;
  if s>=7 then perform app.give_badge(p_user,'streak_7'); end if;
  if s>=30 then perform app.give_badge(p_user,'streak_30'); end if;
  if xp>=500 then perform app.give_badge(p_user,'xp_500'); end if;
  if xp>=5000 then perform app.give_badge(p_user,'xp_5000'); end if;
  -- founders: the first hundred accounts of the site keep the mark for good
  select count(*) into v_rank from app.profiles p join app.profiles q on q.id = p_user
    where p.created_at < q.created_at or (p.created_at = q.created_at and p.id <= q.id);
  if v_rank >= 1 and v_rank <= 100 then perform app.give_badge(p_user,'founder'); end if;
  -- rare: a unit passed with a perfect score, and two hundred finished lessons
  select count(*) into v_perfect from app.unit_passed where user_id=p_user and score >= 100;
  if v_perfect >= 1 then perform app.give_badge(p_user,'rare_perfect'); end if;
  if l>=200 then perform app.give_badge(p_user,'rare_200'); end if;
  -- secret: a lesson finished between midnight and four in the morning, and a hundred days in a row
  select count(*) into v_night from app.xp_log
    where user_id=p_user and kind='lesson' and extract(hour from (at at time zone 'Africa/Cairo')) < 4;
  if v_night >= 1 then perform app.give_badge(p_user,'night_owl'); end if;
  if s>=100 then perform app.give_badge(p_user,'streak_100'); end if;
end $$;

-- The member's own medals, newest first, with the week they belong to.
create or replace function api.medals_me() returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('medals_me', 60);
  perform app.close_last_week();
  return jsonb_build_object(
    'gold', (select count(*) from app.medals where user_id=me and place=1),
    'silver', (select count(*) from app.medals where user_id=me and place=2),
    'bronze', (select count(*) from app.medals where user_id=me and place=3),
    'items', coalesce((select jsonb_agg(jsonb_build_object('week', week, 'place', place, 'xp', xp) order by week desc)
      from (select * from app.medals where user_id=me order by week desc limit 12) m), '[]'::jsonb));
end $$;

-- Any visitor may see a member's medals on his public profile; kids mode and unknown names give nothing.
create or replace function api.profile_medals(p_username text) returns jsonb language plpgsql security definer set search_path='' as $$
declare t uuid;
begin
  perform app.public_rate('medals', 5000);
  select id into t from app.profiles where username=lower(p_username) and not kids_mode;
  if t is null then return jsonb_build_object('items','[]'::jsonb); end if;
  return jsonb_build_object(
    'gold', (select count(*) from app.medals where user_id=t and place=1),
    'silver', (select count(*) from app.medals where user_id=t and place=2),
    'bronze', (select count(*) from app.medals where user_id=t and place=3),
    'items', coalesce((select jsonb_agg(jsonb_build_object('week', week, 'place', place) order by week desc)
      from (select * from app.medals where user_id=t order by week desc limit 12) m), '[]'::jsonb));
end $$;

-- Staff may settle a week by hand (a missed Sunday, or a week they want closed now).
create or replace function api.admin_medals_close(p_week date) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); n int;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_medals_close', 20);
  n := app.close_week(p_week);
  if n > 0 then
    insert into app.mod_actions(actor, action, reason) values(me, 'note', left('medals closed for week ' || p_week, 500));
  end if;
  return jsonb_build_object('week', p_week, 'medals', n);
end $$;

revoke execute on function api.medals_me() from public, anon;
revoke execute on function api.profile_medals(text) from public;
revoke execute on function api.admin_medals_close(date) from public, anon;
grant execute on function api.medals_me() to authenticated;
grant execute on function api.profile_medals(text) to anon, authenticated;
grant execute on function api.admin_medals_close(date) to authenticated;
