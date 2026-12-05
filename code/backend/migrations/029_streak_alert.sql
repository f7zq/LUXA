-- 029_streak_alert.sql — phase 9: the robot warns a member before his streak dies.
-- There is no cron in this stack, so the check runs when the app opens: once a day, from the evening hour onward (a setting the
-- owner can tune), only for a member who has a live streak and has not studied yet today. One row per member per day means the
-- warning can never repeat. Idempotent.

alter table app.notifications drop constraint if exists notifications_kind_check;
alter table app.notifications add constraint notifications_kind_check check (kind in
  ('comment','reply','mention','follow','report','announce','dm','system','streak'));

-- the Cairo hour from which the robot starts warning; 18 = 6pm, and 0 turns the warning off entirely by letting it run all day
insert into app.settings(key,value) values ('streak_alert_hour',18) on conflict(key) do nothing;

create table if not exists app.streak_alerts(
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  streak int not null,
  primary key (user_id, day)
);
alter table app.streak_alerts enable row level security;

create or replace function api.streak_check() returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid := auth.uid();
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_hour int := extract(hour from (now() at time zone 'Africa/Cairo'));
  v_from int := app.setting('streak_alert_hour', 18);
  v_streak int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('streak_check', 30);
  if v_hour < v_from then return jsonb_build_object('alerted', false, 'reason', 'early'); end if;
  if exists (select 1 from app.daily_activity where user_id = me and day = v_today and lessons > 0) then
    return jsonb_build_object('alerted', false, 'reason', 'done');
  end if;
  v_streak := app.streak_of(me);
  if v_streak < 1 then return jsonb_build_object('alerted', false, 'reason', 'none'); end if;
  if exists (select 1 from app.streak_alerts where user_id = me and day = v_today) then
    return jsonb_build_object('alerted', false, 'reason', 'sent');
  end if;
  insert into app.streak_alerts(user_id, day, streak) values(me, v_today, v_streak) on conflict do nothing;
  if exists (select 1 from app.notif_prefs where user_id = me and kind = 'streak' and muted) then
    return jsonb_build_object('alerted', false, 'reason', 'muted', 'streak', v_streak);
  end if;
  insert into app.notifications(user_id, kind, body)
    values(me, 'streak', left('سلسلتك ' || v_streak || ' يوم', 200));
  return jsonb_build_object('alerted', true, 'streak', v_streak);
end $$;

revoke execute on function api.streak_check() from public, anon;
grant execute on function api.streak_check() to authenticated;
