-- 018_points.sql — phase 9 core: XP, levels, weekly/monthly/all-time leaderboards, badges, daily treasure, word of the day.
-- XP is awarded by triggers on the learning tables, so the learning functions themselves are untouched and nothing the browser sends can mint XP.
-- A daily cap limits farming. Kids-mode accounts never appear on public boards. Idempotent.

create table if not exists app.xp_log(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('lesson','unit','mastered','treasure','bonus')),
  amount int not null check (amount between 1 and 1000),
  day date not null default ((now() at time zone 'Africa/Cairo')::date),
  at timestamptz not null default now()
);
create index if not exists xp_user_idx on app.xp_log(user_id, at desc);
create index if not exists xp_day_idx on app.xp_log(day, user_id);
create table if not exists app.user_badges(
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null check (code ~ '^[a-z0-9_]{2,30}$'),
  at timestamptz not null default now(),
  primary key (user_id, code)
);
create table if not exists app.treasure_claims(
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  amount int not null,
  primary key (user_id, day)
);
alter table app.xp_log enable row level security; alter table app.user_badges enable row level security; alter table app.treasure_claims enable row level security;

insert into app.settings(key,value) values ('xp_daily_cap',300),('xp_lesson',10),('xp_unit',50),('xp_mastered',20),('xp_boost_until',0) on conflict do nothing;

create or replace function app.level_of(p_xp int) returns int language sql immutable set search_path='' as $$
  select floor(sqrt(greatest(p_xp,0) / 50.0))::int + 1
$$;
create or replace function app.xp_total(p_user uuid) returns int language sql stable security definer set search_path='' as $$
  select coalesce(sum(amount),0)::int from app.xp_log where user_id=p_user
$$;
create or replace function app.streak_of(p_user uuid) returns int language plpgsql stable security definer set search_path='' as $$
declare d date := (now() at time zone 'Africa/Cairo')::date; n int := 0;
begin
  if not exists (select 1 from app.daily_activity where user_id=p_user and day=d and lessons>0) then d := d - 1; end if;
  while exists (select 1 from app.daily_activity where user_id=p_user and day=d and lessons>0) loop n := n + 1; d := d - 1; end loop;
  return n;
end $$;

create or replace function app.give_badge(p_user uuid, p_code text) returns void language sql security definer set search_path='' as $$
  insert into app.user_badges(user_id,code) values(p_user,p_code) on conflict do nothing
$$;
create or replace function app.check_badges(p_user uuid) returns void language plpgsql security definer set search_path='' as $$
declare xp int := app.xp_total(p_user); l int; u int; w int; s int;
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
end $$;

-- The one place XP is minted. The boost window doubles it; the daily cap trims it (treasure ignores the cap).
create or replace function app.award_xp(p_user uuid, p_kind text, p_base int) returns int language plpgsql security definer set search_path='' as $$
declare amt int := p_base; cap int := app.setting('xp_daily_cap',300); got int;
begin
  if p_base <= 0 then return 0; end if;
  if extract(epoch from now()) < app.setting('xp_boost_until',0) then amt := amt * 2; end if;
  if p_kind <> 'treasure' then
    select coalesce(sum(amount),0) into got from app.xp_log where user_id=p_user and day=(now() at time zone 'Africa/Cairo')::date and kind<>'treasure';
    amt := least(amt, greatest(cap - got, 0));
  end if;
  if amt <= 0 then return 0; end if;
  insert into app.xp_log(user_id,kind,amount) values(p_user,p_kind,amt);
  perform app.check_badges(p_user);
  return amt;
end $$;

create or replace function app.xp_on_activity() returns trigger language plpgsql security definer set search_path='' as $$
declare delta int := NEW.lessons - case when TG_OP='UPDATE' then OLD.lessons else 0 end;
begin
  if delta > 0 then perform app.award_xp(NEW.user_id,'lesson',delta * app.setting('xp_lesson',10)); end if;
  return NEW;
end $$;
drop trigger if exists xp_activity on app.daily_activity;
create trigger xp_activity after insert or update on app.daily_activity for each row execute function app.xp_on_activity();

create or replace function app.xp_on_unit() returns trigger language plpgsql security definer set search_path='' as $$
begin perform app.award_xp(NEW.user_id,'unit',app.setting('xp_unit',50)); return NEW; end $$;
drop trigger if exists xp_unit on app.unit_passed;
create trigger xp_unit after insert on app.unit_passed for each row execute function app.xp_on_unit();

create or replace function app.xp_on_mastery() returns trigger language plpgsql security definer set search_path='' as $$
begin if NEW.streak >= 5 and OLD.streak < 5 then perform app.award_xp(NEW.user_id,'mastered',app.setting('xp_mastered',20)); end if; return NEW; end $$;
drop trigger if exists xp_mastery on app.word_mastery;
create trigger xp_mastery after update on app.word_mastery for each row execute function app.xp_on_mastery();

