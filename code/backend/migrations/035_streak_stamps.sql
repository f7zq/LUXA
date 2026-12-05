-- 035_streak_stamps.sql — the last two items of phase 9: the daily stamp (a seven-day strip beside the streak) and
-- the continuity reward (bonus XP the first time a streak reaches three, seven or thirty days).
-- The strip is read from the same daily rows the streak is counted from, so it can never disagree with the number.
-- A bonus is written once per member per day per milestone, so reloading or finishing another lesson never pays twice.
-- The three amounts are owner settings and change from the panel without code.
-- Idempotent.

insert into app.settings(key,value) values ('streak_bonus_three',20),('streak_bonus_seven',50),('streak_bonus_thirty',150)
  on conflict (key) do nothing;

-- The setting key for a milestone. app.settings keys are letters and underscores only, so the numbers are spelled.
create or replace function app.streak_bonus_key(p_streak int) returns text language sql immutable set search_path='' as $$
  select case p_streak when 3 then 'streak_bonus_three' when 7 then 'streak_bonus_seven' when 30 then 'streak_bonus_thirty' end
$$;

create table if not exists app.streak_bonus(
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  streak int not null,
  amount int not null,
  at timestamptz not null default now(),
  primary key (user_id, day, streak)
);
alter table app.streak_bonus enable row level security;
revoke all on app.streak_bonus from anon, authenticated;

-- The three milestones this phase pays for. Anything else is ignored.
create or replace function app.streak_milestones() returns int[] language sql immutable set search_path='' as $$
  select array[3,7,30]::int[]
$$;

-- Pay the continuity bonus when today's study makes the streak land exactly on a milestone. Once per day per milestone.
create or replace function app.award_streak_bonus(p_user uuid) returns int language plpgsql security definer set search_path='' as $$
declare v_streak int; v_today date := (now() at time zone 'Africa/Cairo')::date; v_amt int;
begin
  if p_user is null then return 0; end if;
  v_streak := app.streak_of(p_user, false);
  if not (v_streak = any (app.streak_milestones())) then return 0; end if;
  v_amt := app.setting(app.streak_bonus_key(v_streak), 0);
  if v_amt <= 0 then return 0; end if;
  insert into app.streak_bonus(user_id, day, streak, amount) values(p_user, v_today, v_streak, v_amt)
    on conflict (user_id, day, streak) do nothing;
  if not found then return 0; end if;
  -- A continuity reward is a fixed amount: it is not trimmed by the daily cap (which exists to stop lesson farming)
  -- and it is not doubled by a double-XP event. It is minted here, inside app.*, exactly like a gift in 026.
  insert into app.xp_log(user_id, kind, amount) values (p_user, 'bonus', v_amt);
  perform app.check_badges(p_user);
  return v_amt;
end $$;

create or replace function app.streak_bonus_on_activity() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if NEW.lessons > 0 then perform app.award_streak_bonus(NEW.user_id); end if;
  return NEW;
end $$;
drop trigger if exists streak_bonus_activity on app.daily_activity;
create trigger streak_bonus_activity after insert or update on app.daily_activity
  for each row execute function app.streak_bonus_on_activity();

-- The seven-day strip: the Cairo week the member is in, which days he studied, and where today sits.
create or replace function api.week_stamps() returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid := auth.uid();
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_week date := app.week_of(v_today);
  v_streak int;
  v_next int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('week_stamps', 180);
  v_streak := app.streak_of(me, false);
  select min(m) into v_next from unnest(app.streak_milestones()) m where m > v_streak;
  return jsonb_build_object(
    'today', v_today, 'week_start', v_week, 'streak', v_streak,
    'next_at', v_next,
    'next_xp', case when v_next is null then 0 else app.setting(app.streak_bonus_key(v_next), 0) end,
    'days', (select jsonb_agg(jsonb_build_object(
        'day', g.d::date,
        'studied', exists (select 1 from app.daily_activity a where a.user_id = me and a.day = g.d::date and a.lessons > 0),
        'today', g.d::date = v_today) order by g.d)
      from generate_series(v_week::timestamp, (v_week + 6)::timestamp, interval '1 day') as g(d)));
end $$;

-- The member sees what the next milestone pays, so the strip has a target beside it.
create or replace function api.streak_bonus_view() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object(
    'three', app.setting('streak_bonus_three', 0),
    'seven', app.setting('streak_bonus_seven', 0),
    'thirty', app.setting('streak_bonus_thirty', 0),
    'paid', coalesce((select sum(amount) from app.streak_bonus where user_id = me), 0));
end $$;

-- Owner and admins set the three amounts; the change is audited like every other setting.
create or replace function api.admin_streak_bonus(p_three int, p_seven int, p_thirty int) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_old text;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_streak_bonus', 30);
  if coalesce(p_three,0) < 0 or coalesce(p_seven,0) < 0 or coalesce(p_thirty,0) < 0
     or coalesce(p_three,0) > 1000 or coalesce(p_seven,0) > 1000 or coalesce(p_thirty,0) > 1000 then
    raise exception 'bad amount' using errcode='22023';
  end if;
  select string_agg(key || '=' || value, ',') into v_old from app.settings
    where key in ('streak_bonus_three','streak_bonus_seven','streak_bonus_thirty');
  insert into app.settings(key,value,updated_by,updated_at) values
    ('streak_bonus_three',coalesce(p_three,0),me,now()),
    ('streak_bonus_seven',coalesce(p_seven,0),me,now()),
    ('streak_bonus_thirty',coalesce(p_thirty,0),me,now())
    on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
  insert into app.settings_audit(key,old_value,new_value,changed_by)
    values('streak_bonus', v_old, 'three=' || coalesce(p_three,0) || ',seven=' || coalesce(p_seven,0) || ',thirty=' || coalesce(p_thirty,0), me);
  return jsonb_build_object('three', coalesce(p_three,0), 'seven', coalesce(p_seven,0), 'thirty', coalesce(p_thirty,0));
end $$;

revoke execute on function api.week_stamps() from public, anon;
revoke execute on function api.streak_bonus_view() from public, anon;
revoke execute on function api.admin_streak_bonus(int,int,int) from public, anon;
grant execute on function api.week_stamps() to authenticated;
grant execute on function api.streak_bonus_view() to authenticated;
grant execute on function api.admin_streak_bonus(int,int,int) to authenticated;