-- My numbers: total, level, progress to the next level, today against the cap, streak, badges, treasure and boost state.
create or replace function api.points_me() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid(); xp int; lv int; today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  xp := app.xp_total(me); lv := app.level_of(xp);
  return jsonb_build_object('xp',xp,'level',lv,'level_from',((lv-1)^2*50)::int,'level_to',(lv^2*50)::int,
    'today',(select coalesce(sum(amount),0) from app.xp_log where user_id=me and day=today and kind<>'treasure'),
    'cap',app.setting('xp_daily_cap',300),'streak',app.streak_of(me),
    'week',(select coalesce(sum(amount),0) from app.xp_log where user_id=me and at>=date_trunc('week',now())),
    'badges',coalesce((select jsonb_agg(code order by at) from app.user_badges where user_id=me),'[]'::jsonb),
    'treasure_open',not exists(select 1 from app.treasure_claims where user_id=me and day=today),
    'boost',extract(epoch from now()) < app.setting('xp_boost_until',0));
end $$;

create or replace function api.treasure_claim() returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); today date := (now() at time zone 'Africa/Cairo')::date; amt int := 5 + floor(random()*21)::int; got int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('treasure',5);
  insert into app.treasure_claims(user_id,day,amount) values(me,today,amt) on conflict do nothing;
  if not found then raise exception 'already claimed' using errcode='23505'; end if;
  got := app.award_xp(me,'treasure',amt);
  return jsonb_build_object('xp',got);
end $$;

-- Boards: week, month or all time. Kids-mode and unnamed accounts never appear.
create or replace function api.leaderboard(p_period text default 'week') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid(); since timestamptz;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  since := case p_period when 'week' then date_trunc('week',now()) when 'month' then date_trunc('month',now()) when 'all' then '-infinity'::timestamptz else null end;
  if since is null then raise exception 'bad period' using errcode='22023'; end if;
  return jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object('rank',r,'username',username,'name',name,'xp',xp,'level',app.level_of(tot),'mine',uid=me) order by r)
    from (select row_number() over (order by sum(x.amount) desc, p.username) r, p.username, coalesce(p.display_name,p.username) name, sum(x.amount)::int xp,
            app.xp_total(p.id) tot, p.id uid
          from app.xp_log x join app.profiles p on p.id=x.user_id
          where x.at>=since and not p.kids_mode and p.username is not null and not exists (select 1 from app.user_standing s where s.user_id=p.id and s.banned_at is not null)
          group by p.id, p.username, p.display_name order by 1 limit 20) b),'[]'::jsonb),
    'me',(select jsonb_build_object('xp',coalesce(sum(amount),0)::int) from app.xp_log where user_id=me and at>=since));
end $$;

-- Badges on a public profile (public read, own limiter). Kids-mode profiles show none.
create or replace function api.profile_badges(p_username text) returns jsonb language plpgsql security definer set search_path='' as $$
declare t uuid;
begin
  perform app.public_rate('badges',5000);
  select id into t from app.profiles where username=lower(p_username) and not kids_mode;
  if t is null then return jsonb_build_object('items','[]'::jsonb); end if;
  return jsonb_build_object('items',coalesce((select jsonb_agg(code order by at) from app.user_badges where user_id=t),'[]'::jsonb),
    'level',app.level_of(app.xp_total(t)));
end $$;

-- Word of the day: one vocabulary item per Cairo day, same for everyone. Public read.
create or replace function api.word_of_day() returns jsonb language plpgsql security definer set search_path='' as $$
declare d text := ((now() at time zone 'Africa/Cairo')::date)::text; r app.learn_content;
begin
  perform app.public_rate('wotd',5000);
  select * into r from app.learn_content where ctype='vocabulary' and payload ? 'word' order by md5(item_id||d) limit 1;
  if not found then return jsonb_build_object('found',false); end if;
  return jsonb_build_object('found',true,'word',r.payload->>'word','ar',r.payload->>'ar','ipa',r.payload->>'ipa','example',r.payload->'ex'->>'en','level',r.level);
end $$;

-- Owner switch: double XP for N hours from now (0 turns it off).
create or replace function api.admin_xp_boost(p_hours int) returns void language plpgsql security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('xp_boost',10);
  if p_hours < 0 or p_hours > 72 then raise exception 'bad hours' using errcode='22023'; end if;
  insert into app.settings(key,value) values('xp_boost_until', case when p_hours=0 then 0 else extract(epoch from now())::int + p_hours*3600 end)
    on conflict(key) do update set value=excluded.value, updated_at=now();
end $$;

grant usage on schema api to anon, authenticated;
revoke all on function api.points_me(), api.treasure_claim(), api.leaderboard(text), api.profile_badges(text), api.word_of_day(), api.admin_xp_boost(int) from public;
grant execute on function api.points_me(), api.treasure_claim(), api.leaderboard(text), api.admin_xp_boost(int) to authenticated;
grant execute on function api.profile_badges(text), api.word_of_day() to anon, authenticated;
